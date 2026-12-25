/* =========================================================
   API/_LIB/CATALOG.JS - BẢNG GIÁ PHÍA MÁY CHỦ

   AI prompt: "Máy chủ tự tính tiền lịch hẹn, không tin số tiền do
   trình duyệt gửi lên" – phần code này được viết với sự hỗ trợ của AI.

   Vì sao phải có file này? Nếu máy chủ lấy luôn số tiền trình duyệt gửi,
   người dùng có thể sửa thành 1.000đ rồi thanh toán VNPay. Nên máy chủ
   giữ một bản giá riêng (CHÉP TỪ js/du-lieu.js, sửa giá thì sửa cả 2 nơi)
   và tự tính lại.
   ========================================================= */

/* 12 bác sĩ / điều dưỡng mẫu (CHÉP TỪ js/du-lieu.js).
   phone     : số điện thoại của tài khoản bác sĩ này (tài khoản dùng thử). Nhờ vậy khách đặt lịch
               với bác sĩ nào thì đăng nhập tài khoản của đúng bác sĩ đó sẽ thấy lịch vừa đặt.
   username  : tên đăng nhập = họ tên viết liền không dấu (Trần Ngọc T -> tranngoct)
   password  : mật khẩu ban đầu = chữ cái đầu của họ tên + 123 (Trần Ngọc T -> tnt123).
               Bác sĩ đăng nhập bằng tên đăng nhập HOẶC số điện thoại, cùng 1 mật khẩu.
   workDays  : các thứ có làm việc (0 = Chủ nhật ... 6 = Thứ 7), startTime / endTime: ca làm.
               Máy chủ dùng để từ chối lịch đặt vào ngày nghỉ hoặc ngoài giờ làm. */
const DOCTORS = [
  { id: 1, name: "ThS. Trần Ngọc T", type: "bac-si", price: 300000, phone: "0901234567", username: "tranngoct", password: "tnt123", workDays: [1, 3, 5], startTime: "08:00", endTime: "17:00" },
  { id: 2, name: "BS. Trần Lê Trung D", type: "bac-si", price: 350000, phone: "0901234568", username: "tranletrungd", password: "tltd123", workDays: [2, 4, 6], startTime: "07:30", endTime: "18:30" },
  { id: 3, name: "BS. Phạm Thị E", type: "bac-si", price: 280000, phone: "0901234569", username: "phamthie", password: "pte123", workDays: [1, 2, 3, 4, 5, 6], startTime: "16:30", endTime: "20:30" },
  { id: 4, name: "BS. Nguyễn Tuấn Đ", type: "bac-si", price: 300000, phone: "0901234570", username: "nguyentuand", password: "ntd123", workDays: [1, 2, 4, 6], startTime: "08:00", endTime: "17:30" },
  { id: 5, name: "BS. Lê Hoàng G", type: "bac-si", price: 400000, phone: "0901234571", username: "lehoangg", password: "lhg123", workDays: [2, 5], startTime: "08:00", endTime: "16:00" },
  { id: 6, name: "BS. Đỗ Thu H", type: "bac-si", price: 250000, phone: "0901234572", username: "dothuh", password: "dth123", workDays: [6, 0], startTime: "08:00", endTime: "12:00" },
  { id: 7, name: "ThS. Bùi Quang K", type: "bac-si", price: 380000, phone: "0901234573", username: "buiquangk", password: "bqk123", workDays: [1, 3], startTime: "13:30", endTime: "19:00" },
  { id: 8, name: "BS. Phan Ngọc L", type: "bac-si", price: 320000, phone: "0901234574", username: "phanngocl", password: "pnl123", workDays: [1, 2, 3, 4, 5], startTime: "08:00", endTime: "17:00" },
  { id: 9, name: "ĐD. Lê Thị M", type: "dieu-duong", price: 200000, phone: "0901234575", username: "lethim", password: "ltm123", workDays: [0, 1, 2, 3, 4, 5, 6], startTime: "07:00", endTime: "19:00" },
  { id: 10, name: "ĐD. Võ Văn N", type: "dieu-duong", price: 220000, phone: "0901234576", username: "vovann", password: "vvn123", workDays: [1, 2, 3, 4, 5, 6], startTime: "08:00", endTime: "18:00" },
  { id: 11, name: "ĐD. Ngô Thị P", type: "dieu-duong", price: 250000, phone: "0901234577", username: "ngothip", password: "ntp123", workDays: [0, 1, 2, 3, 4, 5, 6], startTime: "06:30", endTime: "20:00" },
  { id: 12, name: "ĐD. Huỳnh Minh Q", type: "dieu-duong", price: 230000, phone: "0901234578", username: "huynhminhq", password: "hmq123", workDays: [2, 4, 6], startTime: "14:00", endTime: "20:00" }
];

// Mật khẩu của khách hàng dùng thử. (Bản trước dùng chung mật khẩu này cho cả 12 bác sĩ mẫu,
// nay mỗi bác sĩ có mật khẩu riêng ở cột password bên trên.)
const DEMO_PASSWORD = "password123";

// Cách gõ khác của tên đăng nhập vẫn được chấp nhận (gõ thừa chữ "g": trangngoct)
const USERNAME_ALIASES = { trangngoct: "tranngoct" };

// Khách hàng dùng thử (giống DEMO_CUSTOMER_PHONE trong js/du-lieu.js)
const DEMO_CUSTOMER = { phone: "0912345678", name: "Nguyễn Văn A" };

// Lịch làm việc mặc định của bác sĩ mới đăng ký (chưa tự chỉnh ở trang hồ sơ)
const DEFAULT_SCHEDULE = { workDays: [1, 2, 3, 4, 5, 6], startTime: "08:00", endTime: "17:00" };

const TRAVEL_FEE = 30000;

const PAYMENT_NAMES = {
  cash: "Tiền mặt khi khám xong",
  bank: "Chuyển khoản ngân hàng",
  momo: "Ví MoMo",
  vnpay: "VNPay (sandbox)"
};

const RELATIONS = ["Bản thân", "Bố / mẹ", "Con", "Vợ / chồng", "Người thân khác"];

// Bác sĩ mẫu theo mã (1..12). Bác sĩ tự đăng ký nằm trong bảng users -> xem api/_lib/doctors.js
function findDoctor(id) {
  const numId = Number(id);
  const found = DOCTORS.find(function (doctor) { return doctor.id === numId; });
  return found || null;
}

// Bác sĩ mẫu theo số điện thoại đăng nhập
function findDoctorByPhone(phone) {
  const found = DOCTORS.find(function (doctor) { return doctor.phone === String(phone || ""); });
  return found || null;
}

// Bác sĩ mẫu theo tên đăng nhập (không phân biệt hoa thường, bỏ khoảng trắng thừa)
function findDoctorByUsername(username) {
  let name = String(username || "").trim().toLowerCase();
  if (USERNAME_ALIASES[name] !== undefined) {
    name = USERNAME_ALIASES[name];
  }
  const found = DOCTORS.find(function (doctor) { return doctor.username === name; });
  return found || null;
}

// Mật khẩu ban đầu của tài khoản dùng thử (bác sĩ mẫu: mật khẩu riêng; khách hàng mẫu: DEMO_PASSWORD).
// Không phải tài khoản dùng thử -> null
function getDemoPassword(phone, role) {
  if (role === "bac-si") {
    const sample = findDoctorByPhone(phone);
    return sample !== null ? sample.password : null;
  }
  return String(phone || "") === DEMO_CUSTOMER.phone ? DEMO_PASSWORD : null;
}

// "08:30" -> 510 (phút tính từ 0 giờ)
function toMinutes(timeText) {
  const parts = String(timeText || "").split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

// Các khung giờ nhận khám, mỗi khung 1 tiếng (giống getTimeSlots() trong js/du-lieu.js)
function getTimeSlots(doctor) {
  const slots = [];
  const end = toMinutes(doctor.endTime);
  for (let time = toMinutes(doctor.startTime); time + 60 <= end; time += 60) {
    slots.push(String(Math.floor(time / 60)).padStart(2, "0") + ":" + String(time % 60).padStart(2, "0"));
  }
  return slots;
}

// Giống hàm getServices() trong js/du-lieu.js
function getServices(doctor) {
  if (doctor.type === "dieu-duong") {
    return [
      { id: "cham-soc-2h", name: "Chăm sóc tại nhà (2 giờ)", price: doctor.price },
      { id: "cham-soc-4h", name: "Chăm sóc tại nhà (4 giờ)", price: doctor.price * 2 - 50000 },
      { id: "lay-mau", name: "Lấy mẫu xét nghiệm tại nhà", price: 120000 },
      { id: "tiem-truyen", name: "Tiêm / truyền dịch theo đơn", price: doctor.price + 80000 }
    ];
  }
  // 4 gói của bác sĩ (theo Figma, chép từ js/du-lieu.js). place = hình thức khám:
  // "home" đến nhà (cần địa chỉ + phí di chuyển), "online" gọi video,
  // "center" khám tại trung tâm, "remote" kê đơn từ xa
  return [
    { id: "kham-tai-nha", name: "Khám bệnh tại nhà", price: doctor.price, place: "home" },
    { id: "tu-van-online", name: "Tư vấn online", price: 150000, place: "online" },
    { id: "kham-trung-tam", name: "Khám tại trung tâm HomeCare", price: 200000, place: "center" },
    { id: "ke-thuoc", name: "Kê thuốc theo đơn", price: 100000, place: "remote" }
  ];
}

// Mô tả hình thức khám cho các gói KHÔNG đến nhà (hiện thay cho dòng địa chỉ)
const PLACE_DETAILS = {
  online: "Gọi video trực tuyến – link gửi qua SMS trước giờ hẹn",
  center: "Khám tại trung tâm HomeCare – Khu phố 6, P. Linh Trung, TP. Thủ Đức",
  remote: "Kê đơn từ xa – đơn thuốc điện tử gửi qua SMS trong ngày"
};

// Gói này bác sĩ có đến nhà không (gói của điều dưỡng không ghi place -> mặc định đến nhà)
function isHomeService(service) {
  return service.place === undefined || service.place === "home";
}

// Tiền mặt chỉ nhận khi gặp trực tiếp bác sĩ: tại nhà hoặc tại trung tâm
function isCashAllowed(service) {
  return isHomeService(service) || service.place === "center";
}

// Dòng "địa điểm" của một lịch hẹn không đến nhà, tra theo mã gói đã lưu.
// Lịch cũ (gói "tu-van-video" trước đây) coi như gọi video
function getPlaceDetail(serviceId) {
  const places = { "tu-van-online": "online", "tu-van-video": "online", "kham-trung-tam": "center", "ke-thuoc": "remote" };
  return PLACE_DETAILS[places[serviceId] || "online"];
}

function findService(doctor, serviceId) {
  if (!doctor) return null;
  const found = getServices(doctor).find(function (service) { return service.id === serviceId; });
  // Không tìm thấy (mã lạ, hoặc gói cũ đã ngừng nhận đặt) -> null để API báo "Gói dịch vụ không hợp lệ".
  // Không tự đổi sang gói khác, vì giá và hình thức khám sẽ khác với gói người dùng đã chọn
  return found || null;
}

// Giống hàm calculateMoney() trong js/thanh-toan.js
function calculateMoney(service, promoCode, paymentMethod) {
  const servicePrice = service.price;
  const travelFee = isHomeService(service) ? TRAVEL_FEE : 0;
  let discount = 0;
  let appliedPromo = null;

  if (promoCode === "HOMECARE10") {
    discount = Math.min(Math.round(servicePrice * 0.1), 50000);
    appliedPromo = promoCode;
  } else if (promoCode === "THAYLUANDEPTRAI") {
    // Giảm đúng 10% phí dịch vụ, không giới hạn số tiền giảm
    discount = Math.round(servicePrice * 0.1);
    appliedPromo = promoCode;
  } else if (promoCode === "GIAM50K" && servicePrice + travelFee >= 300000) {
    discount = 50000;
    appliedPromo = promoCode;
  }

  if (paymentMethod === "momo") {
    discount += Math.min(Math.round(servicePrice * 0.05), 20000);
  }

  return {
    servicePrice: servicePrice,
    travelFee: travelFee,
    discount: discount,
    total: servicePrice + travelFee - discount,
    promoCode: appliedPromo
  };
}

module.exports = {
  DOCTORS,
  DEMO_PASSWORD,
  DEMO_CUSTOMER,
  DEFAULT_SCHEDULE,
  TRAVEL_FEE,
  PAYMENT_NAMES,
  RELATIONS,
  findDoctor,
  findDoctorByPhone,
  findDoctorByUsername,
  getDemoPassword,
  getTimeSlots,
  findService,
  isHomeService,
  isCashAllowed,
  getPlaceDetail,
  calculateMoney
};
