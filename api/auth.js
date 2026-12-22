/* =========================================================
   API/AUTH.JS - ĐĂNG NHẬP BẰNG SỐ ĐIỆN THOẠI + OTP

   AI prompt: "Có thể đăng nhập bằng số điện thoại kèm mã OTP" –
   file này được viết với sự hỗ trợ của AI.

   GET  /api/auth                      -> người đang đăng nhập + cấu hình máy chủ
   GET  /api/auth?action=doctors       -> bác sĩ tự đăng ký + phần bác sĩ mẫu đã tự sửa (xem _lib/doctors.js)
   POST /api/auth?action=send-otp      { phone, role }         -> tạo và "gửi" mã OTP
   POST /api/auth?action=verify-otp    { phone, code, role }   -> kiểm tra mã, đăng nhập
   POST /api/auth?action=change-password { currentPassword, newPassword } -> đổi mật khẩu (trang Cài đặt tài khoản)
   POST /api/auth?action=logout                                -> đăng xuất

   CHẾ ĐỘ DEMO: chưa thuê dịch vụ gửi SMS, nên mã OTP được trả về trong
   kết quả (demoCode) để trang đăng nhập hiện lên màn hình. Mã vẫn được
   tạo ngẫu nhiên, có hạn 5 phút, sai quá 5 lần phải gửi lại.
   ========================================================= */

const db = require("./_lib/db");
const vnpay = require("./_lib/vnpay");
const catalog = require("./_lib/catalog");
const doctors = require("./_lib/doctors");
const { HttpError, sendJson, readJson, getQuery, handle } = require("./_lib/http");
const auth = require("./_lib/auth");

const OTP_LIFETIME = 5 * 60 * 1000;      // mã có hạn 5 phút
const RESEND_WAIT = 60 * 1000;           // 60 giây mới được gửi lại
const MAX_ATTEMPTS = 5;                  // nhập sai tối đa 5 lần

const ROLE_NAMES = { "bac-si": "Bác sĩ", "khach-hang": "Khách hàng" };
const DOCTOR_NOT_REGISTERED = "Số điện thoại này chưa đăng ký tài khoản Bác sĩ. Vui lòng đăng ký hồ sơ bác sĩ trước khi đăng nhập.";

// Chỉ trả về những thông tin cần thiết của tài khoản
function publicUser(user) {
  const uid = user.id || user.uid;
  // Bác sĩ mẫu (api/_lib/catalog.js): tên và mã bác sĩ lấy theo danh sách mẫu
  const sample = user.role === "bac-si" ? catalog.findDoctorByPhone(user.phone) : null;
  const result = {
    id: uid,
    phone: user.phone,
    role: user.role,
    name: sample !== null ? sample.name : (user.name || null),
    doctorId: doctors.getDoctorId(user),
    profile: user.profile || {}
  };
  if (user.role === "bac-si") {
    // false = bác sĩ tự đăng ký chưa điền Hồ sơ hành nghề -> chưa hiện cho bệnh nhân
    result.profileComplete = sample !== null || doctors.isProfileComplete(user);
  }
  return result;
}

// Tài khoản dùng thử: 12 bác sĩ mẫu và khách hàng mẫu (mật khẩu ban đầu: catalog.getDemoPassword).
// Trả về họ tên của tài khoản dùng thử, không phải tài khoản dùng thử thì null
function getDemoName(phone, role) {
  if (role === "bac-si") {
    const sample = catalog.findDoctorByPhone(phone);
    return sample !== null ? sample.name : null;
  }
  return phone === catalog.DEMO_CUSTOMER.phone ? catalog.DEMO_CUSTOMER.name : null;
}

// Tạo dòng trong bảng users cho tài khoản dùng thử ở lần đăng nhập đầu tiên
async function createDemoUser(phone, role) {
  return db.insert("users", {
    phone: phone,
    role: role,
    name: getDemoName(phone, role),
    password_hash: auth.hashPassword(catalog.getDemoPassword(phone, role)),
    last_login_at: new Date().toISOString()
  });
}

/* Tài khoản bác sĩ mẫu tạo từ bản trước còn giữ mật khẩu dùng chung cũ (catalog.DEMO_PASSWORD)
   -> chuyển sang mật khẩu riêng của bác sĩ đó (VD: tnt123), để mỗi tài khoản chỉ có đúng 1 mật khẩu.
   Gọi mỗi lần tài khoản bác sĩ đăng nhập; tài khoản khác thì trả lại nguyên dòng cũ.
   (Trang Cài đặt không cho bác sĩ mẫu đặt lại mật khẩu dùng chung cũ, xem changePassword.) */
async function useOwnDoctorPassword(user) {
  const ownPassword = user.role === "bac-si" ? catalog.getDemoPassword(user.phone, "bac-si") : null;
  if (ownPassword === null || auth.verifyPassword(catalog.DEMO_PASSWORD, user.password_hash) === false) {
    return user;
  }
  const updated = await db.update("users", { id: user.id }, { password_hash: auth.hashPassword(ownPassword) });
  return updated[0] || user;
}

/* Số điện thoại này đăng nhập vai trò Bác sĩ được không.
   Bác sĩ phải đăng ký hồ sơ (kèm chứng chỉ hành nghề) trước: số lạ không được tự tạo tài khoản bác sĩ
   chỉ bằng mã OTP. Trả về dòng trong bảng users (bác sĩ mẫu chưa đăng nhập lần nào thì null). */
async function requireDoctorAccount(phone) {
  const rows = await db.select("users", { phone: phone, role: "bac-si" }, { limit: 1 });
  const row = rows[0] || null;
  if (catalog.findDoctorByPhone(phone) !== null) {
    return row;
  }
  if (row === null || doctors.isRegisteredDoctor(row) === false) {
    throw new HttpError(400, DOCTOR_NOT_REGISTERED);
  }
  return row;
}

async function sendOtp(req, res) {
  const body = await readJson(req);
  const phone = auth.normalizePhone(body.phone);

  if (auth.isValidPhone(phone) === false) {
    throw new HttpError(400, "Số điện thoại phải gồm đúng 10 hoặc 11 chữ số");
  }

  // Vai trò Bác sĩ: kiểm tra đã đăng ký chưa TRƯỚC khi gửi mã, để người dùng biết ngay
  if (body.role === "bac-si") {
    await requireDoctorAccount(phone);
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

  // Tìm tài khoản khớp cả SĐT lẫn vai trò đang chọn (kiểm tra TRƯỚC khi đánh dấu mã đã dùng,
  // để chọn nhầm vai trò thì chỉ cần đổi vai trò rồi nhập lại đúng mã đó)
  let existing;
  if (role === "bac-si") {
    existing = await requireDoctorAccount(phone);
  } else {
    const rows = await db.select("users", { phone: phone, role: role }, { limit: 1 });
    existing = rows[0] || null;
    if (existing === null && getDemoName(phone, role) === null) {
      // SĐT đã là tài khoản Bác sĩ -> báo rõ, không tự tạo thêm tài khoản Khách hàng
      const doctorRows = await db.select("users", { phone: phone, role: "bac-si" }, { limit: 1 });
      const isDoctorPhone = catalog.findDoctorByPhone(phone) !== null ||
        (doctorRows.length > 0 && doctors.isRegisteredDoctor(doctorRows[0]));
      if (isDoctorPhone) {
        throw new HttpError(400, "Số điện thoại này chỉ mới đăng ký tài khoản Bác sĩ, chưa đăng ký tài khoản Khách hàng.");
      }
    }
  }

  // Đúng mã và đúng vai trò: đánh dấu mã đã dùng
  await db.update("otp_codes", { id: otp.id }, { used: true });

  let user;
  if (existing !== null) {
    const updated = await db.update("users", { id: existing.id }, { last_login_at: new Date().toISOString() });
    user = await useOwnDoctorPassword(updated[0] || existing);
  } else if (getDemoName(phone, role) !== null) {
    // Tài khoản dùng thử (bác sĩ mẫu / khách hàng mẫu) đăng nhập lần đầu
    user = await createDemoUser(phone, role);
  } else {
    // Khách hàng mới hoàn toàn: đăng nhập lần đầu qua OTP là có tài khoản
    user = await db.insert("users", { phone: phone, role: role, last_login_at: new Date().toISOString() });
  }

  auth.setSessionCookie(req, res, auth.createSessionToken(user));
  sendJson(res, 200, { user: publicUser(user) });
}

async function register(req, res) {
  const body = await readJson(req);
  const phone = auth.normalizePhone(body.phone);
  const password = String(body.password || "");
  const name = String(body.name || "").trim().slice(0, 100);
  const role = body.role === "bac-si" ? "bac-si" : "khach-hang";

  if (name.length < 2) {
    throw new HttpError(400, "Vui lòng nhập họ và tên");
  }
  if (auth.isValidPhone(phone) === false) {
    throw new HttpError(400, "Số điện thoại phải gồm đúng 10 hoặc 11 chữ số");
  }
  if (password.length < 6) {
    throw new HttpError(400, "Mật khẩu phải có ít nhất 6 ký tự");
  }

  // Chỉ chặn trùng khi SĐT đã đăng ký trong CÙNG vai trò; khác vai trò vẫn cho phép đăng ký độc lập
  const alreadyRegistered = "Số điện thoại này đã được đăng ký tài khoản " + ROLE_NAMES[role] + ". Vui lòng đăng nhập.";
  if (getDemoName(phone, role) !== null) {
    throw new HttpError(400, alreadyRegistered);      // số của tài khoản dùng thử
  }
  const existingSameRole = await db.select("users", { phone: phone, role: role }, { limit: 1 });
  const existing = existingSameRole[0] || null;
  // Dòng vai trò bác sĩ chưa có họ tên (bản cũ từng cho số lạ đăng nhập OTP) = chưa đăng ký -> cho đăng ký tiếp
  const isUnfinishedDoctor = existing !== null && role === "bac-si" && doctors.isRegisteredDoctor(existing) === false;
  if (existing !== null && isUnfinishedDoctor === false) {
    throw new HttpError(400, alreadyRegistered);
  }

  const password_hash = auth.hashPassword(password);
  const initialProfile = role === "bac-si" && body.profile ? sanitizeDoctorProfile(body.profile) : {};
  try {
    if (isUnfinishedDoctor) {
      await db.update("users", { id: existing.id }, { name: name, password_hash: password_hash, profile: initialProfile });
    } else {
      await db.insert("users", {
        phone: phone,
        name: name,
        role: role,
        password_hash: password_hash,
        profile: initialProfile
      });
    }
  } catch (error) {
    if (error instanceof db.ConflictError) {
      throw new HttpError(409, "Cơ sở dữ liệu Supabase chưa mở ràng buộc UNIQUE (phone, role). Hãy chạy lệnh ALTER TABLE trong Supabase SQL Editor rồi thử lại.");
    }
    throw error;
  }

  // Không tạo phiên đăng nhập ở đây: trang đăng ký chuyển sang trang đăng nhập để người dùng tự đăng nhập.
  // (Nếu tạo phiên, cookie sẽ thuộc tài khoản mới trong khi trình duyệt vẫn hiện tài khoản cũ.)
  sendJson(res, 200, { ok: true });
}

async function loginPassword(req, res) {
  const body = await readJson(req);
  const typed = String(body.username || "").trim();
  const password = String(body.password || "");
  let phone = auth.normalizePhone(typed);
  let role = body.role === "bac-si" ? "bac-si" : "khach-hang";

  if (typed === "") {
    throw new HttpError(400, "Vui lòng nhập số điện thoại hoặc tên đăng nhập");
  }

  /* Ô đăng nhập nhận 2 kiểu:
     - Số điện thoại (10 hoặc 11 chữ số) + vai trò đang chọn
     - Tên đăng nhập của bác sĩ (VD: tranngoct). Tên đăng nhập chỉ thuộc về 1 tài khoản bác sĩ
       nên không cần xét vai trò đang chọn ở form. */
  if (/[a-z]/i.test(typed)) {
    if (/^[a-z0-9._]{3,30}$/i.test(typed) === false) {
      throw new HttpError(400, "Tên đăng nhập chỉ gồm chữ không dấu và số, viết liền (VD: tranngoct)");
    }
    const byUsername = catalog.findDoctorByUsername(typed);
    if (byUsername === null) {
      throw new HttpError(400, "Tên đăng nhập này không tồn tại trong hệ thống");
    }
    phone = byUsername.phone;
    role = "bac-si";
  } else if (auth.isValidPhone(phone) === false) {
    throw new HttpError(400, "Vui lòng nhập số điện thoại hợp lệ (10 hoặc 11 chữ số)");
  }
  if (password === "") {
    throw new HttpError(400, "Vui lòng nhập mật khẩu");
  }

  const found = await db.select("users", { phone: phone, role: role }, { limit: 1 });
  let user = found[0];
  const demoPassword = catalog.getDemoPassword(phone, role);     // null = không phải tài khoản dùng thử

  // Tài khoản dùng thử đăng nhập lần đầu: tạo dòng trong bảng users với mật khẩu ban đầu
  if (user === undefined && demoPassword !== null) {
    if (password !== demoPassword) {
      throw new HttpError(400, "Mật khẩu không chính xác");
    }
    user = await createDemoUser(phone, role);
  }

  if (user !== undefined) {
    user = await useOwnDoctorPassword(user);
  }

  // Dòng vai trò bác sĩ chưa có họ tên = chưa đăng ký hồ sơ -> coi như chưa có tài khoản
  if (user !== undefined && role === "bac-si" && doctors.isRegisteredDoctor(user) === false) {
    user = undefined;
  }

  if (user === undefined) {
    const otherRole = role === "bac-si" ? "khach-hang" : "bac-si";
    const otherRows = await db.select("users", { phone: phone, role: otherRole }, { limit: 1 });
    const hasOther = getDemoName(phone, otherRole) !== null ||
      (otherRows.length > 0 && (otherRole === "khach-hang" || doctors.isRegisteredDoctor(otherRows[0])));
    if (hasOther) {
      throw new HttpError(400, "Số điện thoại này chỉ mới đăng ký tài khoản " + ROLE_NAMES[otherRole] + ", chưa đăng ký tài khoản " + ROLE_NAMES[role] + ".");
    }
    throw new HttpError(400, "Số điện thoại này chưa được đăng ký trong hệ thống");
  }

  if (!user.password_hash) {
    throw new HttpError(400, "Tài khoản chưa cài đặt mật khẩu. Vui lòng đăng nhập bằng mã OTP.");
  }

  if (auth.verifyPassword(password, user.password_hash) === false) {
    throw new HttpError(400, "Mật khẩu không chính xác");
  }

  // Cập nhật thời gian đăng nhập. Tài khoản còn bản băm mật khẩu kiểu cũ thì nhân lúc này băm lại kiểu mới
  const changes = { last_login_at: new Date().toISOString() };
  if (auth.isLegacyHash(user.password_hash)) {
    changes.password_hash = auth.hashPassword(password);
  }
  const updated = await db.update("users", { id: user.id }, changes);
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
  if (existing === undefined || doctors.isRegisteredDoctor(existing) === false) {
    throw new HttpError(404, "Không tìm thấy tài khoản bác sĩ");
  }

  const merged = Object.assign({}, existing.profile || {}, cleanChanges);
  // Sửa giờ bắt đầu hoặc giờ kết thúc riêng lẻ cũng phải ra ca làm dài ít nhất 1 tiếng
  if (merged.startTime && merged.endTime && toMinutes(merged.endTime) - toMinutes(merged.startTime) < 60) {
    throw new HttpError(400, "Ca làm việc phải dài ít nhất 1 tiếng");
  }
  const updated = await db.update("users", { id: session.uid }, { profile: merged });
  sendJson(res, 200, { ok: true, profile: merged, user: publicUser(updated[0] || Object.assign({}, existing, { profile: merged })) });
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
    if (auth.verifyPassword(currentPassword, user.password_hash) === false) {
      throw new HttpError(400, "Mật khẩu hiện tại không chính xác");
    }
    if (currentPassword === newPassword) {
      throw new HttpError(400, "Mật khẩu mới phải khác mật khẩu hiện tại");
    }
  }
  // Bác sĩ mẫu: không nhận lại mật khẩu dùng chung của bản cũ (lần đăng nhập sau sẽ bị coi là tài khoản cũ)
  if (user.role === "bac-si" && catalog.getDemoPassword(user.phone, "bac-si") !== null && newPassword === catalog.DEMO_PASSWORD) {
    throw new HttpError(400, "Mật khẩu này quá phổ biến, vui lòng chọn mật khẩu khác");
  }

  await db.update("users", { id: user.id }, { password_hash: auth.hashPassword(newPassword) });
  sendJson(res, 200, { ok: true });
}

const handler = handle(async function (req, res) {
  const action = getQuery(req).get("action");

  if (req.method === "GET") {
    if (action === "doctors") {
      sendJson(res, 200, { doctors: await doctors.listPublicDoctors() });
      return;
    }

    const session = auth.getSessionUser(req);
    let userData = null;
    let notice = null;
    if (session !== null) {
      const rows = await db.select("users", { id: session.uid }, { limit: 1 });
      const row = rows[0] || session;
      if (session.role === "bac-si" && doctors.isRegisteredDoctor(row) === false) {
        // Phiên cũ của tài khoản bác sĩ chưa đăng ký hồ sơ -> không còn hợp lệ, xóa cookie
        auth.clearSessionCookie(req, res);
        notice = "chua-dang-ky";
      } else {
        userData = publicUser(row);
      }
    }
    sendJson(res, 200, {
      user: userData,
      notice: notice,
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
