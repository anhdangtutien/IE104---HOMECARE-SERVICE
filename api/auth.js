/* =========================================================
   API/AUTH.JS - ĐĂNG NHẬP BẰNG SỐ ĐIỆN THOẠI + OTP

   AI prompt: "Có thể đăng nhập bằng số điện thoại kèm mã OTP" –
   file này được viết với sự hỗ trợ của AI.

   GET  /api/auth                      -> người đang đăng nhập + cấu hình máy chủ
   POST /api/auth?action=send-otp      { phone }               -> tạo và "gửi" mã OTP
   POST /api/auth?action=verify-otp    { phone, code, role }   -> kiểm tra mã, đăng nhập
   POST /api/auth?action=change-password { currentPassword, newPassword } -> đổi mật khẩu (trang Cài đặt tài khoản)
   POST /api/auth?action=logout                                -> đăng xuất

   CHẾ ĐỘ DEMO: chưa thuê dịch vụ gửi SMS, nên mã OTP được trả về trong
   kết quả (demoCode) để trang đăng nhập hiện lên màn hình. Mã vẫn được
   tạo ngẫu nhiên, có hạn 5 phút, sai quá 5 lần phải gửi lại.
   ========================================================= */

const db = require("./_lib/db");
const vnpay = require("./_lib/vnpay");
const { HttpError, sendJson, readJson, getQuery, handle } = require("./_lib/http");
const auth = require("./_lib/auth");

const OTP_LIFETIME = 5 * 60 * 1000;      // mã có hạn 5 phút
const RESEND_WAIT = 60 * 1000;           // 60 giây mới được gửi lại
const MAX_ATTEMPTS = 5;                  // nhập sai tối đa 5 lần

// Sinh ID số nguyên cố định (>= 1000) từ UUID để dùng chung giữa mọi thiết bị
function doctorIdFromUid(uid) {
  const hex = String(uid || "").replace(/[^0-9a-f]/gi, "").slice(0, 8);
  const num = hex ? parseInt(hex, 16) : 0;
  return 1000 + (num % 900000);
}

// Chỉ trả về những thông tin cần thiết của tài khoản
function publicUser(user) {
  const uid = user.id || user.uid;
  return {
    id: uid,
    phone: user.phone,
    role: user.role,
    name: user.name || null,
    doctorId: user.role === "bac-si" ? doctorIdFromUid(uid) : null,
    profile: user.profile || {}
  };
}

// Danh sách công khai cho bệnh nhân xem/đặt lịch (tuyệt đối không trả SĐT hay mật khẩu)
function publicDoctor(row) {
  const p = row.profile || {};
  const rawName = String(row.name || "").trim();
  const isNurse = p.type === "dieu-duong";
  const hasTitle = /^(BS\.|ThS\.|ĐD\.)/i.test(rawName);
  const name = hasTitle ? rawName : (isNurse ? "ĐD. " : "BS. ") + rawName;
  const words = rawName.split(/\s+/).filter(Boolean);
  const letter = words.length > 0 ? words[words.length - 1].charAt(0).toUpperCase() : "B";
  return {
    id: doctorIdFromUid(row.id),
    name: name,
    letter: letter,
    type: isNurse ? "dieu-duong" : "bac-si",
    specialty: p.specialty || (isNurse ? "Chăm sóc & Điều dưỡng tại nhà" : "Nội tổng quát & Đa khoa"),
    rating: 5.0,
    visits: 0,
    experience: Number.isInteger(p.experience) ? p.experience : 5,
    workplace: p.workplace || "Phòng khám Đa khoa HomeCare",
    treats: p.treats || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
    bio: p.bio || "",
    workDays: Array.isArray(p.workDays) && p.workDays.length > 0 ? p.workDays : [1, 2, 3, 4, 5, 6],
    startTime: p.startTime || "08:00",
    endTime: p.endTime || "17:00",
    price: Number.isInteger(p.price) ? p.price : 300000,
    area: p.area || "TP. Hồ Chí Minh"
  };
}

async function sendOtp(req, res) {
  const body = await readJson(req);
  const phone = auth.normalizePhone(body.phone);

  if (auth.isValidPhone(phone) === false) {
    throw new HttpError(400, "Số điện thoại phải gồm đúng 10 hoặc 11 chữ số");
  }

  // Chống spam: mỗi số chỉ được xin mã 1 lần / 60 giây
  const latest = await db.select("otp_codes", { phone: phone }, { order: "created_at.desc", limit: 1 });
  if (latest.length > 0) {
    const waited = Date.now() - Date.parse(latest[0].created_at);
    if (waited < RESEND_WAIT) {
      throw new HttpError(429, "Vui lòng chờ " + Math.ceil((RESEND_WAIT - waited) / 1000) + " giây rồi gửi lại mã");
    }
  }

  const code = auth.createOtpCode();
  await db.insert("otp_codes", {
    phone: phone,
    code_hash: auth.hashOtp(phone, code),
    expires_at: new Date(Date.now() + OTP_LIFETIME).toISOString(),
    attempts: 0,
    used: false
  });

  // Bản thật: gọi dịch vụ SMS (eSMS, Twilio...) để gửi `code` tới `phone` tại đây.
  const result = { ok: true, expiresIn: OTP_LIFETIME / 1000, resendIn: RESEND_WAIT / 1000 };
  if (auth.OTP_DEMO) {
    result.demoCode = code;
  }
  sendJson(res, 200, result);
}

async function verifyOtp(req, res) {
  const body = await readJson(req);
  const phone = auth.normalizePhone(body.phone);
  const code = String(body.code || "").trim();
  const role = body.role === "bac-si" ? "bac-si" : "khach-hang";

  if (auth.isValidPhone(phone) === false) {
    throw new HttpError(400, "Số điện thoại phải gồm đúng 10 hoặc 11 chữ số");
  }
  if (/^\d{6}$/.test(code) === false) {
    throw new HttpError(400, "Mã OTP gồm 6 chữ số");
  }

  const found = await db.select("otp_codes", { phone: phone, used: false }, { order: "created_at.desc", limit: 1 });
  const otp = found[0];

  if (otp === undefined) {
    throw new HttpError(400, "Bạn chưa yêu cầu mã OTP hoặc mã đã được sử dụng");
  }
  if (Date.parse(otp.expires_at) < Date.now()) {
    throw new HttpError(400, "Mã OTP đã hết hạn, vui lòng gửi lại mã mới");
  }
  if (otp.attempts >= MAX_ATTEMPTS) {
    throw new HttpError(429, "Bạn đã nhập sai quá " + MAX_ATTEMPTS + " lần, vui lòng gửi lại mã mới");
  }
  if (auth.safeEqual(otp.code_hash, auth.hashOtp(phone, code)) === false) {
    await db.update("otp_codes", { id: otp.id }, { attempts: otp.attempts + 1 });
    const left = MAX_ATTEMPTS - otp.attempts - 1;
    throw new HttpError(400, left > 0 ? "Mã OTP không đúng (còn " + left + " lần thử)" : "Mã OTP không đúng, vui lòng gửi lại mã mới");
  }

  // Đúng mã: đánh dấu đã dùng
  await db.update("otp_codes", { id: otp.id }, { used: true });

  // Tìm tài khoản khớp cả SĐT lẫn vai trò đang chọn
  const matchedUsers = await db.select("users", { phone: phone, role: role }, { limit: 1 });
  let user;
  if (matchedUsers.length > 0) {
    const updated = await db.update("users", { id: matchedUsers[0].id }, { last_login_at: new Date().toISOString() });
    user = updated[0] || matchedUsers[0];
  } else {
    // Nếu SĐT đã tồn tại nhưng chỉ mới ở vai trò kia -> báo lỗi rõ ràng, không tạo tự động
    const otherUsers = await db.select("users", { phone: phone }, { limit: 1 });
    if (otherUsers.length > 0) {
      const registeredVN = otherUsers[0].role === "bac-si" ? "Bác sĩ" : "Khách hàng";
      const selectedVN = role === "bac-si" ? "Bác sĩ" : "Khách hàng";
      throw new HttpError(400, "Số điện thoại này chỉ mới đăng ký tài khoản " + registeredVN + ", chưa đăng ký tài khoản " + selectedVN + ".");
    }
    // Tài khoản mới hoàn toàn: đăng nhập lần đầu qua OTP
    user = await db.insert("users", { phone: phone, role: role, last_login_at: new Date().toISOString() });
  }

  auth.setSessionCookie(req, res, auth.createSessionToken(user));
  sendJson(res, 200, { user: publicUser(user) });
}

async function register(req, res) {
  const body = await readJson(req);
  const phone = auth.normalizePhone(body.phone);
  const password = String(body.password || "");
  const name = body.name ? String(body.name).trim() : null;
  const role = body.role === "bac-si" ? "bac-si" : "khach-hang";

  if (auth.isValidPhone(phone) === false) {
    throw new HttpError(400, "Số điện thoại phải gồm đúng 10 hoặc 11 chữ số");
  }
  if (password.length < 6) {
    throw new HttpError(400, "Mật khẩu phải có ít nhất 6 ký tự");
  }

  // Chỉ chặn trùng khi SĐT đã đăng ký trong CÙNG vai trò; khác vai trò vẫn cho phép đăng ký độc lập
  const existingSameRole = await db.select("users", { phone: phone, role: role }, { limit: 1 });
  if (existingSameRole.length > 0) {
    const regRole = role === "bac-si" ? "Bác sĩ" : "Khách hàng";
    throw new HttpError(400, "Số điện thoại này đã được đăng ký tài khoản " + regRole + ". Vui lòng đăng nhập.");
  }

  const password_hash = auth.hashPassword(password);
  const initialProfile = role === "bac-si" && body.profile ? sanitizeDoctorProfile(body.profile) : {};
  let user;
  try {
    user = await db.insert("users", {
      phone: phone,
      name: name,
      role: role,
      password_hash: password_hash,
      profile: initialProfile,
      last_login_at: new Date().toISOString()
    });
  } catch (error) {
    if (error instanceof db.ConflictError) {
      throw new HttpError(409, "Cơ sở dữ liệu Supabase chưa mở ràng buộc UNIQUE (phone, role). Hãy chạy lệnh ALTER TABLE trong Supabase SQL Editor rồi thử lại.");
    }
    throw error;
  }

  auth.setSessionCookie(req, res, auth.createSessionToken(user));
  sendJson(res, 200, { ok: true, user: publicUser(user) });
}

async function loginPassword(req, res) {
  const body = await readJson(req);
  const phone = auth.normalizePhone(body.username);
  const password = String(body.password || "");
  const role = body.role === "bac-si" ? "bac-si" : "khach-hang";

  if (auth.isValidPhone(phone) === false) {
    throw new HttpError(400, "Vui lòng nhập số điện thoại hợp lệ (10 hoặc 11 chữ số)");
  }
  if (password === "") {
    throw new HttpError(400, "Vui lòng nhập mật khẩu");
  }

  const found = await db.select("users", { phone: phone, role: role }, { limit: 1 });
  const user = found[0];

  if (user === undefined) {
    const anyWithPhone = await db.select("users", { phone: phone }, { limit: 1 });
    if (anyWithPhone.length > 0) {
      const registeredVN = anyWithPhone[0].role === "bac-si" ? "Bác sĩ" : "Khách hàng";
      const selectedVN = role === "bac-si" ? "Bác sĩ" : "Khách hàng";
      throw new HttpError(400, "Số điện thoại này chỉ mới đăng ký tài khoản " + registeredVN + ", chưa đăng ký tài khoản " + selectedVN + ".");
    }
    throw new HttpError(400, "Số điện thoại này chưa được đăng ký trong hệ thống");
  }

  if (!user.password_hash) {
    throw new HttpError(400, "Tài khoản chưa cài đặt mật khẩu. Vui lòng đăng nhập bằng mã OTP.");
  }

  if (auth.safeEqual(user.password_hash, auth.hashPassword(password)) === false) {
    throw new HttpError(400, "Mật khẩu không chính xác");
  }

  // Cập nhật thời gian đăng nhập
  const updated = await db.update("users", { id: user.id }, {
    last_login_at: new Date().toISOString()
  });
  const currentUser = updated[0] || user;

  auth.setSessionCookie(req, res, auth.createSessionToken(currentUser));
  sendJson(res, 200, { ok: true, user: publicUser(currentUser) });
}

function toMinutes(timeText) {
  const parts = String(timeText || "").split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function sanitizeDoctorProfile(raw) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new HttpError(400, "Dữ liệu hồ sơ không hợp lệ");
  }
  const clean = {};

  if ("specialty" in raw) {
    const specialty = String(raw.specialty || "").trim().slice(0, 120);
    if (specialty === "") throw new HttpError(400, "Vui lòng nhập chuyên khoa");
    clean.specialty = specialty;
  }
  if ("workplace" in raw) {
    const workplace = String(raw.workplace || "").trim().slice(0, 160);
    if (workplace === "") throw new HttpError(400, "Vui lòng nhập nơi công tác");
    clean.workplace = workplace;
  }
  if ("experience" in raw) {
    const exp = Number(raw.experience);
    if (Number.isInteger(exp) === false || exp < 0 || exp > 60) {
      throw new HttpError(400, "Số năm kinh nghiệm từ 0 đến 60");
    }
    clean.experience = exp;
  }
  if ("price" in raw) {
    const price = Number(raw.price);
    if (Number.isInteger(price) === false || price < 100000 || price > 50000000) {
      throw new HttpError(400, "Giá khám tối thiểu 100.000đ");
    }
    clean.price = price;
  }
  if ("treats" in raw) {
    clean.treats = String(raw.treats || "").trim().slice(0, 300);
  }
  if ("bio" in raw) {
    clean.bio = String(raw.bio || "").trim().slice(0, 1000);
  }
  if ("area" in raw) {
    clean.area = String(raw.area || "").trim().slice(0, 120);
  }
  if ("type" in raw) {
    clean.type = raw.type === "dieu-duong" ? "dieu-duong" : "bac-si";
  }
  if ("workDays" in raw) {
    if (Array.isArray(raw.workDays) === false) {
      throw new HttpError(400, "Ngày làm việc không hợp lệ");
    }
    const days = [];
    for (const d of raw.workDays) {
      const n = Number(d);
      if (Number.isInteger(n) && n >= 0 && n <= 6 && days.includes(n) === false) {
        days.push(n);
      }
    }
    if (days.length === 0) throw new HttpError(400, "Vui lòng chọn ít nhất 1 ngày làm việc");
    clean.workDays = days;
  }
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  if ("startTime" in raw) {
    const st = String(raw.startTime || "").trim();
    if (timePattern.test(st) === false) throw new HttpError(400, "Giờ bắt đầu không hợp lệ");
    clean.startTime = st;
  }
  if ("endTime" in raw) {
    const et = String(raw.endTime || "").trim();
    if (timePattern.test(et) === false) throw new HttpError(400, "Giờ kết thúc không hợp lệ");
    clean.endTime = et;
  }
  if (clean.startTime && clean.endTime && toMinutes(clean.endTime) - toMinutes(clean.startTime) < 60) {
    throw new HttpError(400, "Ca làm việc phải dài ít nhất 1 tiếng");
  }
  return clean;
}

async function updateProfile(req, res) {
  const session = auth.requireUser(req);
  if (session.role !== "bac-si") {
    throw new HttpError(403, "Chỉ tài khoản bác sĩ mới được cập nhật hồ sơ hành nghề");
  }
  const body = await readJson(req);
  const cleanChanges = sanitizeDoctorProfile(body.profile);

  const rows = await db.select("users", { id: session.uid }, { limit: 1 });
  const existing = rows[0];
  if (existing === undefined) {
    throw new HttpError(404, "Không tìm thấy tài khoản bác sĩ");
  }

  const merged = Object.assign({}, existing.profile || {}, cleanChanges);
  await db.update("users", { id: session.uid }, { profile: merged });
  sendJson(res, 200, { ok: true, profile: merged });
}

/* Đổi mật khẩu (trang Cài đặt tài khoản – theo Figma).
   - Phải đang đăng nhập.
   - Tài khoản đã có mật khẩu: bắt buộc nhập đúng mật khẩu hiện tại.
   - Tài khoản mới chỉ đăng nhập bằng OTP (chưa có mật khẩu): phiên đăng nhập đã được
     xác thực bằng mã OTP nên cho đặt mật khẩu lần đầu. */
async function changePassword(req, res) {
  const session = auth.requireUser(req);
  const body = await readJson(req);
  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");

  if (newPassword.length < 6 || newPassword.length > 100) {
    throw new HttpError(400, "Mật khẩu mới phải có từ 6 đến 100 ký tự");
  }

  const rows = await db.select("users", { id: session.uid }, { limit: 1 });
  const user = rows[0];
  if (user === undefined) {
    throw new HttpError(404, "Không tìm thấy tài khoản");
  }

  if (user.password_hash) {
    if (auth.safeEqual(user.password_hash, auth.hashPassword(currentPassword)) === false) {
      throw new HttpError(400, "Mật khẩu hiện tại không chính xác");
    }
    if (currentPassword === newPassword) {
      throw new HttpError(400, "Mật khẩu mới phải khác mật khẩu hiện tại");
    }
  }

  await db.update("users", { id: user.id }, { password_hash: auth.hashPassword(newPassword) });
  sendJson(res, 200, { ok: true });
}

const handler = handle(async function (req, res) {
  const action = getQuery(req).get("action");

  if (req.method === "GET") {
    if (action === "doctors") {
      const rows = await db.select("users", { role: "bac-si" }, { order: "created_at.asc", limit: 100 });
      const doctors = rows
        .filter(function (row) { return row.name && String(row.name).trim() !== ""; })
        .map(publicDoctor);
      sendJson(res, 200, { doctors: doctors });
      return;
    }

    const session = auth.getSessionUser(req);
    let userData = null;
    if (session !== null) {
      const rows = await db.select("users", { id: session.uid }, { limit: 1 });
      userData = publicUser(rows[0] || session);
    }
    sendJson(res, 200, {
      user: userData,
      config: { otpDemo: auth.OTP_DEMO, storage: db.storageName, vnpay: vnpay.isConfigured() }
    });
    return;
  }

  if (req.method === "PATCH") {
    await updateProfile(req, res);
    return;
  }

  if (req.method !== "POST") {
    throw new HttpError(405, "Phương thức không được hỗ trợ");
  }

  if (action === "send-otp") {
    await sendOtp(req, res);
  } else if (action === "verify-otp") {
    await verifyOtp(req, res);
  } else if (action === "register") {
    await register(req, res);
  } else if (action === "login-password") {
    await loginPassword(req, res);
  } else if (action === "change-password") {
    await changePassword(req, res);
  } else if (action === "logout") {
    auth.clearSessionCookie(req, res);
    sendJson(res, 200, { ok: true });
  } else {
    throw new HttpError(400, "Tham số action không hợp lệ");
  }
});

module.exports = handler;
module.exports.sanitizeDoctorProfile = sanitizeDoctorProfile;
module.exports.doctorIdFromUid = doctorIdFromUid;
module.exports.publicDoctor = publicDoctor;
