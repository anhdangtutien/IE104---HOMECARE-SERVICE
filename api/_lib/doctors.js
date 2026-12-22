/* =========================================================
   API/_LIB/DOCTORS.JS - AI LÀ BÁC SĨ NÀO (DÙNG CHUNG CHO auth.js VÀ bookings.js)

   Có 2 loại bác sĩ:
   1. 12 bác sĩ / điều dưỡng mẫu trong api/_lib/catalog.js (mã 1..12). Mỗi người có 1 số điện thoại
      đăng nhập cố định; dòng trong bảng users được tạo ở lần đăng nhập đầu tiên.
   2. Bác sĩ tự đăng ký ở trang "Đăng ký bác sĩ" (dòng trong bảng users, có họ tên).
      Mã bác sĩ được tính từ id tài khoản (>= 1000) nên giống nhau trên mọi thiết bị.

   Tài khoản vai trò bác sĩ KHÔNG có họ tên = chưa đăng ký hồ sơ -> không được coi là bác sĩ
   (không vào được khu làm việc, không hiện trong danh sách cho bệnh nhân đặt lịch).

   Phần bác sĩ tự sửa ở trang hồ sơ (giá khám, lịch làm việc...) lưu trong cột users.profile.
   Mọi nơi cần thông tin bác sĩ (bảng giá, kiểm tra lịch đặt) đều đọc qua file này,
   để máy chủ và trình duyệt luôn thấy cùng một giá và cùng một lịch làm việc.
   ========================================================= */

const db = require("./db");
const catalog = require("./catalog");

// Sinh mã bác sĩ (số nguyên >= 1000) từ id tài khoản dạng UUID
function doctorIdFromUid(uid) {
  const hex = String(uid || "").replace(/[^0-9a-f]/gi, "").slice(0, 8);
  const num = hex ? parseInt(hex, 16) : 0;
  return 1000 + (num % 900000);
}

// Tài khoản bác sĩ đã có hồ sơ chưa (bác sĩ mẫu luôn có; bác sĩ tự đăng ký phải có họ tên)
function isRegisteredDoctor(user) {
  if (!user || user.role !== "bac-si") {
    return false;
  }
  if (catalog.findDoctorByPhone(user.phone) !== null) {
    return true;
  }
  return String(user.name || "").trim() !== "";
}

/* Bác sĩ tự đăng ký chỉ hiện cho bệnh nhân sau khi đã tự điền Hồ sơ hành nghề
   (nơi công tác, số năm kinh nghiệm, giá khám). Trước đó hệ thống không tự bịa các thông tin này. */
function isProfileComplete(user) {
  const p = (user && user.profile) || {};
  return typeof p.workplace === "string" && p.workplace.trim() !== "" &&
    Number.isInteger(p.experience) && Number.isInteger(p.price) && p.price >= 100000;
}

// Mã bác sĩ của 1 tài khoản. user: dòng trong bảng users hoặc phiên đăng nhập ({ uid, phone, role })
function getDoctorId(user) {
  if (!user || user.role !== "bac-si") {
    return null;
  }
  const sample = catalog.findDoctorByPhone(user.phone);
  if (sample !== null) {
    return sample.id;
  }
  return doctorIdFromUid(user.id || user.uid);
}

// Tên hiển thị: thêm "BS." / "ĐD." nếu bác sĩ chưa tự ghi học hàm
function displayName(rawName, isNurse) {
  const name = String(rawName || "").trim();
  if (/^(BS\.|ThS\.|TS\.|ĐD\.)/i.test(name)) {
    return name;
  }
  return (isNurse ? "ĐD. " : "BS. ") + name;
}

// Chỉ lấy các mục hợp lệ trong phần bác sĩ tự sửa (bỏ qua dữ liệu thiếu hoặc sai kiểu)
function pickEdits(profile) {
  const p = profile || {};
  const edits = {};
  for (const field of ["specialty", "workplace", "treats", "bio", "area"]) {
    if (typeof p[field] === "string" && p[field].trim() !== "") {
      edits[field] = p[field];
    }
  }
  if (Number.isInteger(p.experience)) {
    edits.experience = p.experience;
  }
  if (Number.isInteger(p.price) && p.price >= 100000) {
    edits.price = p.price;
  }
  if (Array.isArray(p.workDays) && p.workDays.length > 0) {
    edits.workDays = p.workDays;
  }
  if (typeof p.startTime === "string" && typeof p.endTime === "string" && p.startTime !== "" && p.endTime !== "") {
    edits.startTime = p.startTime;
    edits.endTime = p.endTime;
  }
  return edits;
}

// Bác sĩ tự đăng ký -> thông tin công khai (tuyệt đối không trả số điện thoại hay mật khẩu)
function publicDoctor(row, visits) {
  const p = row.profile || {};
  const isNurse = p.type === "dieu-duong";
  const edits = pickEdits(p);
  const rawName = String(row.name || "").trim();
  const words = rawName.split(/\s+/).filter(Boolean);
  return {
    id: doctorIdFromUid(row.id),
    name: displayName(rawName, isNurse),
    letter: words.length > 0 ? words[words.length - 1].charAt(0).toUpperCase() : "B",
    type: isNurse ? "dieu-duong" : "bac-si",
    specialty: edits.specialty || (isNurse ? "Chăm sóc & Điều dưỡng tại nhà" : "Nội tổng quát & Đa khoa"),
    // Chưa có chức năng chấm điểm -> bác sĩ mới chưa có điểm đánh giá (trình duyệt hiện "Chưa có đánh giá")
    rating: null,
    visits: visits || 0,                    // số lượt đã khám xong qua HomeCare
    experience: Number.isInteger(edits.experience) ? edits.experience : null,
    workplace: edits.workplace || "",
    treats: edits.treats || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
    bio: edits.bio || "",
    workDays: edits.workDays || catalog.DEFAULT_SCHEDULE.workDays,
    startTime: edits.startTime || catalog.DEFAULT_SCHEDULE.startTime,
    endTime: edits.endTime || catalog.DEFAULT_SCHEDULE.endTime,
    price: edits.price || 300000,
    area: edits.area || "TP. Hồ Chí Minh"
  };
}

// Số lịch "Đã hoàn thành" của từng bác sĩ: { mã bác sĩ: số lượt }
async function countCompleted() {
  const rows = await db.select("bookings", { status: "hoan-thanh" }, { limit: 2000 });
  const counts = {};
  for (const row of rows) {
    counts[row.doctor_id] = (counts[row.doctor_id] || 0) + 1;
  }
  return counts;
}

/* Danh sách gửi cho trình duyệt (trang đặt khám, hồ sơ bác sĩ, đặt lịch):
   - Bác sĩ tự đăng ký: đầy đủ thông tin.
   - Bác sĩ mẫu: trình duyệt đã có sẵn dữ liệu gốc (js/du-lieu.js) nên chỉ gửi phần bác sĩ đã tự sửa
     và extraVisits = số lượt khám xong mới phát sinh (cộng thêm vào số lượt khám gốc). */
async function listPublicDoctors() {
  // 2 câu truy vấn không phụ thuộc nhau -> chạy song song cho nhanh (Promise.all chờ cả 2 xong)
  const results = await Promise.all([
    db.select("users", { role: "bac-si" }, { order: "created_at.asc", limit: 200 }),
    countCompleted()
  ]);
  const rows = results[0];
  const counts = results[1];
  const list = [];

  for (const sample of catalog.DOCTORS) {
    const row = rows.find(function (item) { return item.phone === sample.phone; });
    const edits = row ? pickEdits(row.profile) : {};
    const extraVisits = counts[sample.id] || 0;
    if (Object.keys(edits).length > 0 || extraVisits > 0) {
      list.push(Object.assign({ id: sample.id, name: sample.name, sample: true, extraVisits: extraVisits }, edits));
    }
  }

  for (const row of rows) {
    if (catalog.findDoctorByPhone(row.phone) === null && isRegisteredDoctor(row) && isProfileComplete(row)) {
      list.push(publicDoctor(row, counts[doctorIdFromUid(row.id)]));
    }
  }
  return list;
}

/* Thông tin máy chủ cần để nhận 1 lịch đặt: tên, loại, giá khám, lịch làm việc.
   Không tìm thấy (mã lạ, tài khoản chưa đăng ký hoặc chưa điền hồ sơ hành nghề) -> null. */
async function resolveDoctor(id) {
  const numId = Number(id);
  if (Number.isInteger(numId) === false || numId <= 0) {
    return null;
  }

  const sample = catalog.findDoctor(numId);
  if (sample !== null) {
    const rows = await db.select("users", { phone: sample.phone, role: "bac-si" }, { limit: 1 });
    const edits = rows.length > 0 ? pickEdits(rows[0].profile) : {};
    return {
      id: sample.id,
      name: sample.name,
      type: sample.type,
      price: edits.price || sample.price,
      workDays: edits.workDays || sample.workDays,
      startTime: edits.startTime || sample.startTime,
      endTime: edits.endTime || sample.endTime
    };
  }

  const rows = await db.select("users", { role: "bac-si" }, { limit: 200 });
  const row = rows.find(function (item) {
    return catalog.findDoctorByPhone(item.phone) === null && isRegisteredDoctor(item) &&
      isProfileComplete(item) && doctorIdFromUid(item.id) === numId;
  });
  if (row === undefined) {
    return null;
  }
  const info = publicDoctor(row, 0);
  return {
    id: info.id,
    name: info.name,
    type: info.type,
    price: info.price,
    workDays: info.workDays,
    startTime: info.startTime,
    endTime: info.endTime
  };
}

module.exports = {
  doctorIdFromUid,
  isRegisteredDoctor,
  isProfileComplete,
  getDoctorId,
  displayName,
  publicDoctor,
  listPublicDoctors,
  resolveDoctor
};
