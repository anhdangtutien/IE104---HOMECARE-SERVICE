/* =========================================================
   DU-LIEU.JS - DỮ LIỆU MẪU VÀ HÀM DÙNG CHUNG CHO LUỒNG ĐẶT LỊCH
   Người phụ trách: THÀNH VIÊN 2

   Dùng ở: chi-tiet-bac-si.html, dat-lich.html, thanh-toan.html, ho-so.html
   (nạp file này TRƯỚC file JS riêng của từng trang)

   Nội dung:
   1. Danh sách bác sĩ / điều dưỡng (cùng id với js/dat-kham.js)
   2. Hàm định dạng: tiền, ngày, chống chèn mã HTML
   3. Dịch vụ và bảng giá của từng bác sĩ
   4. Lịch làm việc: 7 ngày tới và các khung giờ
   5. Lưu / đọc dữ liệu bằng localStorage (tài khoản, lịch hẹn)
   6. Áp dụng phần bác sĩ tự sửa ở trang hồ sơ
   ========================================================= */


/* ---------- 1. DANH SÁCH BÁC SĨ ----------
   workDays : các thứ trong tuần có làm việc (0 = Chủ nhật, 1 = Thứ 2, ... 6 = Thứ 7)
              -> khớp với hàm getDay() của JavaScript
   startTime / endTime : giờ bắt đầu và kết thúc ca làm                      */
const doctorData = [
  {
    id: 1, name: "ThS. Trần Ngọc T", letter: "T", type: "bac-si",
    specialty: "Nội tổng quát & Lão khoa", rating: 4.9, visits: 128, experience: 12,
    workplace: "Bệnh viện Đại học Y Dược TP.HCM",
    treats: "Tăng huyết áp, Đái tháo đường, Bệnh lý tim mạch người cao tuổi",
    workDays: [1, 3, 5], startTime: "08:00", endTime: "17:00",
    price: 300000, area: "TP. Thủ Đức"
  },
  {
    id: 2, name: "BS. Trần Lê Trung D", letter: "D", type: "bac-si",
    specialty: "Cơ xương khớp", rating: 4.8, visits: 94, experience: 9,
    workplace: "Bệnh viện Chấn thương Chỉnh hình TP.HCM",
    treats: "Thoát vị đĩa đệm, Đau thần kinh tọa, Tập vận động sau tai biến",
    workDays: [2, 4, 6], startTime: "07:30", endTime: "18:30",
    price: 350000, area: "TP. Thủ Đức"
  },
  {
    id: 3, name: "BS. Phạm Thị E", letter: "E", type: "bac-si",
    specialty: "Nhi khoa & Dinh dưỡng lâm sàng", rating: 5.0, visits: 150, experience: 10,
    workplace: "Bệnh viện Nhi Đồng 2",
    treats: "Viêm phế quản, Sốt virus trẻ em, Tư vấn dinh dưỡng trẻ biếng ăn",
    workDays: [1, 2, 3, 4, 5, 6], startTime: "16:30", endTime: "20:30",
    price: 280000, area: "TP. Thủ Đức"
  },
  {
    id: 4, name: "BS. Nguyễn Tuấn Đ", letter: "Đ", type: "bac-si",
    specialty: "Tai Mũi Họng & Hô hấp", rating: 4.9, visits: 82, experience: 8,
    workplace: "Bệnh viện Tai Mũi Họng TP.HCM",
    treats: "Viêm xoang cấp, Nội soi vệ sinh tai mũi họng, Dị ứng thời tiết",
    workDays: [1, 2, 4, 6], startTime: "08:00", endTime: "17:30",
    price: 300000, area: "TP. Thủ Đức"
  },
  {
    id: 5, name: "BS. Lê Hoàng G", letter: "G", type: "bac-si",
    specialty: "Tim mạch", rating: 4.7, visits: 66, experience: 15,
    workplace: "Viện Tim TP.HCM",
    treats: "Rối loạn nhịp tim, Suy tim, Theo dõi huyết áp định kỳ",
    workDays: [2, 5], startTime: "08:00", endTime: "16:00",
    price: 400000, area: "TP. Thủ Đức"
  },
  {
    id: 6, name: "BS. Đỗ Thu H", letter: "H", type: "bac-si",
    specialty: "Da liễu", rating: 4.6, visits: 58, experience: 7,
    workplace: "Bệnh viện Da liễu TP.HCM",
    treats: "Viêm da cơ địa, Mụn trứng cá, Nấm da, Dị ứng mẩn ngứa",
    workDays: [6, 0], startTime: "08:00", endTime: "12:00",
    price: 250000, area: "TP. Thủ Đức"
  },
  {
    id: 7, name: "ThS. Bùi Quang K", letter: "K", type: "bac-si",
    specialty: "Thần kinh", rating: 4.8, visits: 73, experience: 11,
    workplace: "Bệnh viện Nhân dân 115",
    treats: "Đau đầu kéo dài, Mất ngủ, Rối loạn tiền đình, Theo dõi sau đột quỵ",
    workDays: [1, 3], startTime: "13:30", endTime: "19:00",
    price: 380000, area: "TP. Thủ Đức"
  },
  {
    id: 8, name: "BS. Phan Ngọc L", letter: "L", type: "bac-si",
    specialty: "Sản phụ khoa", rating: 4.9, visits: 104, experience: 13,
    workplace: "Bệnh viện Từ Dũ",
    treats: "Khám thai định kỳ, Chăm sóc mẹ sau sinh, Tư vấn sức khỏe sinh sản",
    workDays: [1, 2, 3, 4, 5], startTime: "08:00", endTime: "17:00",
    price: 320000, area: "TP. Thủ Đức"
  },
  {
    id: 9, name: "ĐD. Lê Thị M", letter: "M", type: "dieu-duong",
    specialty: "Chăm sóc người cao tuổi", rating: 4.9, visits: 210, experience: 8,
    workplace: "Bệnh viện TP. Thủ Đức",
    treats: "Theo dõi sinh hiệu, Hỗ trợ vệ sinh cá nhân, Nhắc uống thuốc",
    workDays: [0, 1, 2, 3, 4, 5, 6], startTime: "07:00", endTime: "19:00",
    price: 200000, area: "TP. Thủ Đức"
  },
  {
    id: 10, name: "ĐD. Võ Văn N", letter: "N", type: "dieu-duong",
    specialty: "Chăm sóc vết thương", rating: 4.8, visits: 165, experience: 6,
    workplace: "Bệnh viện Lê Văn Thịnh",
    treats: "Thay băng, Rửa vết thương, Cắt chỉ sau phẫu thuật",
    workDays: [1, 2, 3, 4, 5, 6], startTime: "08:00", endTime: "18:00",
    price: 220000, area: "TP. Thủ Đức"
  },
  {
    id: 11, name: "ĐD. Ngô Thị P", letter: "P", type: "dieu-duong",
    specialty: "Tiêm truyền tại nhà", rating: 4.7, visits: 189, experience: 9,
    workplace: "Bệnh viện Quân dân y miền Đông",
    treats: "Truyền dịch, Tiêm thuốc theo đơn bác sĩ, Lấy máu xét nghiệm",
    workDays: [0, 1, 2, 3, 4, 5, 6], startTime: "06:30", endTime: "20:00",
    price: 250000, area: "TP. Thủ Đức"
  },
  {
    id: 12, name: "ĐD. Huỳnh Minh Q", letter: "Q", type: "dieu-duong",
    specialty: "Vật lý trị liệu", rating: 4.6, visits: 97, experience: 5,
    workplace: "Bệnh viện Phục hồi chức năng TP.HCM",
    treats: "Tập vận động, Xoa bóp phục hồi, Hướng dẫn bài tập tại nhà",
    workDays: [2, 4, 6], startTime: "14:00", endTime: "20:00",
    price: 230000, area: "TP. Thủ Đức"
  }
];

/* 12 người ở trên là BÁC SĨ MẪU, mỗi người có 1 tài khoản dùng thử để đăng nhập khu làm việc:
     tên đăng nhập = họ tên viết liền không dấu       (Trần Ngọc T -> tranngoct)
     mật khẩu      = chữ cái đầu của họ tên + "123"   (Trần Ngọc T -> tnt123)
     hoặc dùng số điện thoại 0901234567 (mã 1) -> 0901234578 (mã 12) với cùng mật khẩu đó.
   Nhờ vậy khách đặt lịch với bác sĩ nào thì đăng nhập tài khoản của đúng bác sĩ đó sẽ thấy lịch vừa đặt.
   (Danh sách phía máy chủ nằm ở api/_lib/catalog.js – sửa ở đây thì sửa cả bên đó.)
   baseVisits : số lượt khám gốc, lượt khám xong mới sẽ được cộng thêm vào (xem getDoctorVisits) */
const SAMPLE_DOCTOR_COUNT = doctorData.length;
const DEMO_PASSWORD = "password123";      // mật khẩu của khách hàng dùng thử 0912345678

// "ThS. Trần Ngọc T" -> ["tran", "ngoc", "t"]: bỏ học vị, bỏ dấu tiếng Việt, viết thường
function getNameWords(fullName) {
  const withoutTitle = fullName.replace(/^(ThS|BS|ĐD|TS|PGS)\.\s*/, "");
  const noAccent = withoutTitle.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
  return noAccent.toLowerCase().split(/\s+/);
}

// Lịch làm việc viết gọn thành 1 chuỗi để so sánh: "1,3,5|08:00|17:00"
function getScheduleKey(doctor) {
  return doctor.workDays.join(",") + "|" + doctor.startTime + "|" + doctor.endTime;
}

for (const doctor of doctorData) {
  doctor.phone = "09012345" + (66 + doctor.id);       // mã 1 -> 0901234567
  const nameWords = getNameWords(doctor.name);
  doctor.username = nameWords.join("");                                                    // tranngoct
  doctor.password = nameWords.map(function (word) { return word[0]; }).join("") + "123";   // tnt123
  doctor.baseVisits = doctor.visits;
  // Lịch làm việc và chuyên trị gốc -> biết bác sĩ đã tự sửa hay chưa (js/dat-kham.js dùng)
  doctor.baseSchedule = getScheduleKey(doctor);
  doctor.baseTreats = doctor.treats;
}

// Bác sĩ mẫu (mã 1..12) hay bác sĩ tự đăng ký
function isSampleDoctor(doctor) {
  return Number(doctor.id) >= 1 && Number(doctor.id) <= SAMPLE_DOCTOR_COUNT;
}

// Phí di chuyển cố định cho mỗi lượt đến nhà
const TRAVEL_FEE = 30000;

// Tên hiển thị của các trạng thái lịch hẹn
const STATUS_NAMES = {
  "cho-xac-nhan": "Chờ xác nhận",
  "sap-toi": "Sắp tới",
  "hoan-thanh": "Đã hoàn thành",
  "da-huy": "Đã hủy"
};


/* ---------- 2. HÀM ĐỊNH DẠNG ---------- */

// 300000 -> "300.000đ"
function formatMoney(amount) {
  return amount.toLocaleString("vi-VN") + "đ";
}

/* Nạp thêm bác sĩ / điều dưỡng đã đăng ký NGAY TRÊN TRÌNH DUYỆT NÀY khi không có máy chủ
   (mở web bằng Live Server). Tài khoản đăng ký qua máy chủ (server: true) không nạp ở đây:
   máy chủ sẽ gửi về trong danh sách bác sĩ sau khi bác sĩ điền xong Hồ sơ hành nghề (mục 7).
   Bác sĩ mới chưa có lượt khám và chưa có điểm đánh giá (rating: null). */
function loadRegisteredDoctorsToData() {
  const accounts = readAccounts();
  const doctorAccounts = accounts.filter(function (acc) {
    return acc.role === "bac-si" && acc.server !== true;
  });

  doctorAccounts.forEach(function (acc, index) {
    const doctorProf = acc.phone ? readDoctorProfile("homecare_doctor_profile_" + acc.phone) : null;

    const alreadyExists = doctorData.some(function (d) {
      return acc.phone && d.phone === acc.phone;
    });
    if (!alreadyExists && acc.fullname) {
      const isNurse = Array.isArray(acc.certificates) && acc.certificates.includes("dieu-duong");
      const title = isNurse ? "ĐD. " : (/^(BS|ThS|TS)/.test(acc.fullname) ? "" : "BS. ");
      const initial = acc.fullname.trim().split(" ").slice(-1)[0].charAt(0).toUpperCase();

      doctorData.push({
        id: 100 + index,
        name: title + acc.fullname,
        letter: initial,
        type: isNurse ? "dieu-duong" : "bac-si",
        specialty: (doctorProf && doctorProf.specialty) || acc.specialty || (isNurse ? "Chăm sóc & Điều dưỡng tại nhà" : "Nội tổng quát & Đa khoa"),
        rating: null,
        visits: 0,
        experience: doctorProf && Number.isInteger(doctorProf.experience) ? doctorProf.experience : null,
        workplace: (doctorProf && doctorProf.workplace) || "",
        treats: (doctorProf && doctorProf.treats) || acc.treats || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
        bio: (doctorProf && doctorProf.bio) || "",
        workDays: (doctorProf && doctorProf.workDays) || [1, 2, 3, 4, 5, 6],
        startTime: (doctorProf && doctorProf.startTime) || "08:00",
        endTime: (doctorProf && doctorProf.endTime) || "17:00",
        price: (doctorProf && doctorProf.price) || 300000,
        area: (doctorProf && doctorProf.area) || acc.street || "TP. Hồ Chí Minh",
        phone: acc.phone
      });
    }
  });
}

/* Phần hồ sơ bác sĩ lưu ở trình duyệt (hồ sơ hành nghề + lịch làm việc đã sửa).
   v: 2 = bản lưu kiểu mới. Bản kiểu cũ chứa sẵn nơi công tác, số năm kinh nghiệm... do web tự điền
   chứ không phải bác sĩ nhập, nên không dùng nữa. */
const DOCTOR_PROFILE_VERSION = 2;

function readDoctorProfile(key) {
  try {
    const profile = JSON.parse(localStorage.getItem(key));
    return profile !== null && typeof profile === "object" && profile.v === DOCTOR_PROFILE_VERSION ? profile : null;
  } catch (e) {
    return null;
  }
}

// Danh sách tài khoản đã đăng ký trên trình duyệt này (js/dang-ky.js lưu)
function readAccounts() {
  try {
    const accounts = JSON.parse(localStorage.getItem("homecare_accounts"));
    return Array.isArray(accounts) ? accounts : [];
  } catch (e) {
    return [];
  }
}
loadRegisteredDoctorsToData();

// Tìm bác sĩ theo id. id lấy từ link (?id=3) là chuỗi "3" -> đổi sang số
function findDoctor(id) {
  const idNumber = Number(id);
  for (const doctor of doctorData) {
    if (doctor.id === idNumber) {
      return doctor;
    }
  }
  return null;              // không tìm thấy
}

// Đổi các ký tự đặc biệt của HTML thành dạng an toàn.
// Dùng khi đưa chữ NGƯỜI DÙNG GÕ vào innerHTML, tránh lỗi bảo mật XSS
// (VD: người dùng gõ <script> vào ô địa chỉ thì chỉ hiện ra chữ, không chạy).
function escapeHTML(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}


/* ---------- 3. DỊCH VỤ CỦA TỪNG BÁC SĨ ----------
   Giá dịch vụ tính theo giá khám của bác sĩ đó.
   place: hình thức khám -> quyết định có cần địa chỉ và phí di chuyển không
     "home"   : đến nhà người bệnh (cần địa chỉ, có phí di chuyển)
     "online" : gọi video trực tuyến
     "center" : người bệnh đến trung tâm HomeCare
     "remote" : kê đơn từ xa, gửi đơn thuốc điện tử
   Theo Figma, bác sĩ có 4 gói theo thứ tự: Khám bệnh tại nhà, Tư vấn online,
   Khám tại trung tâm HomeCare, Kê thuốc theo đơn.
   (Bảng giá phía máy chủ nằm ở api/_lib/catalog.js – sửa ở đây thì sửa cả bên đó.) */
function getServices(doctor) {
  if (doctor.type === "dieu-duong") {
    return [
      { id: "cham-soc-2h", name: "Chăm sóc tại nhà (2 giờ)", duration: "120 phút", price: doctor.price,
        desc: "Điều dưỡng đến nhà chăm sóc theo yêu cầu", place: "home" },
      { id: "cham-soc-4h", name: "Chăm sóc tại nhà (4 giờ)", duration: "240 phút", price: doctor.price * 2 - 50000,
        desc: "Tiết kiệm hơn so với đặt 2 lần lẻ", place: "home" },
      { id: "lay-mau", name: "Lấy mẫu xét nghiệm tại nhà", duration: "20 phút", price: 120000,
        desc: "Mẫu được gửi về phòng xét nghiệm đạt chuẩn ISO 15189", place: "home" },
      { id: "tiem-truyen", name: "Tiêm / truyền dịch theo đơn", duration: "30 - 90 phút", price: doctor.price + 80000,
        desc: "Bắt buộc có đơn thuốc của bác sĩ", place: "home" }
    ];
  }

  return [
    { id: "kham-tai-nha", name: "Khám bệnh tại nhà", duration: "45 - 60 phút", price: doctor.price,
      desc: "Bác sĩ đến tận nhà thăm khám, tư vấn và kê đơn", place: "home" },
    { id: "tu-van-online", name: "Tư vấn online", duration: "30 phút", price: 150000,
      desc: "Gọi video với bác sĩ, không cần di chuyển", place: "online" },
    { id: "kham-trung-tam", name: "Khám tại trung tâm HomeCare", duration: "30 phút", price: 200000,
      desc: "Đến trung tâm khám đúng giờ hẹn, không phải chờ", place: "center" },
    { id: "ke-thuoc", name: "Kê thuốc theo đơn", duration: "15 phút", price: 100000,
      desc: "Bác sĩ xem đơn cũ, kê lại thuốc và gửi đơn điện tử trong ngày", place: "remote" }
  ];
}

/* Các gói cũ đã ngừng nhận đặt mới. Giữ lại tên để lịch hẹn cũ (đã đặt trước khi đổi
   bảng dịch vụ) vẫn hiện đúng tên dịch vụ ở trang hồ sơ. legacy: true = không đặt mới được */
const LEGACY_SERVICES = [
  { id: "tai-kham", name: "Tái khám tại nhà", place: "home", legacy: true },
  { id: "kham-xet-nghiem", name: "Khám + xét nghiệm máu cơ bản", place: "home", legacy: true },
  { id: "tu-van-video", name: "Tư vấn online", place: "online", legacy: true }
];

// Tên ngắn của hình thức khám (ô "Hình thức" ở phần tóm tắt lịch hẹn)
const PLACE_NAMES = {
  home: "Khám tại nhà",
  online: "Gọi video trực tuyến",
  center: "Khám tại trung tâm HomeCare",
  remote: "Kê đơn từ xa"
};

// Mô tả đầy đủ cho các hình thức KHÔNG đến nhà (thay cho dòng địa chỉ)
const PLACE_DETAILS = {
  online: "Gọi video trực tuyến – link gửi qua SMS trước giờ hẹn",
  center: "Khám tại trung tâm HomeCare – Khu phố 6, P. Linh Trung, TP. Thủ Đức",
  remote: "Kê đơn từ xa – đơn thuốc điện tử gửi qua SMS trong ngày"
};

// Dịch vụ này bác sĩ có đến nhà không (đến nhà mới cần địa chỉ + phí di chuyển)
function isHomeService(service) {
  return service === null || service === undefined || service.place === undefined || service.place === "home";
}

// Trả tiền mặt chỉ áp dụng khi gặp trực tiếp bác sĩ (tại nhà hoặc tại trung tâm)
function isCashAllowed(service) {
  return isHomeService(service) || service.place === "center";
}

// Tìm 1 dịch vụ theo id trong danh sách dịch vụ của bác sĩ (kể cả gói cũ, để hiện tên)
function findService(doctor, serviceId) {
  for (const service of getServices(doctor)) {
    if (service.id === serviceId) {
      return service;
    }
  }
  for (const service of LEGACY_SERVICES) {
    if (service.id === serviceId) {
      return service;
    }
  }
  return null;
}

// Chỉ tìm trong các gói ĐANG nhận đặt lịch (trang đặt lịch, thanh toán dùng hàm này)
function findBookableService(doctor, serviceId) {
  const service = findService(doctor, serviceId);
  return service !== null && service.legacy !== true ? service : null;
}

// "0376906209" -> "0376 906 209" cho dễ đọc. Số không đủ 10 chữ số thì giữ nguyên
function formatPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) {
    return digits.slice(0, 4) + " " + digits.slice(4, 7) + " " + digits.slice(7);
  }
  return String(phone || "");
}


/* ---------- 4. LỊCH LÀM VIỆC ---------- */
const WEEKDAY_NAMES = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

// Cộng thêm số ngày vào ngày hôm nay (số âm = lùi về quá khứ)
function addDays(dayCount) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + dayCount);
  return date;
}

// Date -> "2026-11-25" (dạng dùng để lưu và gắn vào link)
// padStart(2, "0"): thêm số 0 phía trước cho đủ 2 chữ số (5 -> "05")
function toDateKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + month + "-" + day;
}

// "2026-11-25" -> đối tượng Date
function fromDateKey(dateKey) {
  const parts = dateKey.split("-");
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

// "2026-11-25" -> "Thứ 4, 25/11/2026"
function formatDate(dateKey) {
  const date = fromDateKey(dateKey);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return WEEKDAY_NAMES[date.getDay()] + ", " + day + "/" + month + "/" + date.getFullYear();
}

// Các ngày đặt lịch được: HÔM NAY và 7 ngày tới
function getNextDays() {
  const days = [];
  for (let i = 0; i <= 7; i++) {
    days.push(addDays(i));
  }
  return days;
}

// Lịch khám phải đặt trước ít nhất bao nhiêu giờ (giống MIN_LEAD_HOURS trong api/bookings.js)
const MIN_LEAD_HOURS = 3;

// Khung giờ này còn cách hiện tại dưới 3 giờ (hoặc đã qua) -> không đặt được nữa
function isTooSoon(dateKey, time) {
  const start = fromDateKey(dateKey);
  start.setMinutes(toMinutes(time));
  return start.getTime() - Date.now() < MIN_LEAD_HOURS * 60 * 60 * 1000;
}

// Mọi khung giờ của ngày này đều đã quá hạn đặt trước (VD: mở trang vào buổi tối thì hôm nay hết giờ đặt)
function isDayTooLate(doctor, dateKey) {
  return getTimeSlots(doctor).every(function (time) { return isTooSoon(dateKey, time); });
}

/* Ô "Hôm nay" và 7 ngày tới được tính theo ngày giờ của máy mỗi lần vẽ lịch.
   Nếu trang vẫn đang mở lúc sang ngày mới (để tab qua đêm) thì gọi lại hàm vẽ lịch (redraw),
   để ô "Hôm nay" tự chuyển sang ngày mới mà không cần tải lại trang.
   Kiểm tra 30 giây 1 lần, và kiểm tra ngay khi quay lại tab / mở lại máy / bấm nút Back. */
function onDayChange(redraw) {
  let shownDay = toDateKey(new Date());

  function check() {
    const today = toDateKey(new Date());
    if (today !== shownDay) {
      shownDay = today;
      redraw();
    }
  }

  setInterval(check, 30000);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
}

// Bác sĩ có làm việc vào ngày này không?
function isWorkingDay(doctor, date) {
  return doctor.workDays.includes(date.getDay());
}

// "08:30" -> 510 (số phút tính từ 0 giờ), để dễ cộng trừ
function toMinutes(time) {
  const parts = time.split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

// 510 -> "08:30"
function toTimeText(minutes) {
  const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
  const minute = String(minutes % 60).padStart(2, "0");
  return hour + ":" + minute;
}

// Chia ca làm thành các khung 1 tiếng. Ca 08:00 - 12:00 -> 08:00, 09:00, 10:00, 11:00
function getTimeSlots(doctor) {
  const slots = [];
  const end = toMinutes(doctor.endTime);
  for (let time = toMinutes(doctor.startTime); time + 60 <= end; time += 60) {
    slots.push(toTimeText(time));
  }
  return slots;
}

/* Khung giờ bác sĩ đã bận (ngoài các lịch đặt thật lưu trên database):
   - Bác sĩ mẫu: giả lập một số khung giờ bận theo công thức cố định
     (cùng ngày, cùng giờ thì kết quả luôn giống nhau mỗi lần mở trang),
     cộng với các lịch hẹn mẫu của bác sĩ đó (mục 5b).
   - Bác sĩ tự đăng ký: không giả lập, chỉ bận khi có lịch đặt thật. */
function isSlotBooked(doctor, dateKey, slotIndex) {
  if (isSampleDoctor(doctor) === false) {
    return false;
  }
  const time = getTimeSlots(doctor)[slotIndex];
  const hasSample = getDoctorSamples(doctor.id).some(function (item) {
    return item.date === dateKey && item.time === time && item.status !== "da-huy";
  });
  if (hasSample) {
    return true;
  }
  const day = fromDateKey(dateKey).getDate();
  return (day + slotIndex * 3 + doctor.id) % 5 === 0;
}


/* ---------- 5. LƯU TRỮ BẰNG LOCALSTORAGE ----------
   localStorage lưu dữ liệu ngay trong trình duyệt, tắt máy mở lại vẫn còn.
   Chỉ lưu được CHUỖI -> dùng JSON.stringify để đổi mảng/object thành chuỗi,
   JSON.parse để đổi ngược lại.
   Bọc trong try...catch vì một số trình duyệt (chế độ ẩn danh) có thể chặn. */
function readStorage(key, defaultValue) {
  try {
    const text = localStorage.getItem(key);
    if (text === null) {
      return defaultValue;
    }
    return JSON.parse(text);
  } catch (error) {
    return defaultValue;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Không lưu được thì bỏ qua, trang vẫn chạy bình thường
  }
}

function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    // bỏ qua
  }
}

// Tài khoản đang đăng nhập (do js/dang-nhap.js lưu), chưa đăng nhập thì null
function getCurrentUser() {
  return readStorage("homecare_user", null);
}

/* Danh sách lịch hẹn của khách hàng ĐANG ĐĂNG NHẬP.
   Mỗi tài khoản có danh sách riêng (khóa localStorage kèm số điện thoại), nhờ vậy
   tài khoản mới sẽ thấy "Bạn chưa có lịch hẹn nào" đúng như bản thiết kế Figma,
   không lẫn lịch hẹn của tài khoản khác dùng chung trình duyệt.
   Riêng tài khoản dùng thử (0912345678) có thêm 3 lịch hẹn mẫu (mục 5b). */
const DEMO_CUSTOMER_PHONE = "0912345678";
const APPOINTMENT_KEY_PREFIX = "homecare_appointments_";

function getAppointmentKey() {
  const user = getCurrentUser();
  const phone = user !== null ? String(user.phone || user.username || "") : "";
  return APPOINTMENT_KEY_PREFIX + (phone !== "" ? phone : "khach");
}

// Đọc 1 danh sách lịch hẹn đã lưu (không gồm lịch mẫu: lịch mẫu luôn được tạo mới theo ngày hôm nay)
function readAppointmentList(key) {
  const list = readStorage(key, []);
  if (Array.isArray(list) === false) {
    return [];
  }
  return list.filter(function (item) { return isSampleCode(item.code) === false; });
}

function getAppointments() {
  const key = getAppointmentKey();
  const list = readAppointmentList(key);
  if (key === APPOINTMENT_KEY_PREFIX + DEMO_CUSTOMER_PHONE) {
    return list.concat(getCustomerSamples());
  }
  return list;
}

function saveAppointments(list) {
  writeStorage(getAppointmentKey(), list.filter(function (item) { return isSampleCode(item.code) === false; }));
}

// Tất cả khóa localStorage đang chứa lịch hẹn của khách hàng (mọi tài khoản trên trình duyệt này)
function getAppointmentKeys() {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key !== null && key.indexOf(APPOINTMENT_KEY_PREFIX) === 0) {
        keys.push(key);
      }
    }
  } catch (error) {
    // localStorage bị chặn -> coi như không có
  }
  return keys;
}

// Lịch hẹn mà các khách hàng trên trình duyệt này đã đặt (phía bác sĩ dùng để thấy lịch đặt với mình)
function getAllLocalAppointments() {
  let all = [];
  for (const key of getAppointmentKeys()) {
    all = all.concat(readAppointmentList(key));
  }
  return all;
}


/* ---------- 5b. LỊCH HẸN MẪU ----------
   Để tài khoản dùng thử có sẵn dữ liệu khi demo:
   - Khách hàng mẫu Nguyễn Văn A (0912345678) có 3 lịch: sắp tới, đã hoàn thành, đã hủy.
   - ThS. Trần Ngọc T (0901234567) có thêm 5 lịch của các bệnh nhân khác.
   Một lịch mẫu là MỘT bản ghi dùng chung cho cả 2 phía: khách hàng mẫu thấy lịch HC204517
   thì tài khoản ThS. Trần Ngọc T cũng thấy đúng lịch đó, với cùng trạng thái.

   Ngày khám tính theo ngày hôm nay và rơi đúng vào ngày bác sĩ làm việc, nên mở web
   hôm nào thì lịch "sắp tới" vẫn nằm ở tương lai. Trạng thái đã đổi (xác nhận, hủy...)
   lưu riêng trong localStorage theo mã lịch hẹn. */
const SAMPLE_STATUS_KEY = "homecare_sample_status";

/* Trạng thái người dùng đã đổi trên các lịch hẹn mẫu (xác nhận, khám xong, hủy...), lưu dạng
     { day: "2026-12-23", statuses: { HC905117: "sap-toi" } }
   Ngày giờ của lịch mẫu được tính lại theo "hôm nay" mỗi ngày (xem sampleWorkDate), nên sang ngày mới
   chúng là một loạt lịch mới -> phần trạng thái đã đổi chỉ có giá trị trong đúng NGÀY đổi.
   Nếu giữ sang hôm sau sẽ có lịch "Đã hoàn thành" mà ngày khám lại nằm ở tương lai. */
function readSampleStatus() {
  const saved = readStorage(SAMPLE_STATUS_KEY, null);
  const isToday = saved !== null && typeof saved === "object" && saved.day === toDateKey(new Date());
  if (isToday === false || saved.statuses === null || typeof saved.statuses !== "object") {
    return {};                    // chưa đổi gì, bản lưu của ngày khác, hoặc bản lưu kiểu cũ
  }
  return saved.statuses;
}

// Lịch làm việc gốc của 3 bác sĩ có lịch mẫu (không đổi theo phần bác sĩ tự sửa,
// vì lịch đã hẹn trước đó vẫn giữ nguyên ngày giờ)
const SAMPLE_WORK_DAYS = { 1: [1, 3, 5], 3: [1, 2, 3, 4, 5, 6], 9: [0, 1, 2, 3, 4, 5, 6] };

// Ngày làm việc thứ n: n = 1 là ngày làm việc gần nhất kể từ NGÀY MAI, n = -1 là gần nhất kể từ HÔM QUA
function sampleWorkDate(doctorId, n) {
  const workDays = SAMPLE_WORK_DAYS[doctorId];
  const step = n > 0 ? 1 : -1;
  let found = 0;
  for (let offset = step; Math.abs(offset) <= 90; offset += step) {
    const date = addDays(offset);
    if (workDays.includes(date.getDay())) {
      found += 1;
      if (found === Math.abs(n)) {
        return toDateKey(date);
      }
    }
  }
  return toDateKey(addDays(n));
}

function buildSamples() {
  const demoAddress = "12 Đường số 6, P. Linh Trung, TP. Thủ Đức";
  const list = [
    // --- 3 lịch của khách hàng mẫu Nguyễn Văn A ---
    { code: "HC204517", doctorId: 1, serviceId: "kham-tai-nha", date: sampleWorkDate(1, 2), time: "09:00",
      patientOnly: "Nguyễn Văn A", relation: "Bản thân", accountPhone: DEMO_CUSTOMER_PHONE, phone: DEMO_CUSTOMER_PHONE,
      address: demoAddress, note: "", total: 330000, payment: "Tiền mặt khi khám xong", status: "sap-toi" },
    { code: "HC198342", doctorId: 3, serviceId: "kham-tai-nha", date: sampleWorkDate(3, -10), time: "17:30",
      patientOnly: "Nguyễn Minh K", relation: "Con", accountPhone: DEMO_CUSTOMER_PHONE, phone: DEMO_CUSTOMER_PHONE,
      address: demoAddress, note: "Triệu chứng: Sốt, Ho", total: 296000, payment: "Ví MoMo", status: "hoan-thanh" },
    { code: "HC187725", doctorId: 9, serviceId: "cham-soc-2h", date: sampleWorkDate(9, -25), time: "08:00",
      patientOnly: "Nguyễn Văn B", relation: "Bố / mẹ", accountPhone: DEMO_CUSTOMER_PHONE, phone: DEMO_CUSTOMER_PHONE,
      address: demoAddress, note: "", total: 230000, payment: "Chuyển khoản ngân hàng", status: "da-huy" },

    // --- 5 lịch của bệnh nhân khác đặt với ThS. Trần Ngọc T ---
    { code: "HC905117", doctorId: 1, serviceId: "kham-tai-nha", date: sampleWorkDate(1, 1), time: "14:00",
      patientOnly: "Trần Thị Mai", relation: "Bản thân", accountPhone: "0933456789", phone: "0933456789",
      address: "21 Lê Văn Việt, P. Tăng Nhơn Phú A, TP. Thủ Đức",
      note: "Huyết áp cao, hay chóng mặt buổi sáng", total: 330000, payment: "Tiền mặt khi khám xong", status: "cho-xac-nhan" },
    { code: "HC905203", doctorId: 1, serviceId: "kham-trung-tam", date: sampleWorkDate(1, 2), time: "14:00",
      patientOnly: "Lê Văn Hùng", relation: "Bản thân", accountPhone: "0938112233", phone: "0938112233",
      address: PLACE_DETAILS.center,
      note: "Tái khám tiểu đường, mang theo sổ đo đường huyết", total: 200000, payment: "Chuyển khoản ngân hàng", status: "sap-toi" },
    { code: "HC905348", doctorId: 1, serviceId: "kham-tai-nha", date: sampleWorkDate(1, 3), time: "14:00",
      patientOnly: "Phạm Thị Hoa", relation: "Bản thân", accountPhone: "0987654321", phone: "0987654321",
      address: "102 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức",
      note: "", total: 330000, payment: "Chuyển khoản ngân hàng", status: "cho-xac-nhan" },
    { code: "HC904872", doctorId: 1, serviceId: "kham-tai-nha", date: sampleWorkDate(1, -1), time: "09:00",
      patientOnly: "Nguyễn Văn Bình", relation: "Bản thân", accountPhone: "0909876543", phone: "0909876543",
      address: "27 Hoàng Diệu 2, P. Linh Trung, TP. Thủ Đức",
      note: "Đau ngực nhẹ khi gắng sức", total: 330000, payment: "Tiền mặt khi khám xong", status: "hoan-thanh" },
    { code: "HC904615", doctorId: 1, serviceId: "tu-van-online", date: sampleWorkDate(1, -2), time: "15:00",
      patientOnly: "Võ Thị Lan", relation: "Bản thân", accountPhone: "0976543210", phone: "0976543210",
      address: PLACE_DETAILS.online,
      note: "", total: 150000, payment: "Chuyển khoản ngân hàng", status: "hoan-thanh" }
  ];

  const savedStatus = readSampleStatus();
  for (const item of list) {
    // Tên hiện phía khách hàng kèm quan hệ: "Nguyễn Minh K (con)"
    item.patientName = item.relation === "Bản thân" ? item.patientOnly : item.patientOnly + " (" + item.relation.toLowerCase() + ")";
    item.defaultStatus = item.status;                 // trạng thái lúc đầu (để đếm lượt khám mới phát sinh)
    if (STATUS_NAMES[savedStatus[item.code]] !== undefined) {
      item.status = savedStatus[item.code];
    }
    item.sample = true;
  }
  return list;
}

const SAMPLE_CODES = ["HC204517", "HC198342", "HC187725", "HC905117", "HC905203", "HC905348", "HC904872", "HC904615"];

function isSampleCode(code) {
  return SAMPLE_CODES.includes(code);
}

// Lịch mẫu của khách hàng dùng thử
function getCustomerSamples() {
  return buildSamples().filter(function (item) { return item.accountPhone === DEMO_CUSTOMER_PHONE; });
}

// Lịch mẫu mà bệnh nhân đã đặt với 1 bác sĩ (bác sĩ không có lịch mẫu -> mảng rỗng)
function getDoctorSamples(doctorId) {
  return buildSamples().filter(function (item) { return item.doctorId === Number(doctorId); });
}

// Ghi nhớ trạng thái mới của 1 lịch mẫu
function setSampleStatus(code, status) {
  const statuses = readSampleStatus();
  statuses[code] = status;
  writeStorage(SAMPLE_STATUS_KEY, { day: toDateKey(new Date()), statuses: statuses });
}

// Bản lưu lịch mẫu kiểu cũ (ngày cố định, lâu ngày sẽ thành lịch "chờ xác nhận" ở quá khứ) -> bỏ
removeStorage("homecare_doctor_appointments");


/* ---------- 6. ÁP DỤNG PHẦN BÁC SĨ TỰ SỬA ----------
   Bác sĩ sửa hồ sơ / lịch làm việc ở trang ho-so.html -> lưu vào localStorage.
   Mỗi lần nạp file này, chép phần đã sửa đè lên dữ liệu gốc,
   nhờ vậy trang hồ sơ công khai và trang đặt lịch hiện đúng thông tin mới. */
const DOCTOR_EDIT_FIELDS = ["specialty", "workplace", "experience", "price", "treats", "bio", "area", "workDays", "startTime", "endTime"];

// Chỉ chép các mục thuộc hồ sơ hành nghề / lịch làm việc (không chép tên, số điện thoại, email...)
function applyDoctorEdits(doctor, edits) {
  for (const field of DOCTOR_EDIT_FIELDS) {
    if (edits[field] !== undefined && edits[field] !== null && edits[field] !== "") {
      doctor[field] = edits[field];
    }
  }
}

const doctorEdits = readDoctorProfile("homecare_doctor_profile");
if (doctorEdits !== null && doctorEdits.id) {
  const editedDoctor = findDoctor(doctorEdits.id);
  // Phải đúng tài khoản của bác sĩ đó (bản lưu cũ của tài khoản khác thì bỏ qua)
  if (editedDoctor !== null && (!editedDoctor.phone || !doctorEdits.phone || editedDoctor.phone === doctorEdits.phone)) {
    applyDoctorEdits(editedDoctor, doctorEdits);
  }
}

/* ---------- 7. ĐỒNG BỘ BÁC SĨ TỪ MÁY CHỦ CHO MỌI THIẾT BỊ ----------
   GET /api/auth?action=doctors trả về:
   - bác sĩ tự đăng ký đã điền xong Hồ sơ hành nghề (đầy đủ thông tin, mã >= 1000)
   - phần mà bác sĩ mẫu đã tự sửa (sample: true) + extraVisits = số lượt khám xong mới */
let serverDoctorsPromise = null;

/* isFresh = true: dữ liệu vừa tải từ máy chủ (chuẩn nhất) -> bỏ các bác sĩ chỉ có ở trình duyệt
   mà máy chủ không có (bản ghi tạm, bác sĩ chưa hoàn tất hồ sơ...), vì đặt lịch với họ sẽ bị máy chủ từ chối.
   isFresh = false: bản đã lưu lần trước, dùng tạm trong lúc chờ máy chủ. */
function mergeServerDoctors(list, isFresh) {
  if (Array.isArray(list) === false) {
    return;
  }

  if (isFresh) {
    const serverIds = list.map(function (doc) { return Number(doc.id); });
    for (let i = doctorData.length - 1; i >= 0; i--) {
      const doctor = doctorData[i];
      if (isSampleDoctor(doctor)) {
        doctor.extraVisits = 0;
      } else if (serverIds.includes(Number(doctor.id)) === false) {
        doctorData.splice(i, 1);
      }
    }
  }

  for (const doc of list) {
    if (!doc || !doc.id || !doc.name) {
      continue;
    }
    const existing = findDoctor(doc.id);
    if (doc.sample === true) {
      // Bác sĩ mẫu: giữ dữ liệu gốc, chỉ chép phần đã tự sửa + số lượt khám mới
      if (existing !== null) {
        applyDoctorEdits(existing, doc);
        existing.extraVisits = Number(doc.extraVisits) || 0;
      }
    } else if (existing !== null) {
      Object.assign(existing, doc);
      delete existing.draft;
    } else {
      doctorData.push(doc);
    }
  }
}

function loadServerDoctors() {
  if (serverDoctorsPromise !== null) {
    return serverDoctorsPromise;
  }
  serverDoctorsPromise = fetch("/api/auth?action=doctors")
    .then(function (res) {
      const isJson = (res.headers.get("Content-Type") || "").includes("application/json");
      return res.ok && isJson ? res.json() : null;
    })
    .then(function (data) {
      if (data && Array.isArray(data.doctors)) {
        mergeServerDoctors(data.doctors, true);
        writeStorage("homecare_server_doctors", data.doctors);
      }
      return doctorData;
    })
    .catch(function () {
      return doctorData;
    });
  return serverDoctorsPromise;
}

// Bỏ kết quả đã tải, hỏi lại máy chủ (dùng sau khi bác sĩ lưu hồ sơ hành nghề / lịch làm việc,
// để bản lưu ở trình duyệt khớp ngay với database)
function refreshServerDoctors() {
  serverDoctorsPromise = null;
  return loadServerDoctors();
}

mergeServerDoctors(readStorage("homecare_server_doctors", []), false);

/* Trang đặt lịch / thanh toán hiện NGAY bằng dữ liệu bác sĩ đang có (bản lưu từ lần tải trước),
   không bắt người dùng chờ máy chủ. Song song đó vẫn tải bản mới nhất; nếu những thông tin ảnh hưởng
   tới việc đặt lịch của bác sĩ đang hiện (giá khám, ngày giờ làm việc...) vừa thay đổi thì tải lại
   trang 1 lần để hiện đúng. Máy chủ luôn tự tính tiền và kiểm tra ngày giờ nên dữ liệu lưu không bao giờ sai. */
function getBookingSignature(doctor) {
  if (doctor === null || doctor.draft === true) {
    return "khong-dat-duoc";
  }
  return [doctor.name, doctor.type, doctor.price, doctor.workDays.join(","), doctor.startTime, doctor.endTime].join("|");
}

let isPageReloading = false;        // true = trang sắp tự tải lại -> các nút gửi dữ liệu nên dừng lại

function reloadIfDoctorChanged(doctorId) {
  const before = getBookingSignature(findDoctor(doctorId));
  loadServerDoctors().then(function () {
    const after = getBookingSignature(findDoctor(doctorId));
    if (after === before) {
      return;
    }
    /* Chống tải lại vô hạn: ghi nhớ đã tải lại để hiện dữ liệu nào. Nếu tải lại rồi mà trang vẫn lệch
       đúng với dữ liệu đó (bản lưu ở trình duyệt không ghi được...) thì thôi, không tải lại nữa. */
    const mark = doctorId + "|" + after;
    try {
      if (sessionStorage.getItem("homecare_reload_for") === mark) {
        return;
      }
      sessionStorage.setItem("homecare_reload_for", mark);
    } catch (error) {
      return;                       // trình duyệt chặn sessionStorage -> không tự tải lại
    }
    isPageReloading = true;
    window.location.reload();
  });
}


/* ---------- 8. LƯỢT KHÁM VÀ ĐÁNH GIÁ ---------- */

/* Số lượt khám hiển thị = số gốc + lượt khám xong mới trên database (extraVisits)
   + lịch mẫu của bác sĩ này vừa được bấm "Đã khám xong" trên trình duyệt này.
   Bác sĩ tự đăng ký: máy chủ đã đếm sẵn trong visits. */
function getDoctorVisits(doctor) {
  const base = doctor.baseVisits !== undefined ? doctor.baseVisits : (doctor.visits || 0);
  const newSampleVisits = getDoctorSamples(doctor.id).filter(function (item) {
    return item.status === "hoan-thanh" && item.defaultStatus !== "hoan-thanh";
  }).length;
  return base + (doctor.extraVisits || 0) + newSampleVisits;
}

// Bác sĩ đã có điểm đánh giá chưa (bác sĩ mới đăng ký thì chưa: rating = null)
function hasRating(doctor) {
  return typeof doctor.rating === "number";
}


/* ---------- 9. BÁC SĨ ĐANG ĐĂNG NHẬP ----------
   Dùng ở trang hồ sơ (khu làm việc) và trang xem trước hồ sơ công khai. */

// Phần hồ sơ bác sĩ đã lưu ở trình duyệt, theo số điện thoại tài khoản
function getLocalDoctorProfile(phone) {
  let profile = readDoctorProfile("homecare_doctor_profile_" + phone);
  if (profile === null) {
    const shared = readDoctorProfile("homecare_doctor_profile");
    if (shared !== null && shared.phone === phone) {
      profile = shared;
    }
  }
  return profile;
}

// Trả về bản ghi bác sĩ của tài khoản đang đăng nhập (không phải bác sĩ -> null)
function getLoggedInDoctor() {
  const user = getCurrentUser();
  if (user === null || user.role !== "bac-si") {
    return null;
  }
  const phone = String(user.phone || user.username || "");

  // 1. Theo mã bác sĩ máy chủ cấp lúc đăng nhập (bác sĩ mẫu: 1..12, bác sĩ tự đăng ký: >= 1000)
  if (user.doctorId) {
    const byId = findDoctor(user.doctorId);
    if (byId !== null) {
      return byId;
    }
  }

  // 2. Theo số điện thoại (bác sĩ mẫu, bác sĩ đăng ký khi không có máy chủ, bản ghi tạo ở bước 3)
  const byPhone = doctorData.find(function (doctor) { return doctor.phone && doctor.phone === phone; });
  if (byPhone !== undefined) {
    return byPhone;
  }

  /* 3. Bác sĩ tự đăng ký chưa có trong danh sách công khai (chưa điền xong Hồ sơ hành nghề):
        tạo bản ghi từ thông tin tài khoản + phần đã lưu. Không tự bịa nơi công tác hay số năm
        kinh nghiệm: để trống cho bác sĩ tự điền. draft: true = bệnh nhân chưa thấy hồ sơ này. */
  const profile = getLocalDoctorProfile(phone) || {};
  const isNurse = profile.type === "dieu-duong";
  const rawName = String(user.name || profile.fullname || "").trim() || "Bác sĩ HomeCare";
  const name = /^(BS\.|ThS\.|TS\.|ĐD\.)/i.test(rawName) ? rawName : (isNurse ? "ĐD. " : "BS. ") + rawName;
  const words = name.split(" ");
  const created = {
    id: Number(user.doctorId) || 99,
    name: name,
    letter: words[words.length - 1].charAt(0).toUpperCase(),
    type: isNurse ? "dieu-duong" : "bac-si",
    specialty: profile.specialty || (isNurse ? "Chăm sóc & Điều dưỡng tại nhà" : "Nội tổng quát & Đa khoa"),
    rating: null,
    visits: 0,
    experience: Number.isInteger(profile.experience) ? profile.experience : null,
    workplace: profile.workplace || "",
    treats: profile.treats || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
    bio: profile.bio || "",
    workDays: Array.isArray(profile.workDays) && profile.workDays.length > 0 ? profile.workDays : [1, 2, 3, 4, 5, 6],
    startTime: profile.startTime || "08:00",
    endTime: profile.endTime || "17:00",
    price: profile.price || 300000,
    area: profile.area || "TP. Hồ Chí Minh",
    phone: phone,
    draft: true
  };
  doctorData.push(created);
  return created;
}

// Hồ sơ hành nghề đã đủ để hiện cho bệnh nhân chưa (nơi công tác + số năm kinh nghiệm + giá khám)
function isDoctorProfileComplete(doctor) {
  return typeof doctor.workplace === "string" && doctor.workplace.trim() !== "" &&
    Number.isInteger(doctor.experience) && Number(doctor.price) >= 100000;
}
