/* =========================================================
   HO-SO.JS - TRANG HỒ SƠ TÀI KHOẢN & QUẢN LÝ LỊCH HẸN
   Người phụ trách: THÀNH VIÊN 2
   Cần nạp js/du-lieu.js và js/api.js trước file này.

   Chức năng:
   1. Đọc tài khoản đăng nhập (js/dang-nhap.js lưu) -> biết là khách hàng hay bác sĩ
   2. Tạo menu bên trái theo vai trò, bấm để chuyển khung nội dung
   3. Khách hàng: xem / lọc / hủy lịch hẹn, sửa thông tin cá nhân
   4. Bác sĩ: xác nhận / từ chối / hoàn thành lịch hẹn,
              sửa hồ sơ hành nghề, chọn ngày làm việc trong tuần
   5. Đăng xuất
   6. Tài khoản đăng nhập bằng OTP: tải lịch hẹn từ database (api/bookings.js),
      hủy / xác nhận lịch thì cập nhật lên database
   7. Theo bản thiết kế Figma:
      - hỏi lại bằng popup (js/tien-ich.js) khi hủy lịch, từ chối lịch, đăng xuất
      - khung thông báo xanh ở đầu cột nội dung sau khi lưu / xác nhận / từ chối / hoàn thành
      - khung "Cài đặt tài khoản" (ảnh đại diện, mật khẩu, thông báo, bảo mật, xóa tài khoản)
      - bác sĩ có khu làm việc riêng: đường dẫn "Khu làm việc", mục "Hồ sơ của tôi"
   ========================================================= */


/* ---------- 1. TÀI KHOẢN ĐANG ĐĂNG NHẬP ---------- */
const currentUser = getCurrentUser();          // null = chưa đăng nhập
const isDoctor = currentUser !== null && currentUser.role === "bac-si";
const viewerRole = isDoctor ? "bac-si" : "khach-hang";

// Bác sĩ mặc định cho tài khoản demo (ThS. Trần Ngọc T)
const DEMO_DOCTOR_ID = 1;

// Lấy thông tin bác sĩ đang đăng nhập dựa trên SĐT hoặc tên
function getLoggedInDoctor() {
  if (!isDoctor || !currentUser) return null;
  const phone = currentUser.phone || currentUser.username;
  const name = currentUser.name || "";

  // 0. Nếu đã có doctorId chuẩn từ Supabase -> ưu tiên khớp đúng ID này
  if (currentUser.doctorId) {
    const byId = findDoctor(currentUser.doctorId);
    if (byId) return byId;
  }

  // 1. Tìm trong doctorData: ưu tiên khớp đúng SĐT trước, sau đó mới đối chiếu tên
  const foundByPhone = doctorData.find(function (d) {
    return d.phone && d.phone === phone;
  });
  if (foundByPhone) return foundByPhone;

  const found = doctorData.find(function (d) {
    return d.name && name && (d.name.toLowerCase() === name.toLowerCase() ||
       d.name.toLowerCase().includes(name.toLowerCase()) ||
       name.toLowerCase().includes(d.name.toLowerCase()));
  });
  if (found) return found;

  // 2. Nếu có doctorId chuẩn từ server nhưng chưa có trong doctorData -> tạo nhanh theo hồ sơ cục bộ/tên hiện tại
  if (currentUser.doctorId) {
    let localProf = null;
    try {
      localProf = JSON.parse(localStorage.getItem("homecare_doctor_profile_" + phone)) ||
        JSON.parse(localStorage.getItem("homecare_doctor_profile"));
    } catch (e) {}
    const docName = (localProf && (!localProf.phone || localProf.phone === phone) && localProf.name) ||
      (/^(BS\.|ThS\.|ĐD\.)/i.test(name) ? name : "BS. " + (name || "Bác sĩ HomeCare"));
    const created = {
      id: Number(currentUser.doctorId),
      name: docName,
      letter: getInitial(docName),
      type: (localProf && localProf.type) || "bac-si",
      specialty: (localProf && localProf.specialty) || "Nội tổng quát & Đa khoa",
      rating: 5.0,
      visits: 0,
      experience: (localProf && localProf.experience) || 5,
      workplace: (localProf && localProf.workplace) || "Phòng khám Đa khoa HomeCare",
      treats: (localProf && localProf.treats) || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
      bio: (localProf && localProf.bio) || "",
      workDays: (localProf && localProf.workDays) || [1, 2, 3, 4, 5, 6],
      startTime: (localProf && localProf.startTime) || "08:00",
      endTime: (localProf && localProf.endTime) || "17:00",
      price: (localProf && localProf.price) || 300000,
      area: (localProf && localProf.area) || "TP. Hồ Chí Minh",
      phone: phone
    };
    doctorData.push(created);
    return created;
  }

  // 2b. Tìm trong danh sách tài khoản đã đăng ký vai trò bác sĩ (đánh số từ 100 giống du-lieu.js và dat-kham.js)
  let accounts = [];
  try { accounts = JSON.parse(localStorage.getItem("homecare_accounts")) || []; } catch (e) {}
  const doctorAccounts = accounts.filter(function (a) { return a.role === "bac-si"; });
  const accIndex = doctorAccounts.findIndex(function (a) {
    return a.phone === phone || (a.fullname && name && a.fullname.toLowerCase() === name.toLowerCase());
  });

  if (accIndex !== -1) {
    const acc = doctorAccounts[accIndex];
    const docId = 100 + accIndex;
    let existing = findDoctor(docId);
    if (!existing) {
      let accDocProf = null;
      try { accDocProf = JSON.parse(localStorage.getItem("homecare_doctor_profile_" + acc.phone)); } catch (e) {}
      existing = {
        id: docId,
        name: (acc.fullname.startsWith("BS") || acc.fullname.startsWith("ThS") ? "" : "BS. ") + acc.fullname,
        letter: getInitial(acc.fullname),
        type: "bac-si",
        specialty: (accDocProf && accDocProf.specialty) || acc.specialty || "Nội tổng quát & Đa khoa",
        rating: 5.0,
        visits: 0,
        treats: (accDocProf && accDocProf.treats) || acc.treats || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
        price: (accDocProf && accDocProf.price) || 300000,
        area: (accDocProf && accDocProf.area) || acc.street || "TP. Hồ Chí Minh",
        phone: acc.phone
      };
      doctorData.push(existing);
    }
    return existing;
  }

  // 3. Nếu là tài khoản mặc định ThS. Trần Ngọc T (SĐT 0901234567)
  if (phone === "0901234567") {
    return findDoctor(DEMO_DOCTOR_ID);
  }

  // 4. Nếu là bác sĩ mới tạo có hồ sơ riêng theo SĐT
  let doctorProf = null;
  try {
    doctorProf = JSON.parse(localStorage.getItem("homecare_doctor_profile_" + phone)) ||
      JSON.parse(localStorage.getItem("homecare_doctor_profile"));
  } catch (e) {}
  if (doctorProf && doctorProf.name && (!doctorProf.phone || doctorProf.phone === phone)) {
    const docId = 99;
    let existing = findDoctor(docId);
    if (!existing) {
      existing = {
        id: docId,
        name: doctorProf.name,
        letter: getInitial(doctorProf.fullname || doctorProf.name),
        type: "bac-si",
        specialty: doctorProf.specialty || "Nội tổng quát & Đa khoa",
        rating: 5.0,
        visits: 0,
        treats: doctorProf.treats || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
        price: doctorProf.price || 300000,
        area: doctorProf.area || "TP. Hồ Chí Minh",
        phone: phone
      };
      doctorData.push(existing);
    }
    return existing;
  }

  return findDoctor(DEMO_DOCTOR_ID);
}

function getCurrentDoctorId() {
  const doc = getLoggedInDoctor();
  return doc ? doc.id : DEMO_DOCTOR_ID;
}

// Menu bên trái của từng vai trò. panel = id của khung nội dung tương ứng
const ACCOUNT_MENUS = {
  "khach-hang": [
    { panel: "lich-hen", icon: "fa-regular fa-calendar-check", text: "Lịch hẹn của tôi" },
    { panel: "thong-tin", icon: "fa-regular fa-user", text: "Thông tin cá nhân" }
  ],
  "bac-si": [
    { panel: "lich-kham", icon: "fa-solid fa-stethoscope", text: "Lịch hẹn bệnh nhân" },
    { panel: "ho-so-hanh-nghe", icon: "fa-regular fa-id-card", text: "Hồ sơ hành nghề" },
    { panel: "lich-lam-viec", icon: "fa-regular fa-clock", text: "Lịch làm việc" }
  ]
};


/* ---------- 2. LẤY CÁC PHẦN TỬ HTML ---------- */
const accountMenu = document.getElementById("account-menu");
const accountPanels = document.querySelectorAll(".account-panel");
const customerList = document.getElementById("customer-list");
const doctorList = document.getElementById("doctor-list");


/* ---------- 3. HÀM TIỆN ÍCH ---------- */

// Chữ cái đầu của TÊN (từ cuối cùng): "Nguyễn Văn An" -> "A"
function getInitial(fullName) {
  const words = fullName.trim().split(" ");
  return words[words.length - 1].charAt(0).toUpperCase();
}

// Lịch hẹn chưa diễn ra (chờ xác nhận hoặc sắp tới)
function isUpcoming(status) {
  return status === "cho-xac-nhan" || status === "sap-toi";
}

// Sắp xếp: lịch chưa diễn ra lên đầu (gần nhất trước), lịch cũ xuống dưới (mới nhất trước)
function sortAppointments(list) {
  // slice() tạo bản sao để không làm đổi thứ tự mảng gốc
  return list.slice().sort(function (a, b) {
    const groupA = isUpcoming(a.status) ? 0 : 1;
    const groupB = isUpcoming(b.status) ? 0 : 1;
    if (groupA !== groupB) {
      return groupA - groupB;
    }

    const timeA = a.date + " " + a.time;      // "2026-11-25 09:00" so sánh được như chuỗi
    const timeB = b.date + " " + b.time;
    if (groupA === 0) {
      return timeA < timeB ? -1 : 1;           // sắp tới: gần nhất trước
    }
    return timeA > timeB ? -1 : 1;             // đã qua: mới nhất trước
  });
}

// Lịch hẹn có thuộc tab lọc đang chọn không
function matchFilter(status, filter) {
  if (filter === "tat-ca") {
    return true;
  }
  // Khách hàng: tab "Sắp tới" gồm cả lịch đang chờ xác nhận
  if (filter === "sap-toi" && viewerRole === "khach-hang") {
    return isUpcoming(status);
  }
  return status === filter;
}

// Đổi trạng thái 1 lịch hẹn theo mã, rồi lưu lại vào đúng danh sách chứa nó.
// Trả về Promise: true = đã đổi xong, false = máy chủ từ chối (đã báo lỗi cho người dùng)
async function changeStatus(code, newStatus) {
  // Lịch lưu trên database -> cập nhật lên máy chủ (hàm ở mục 16)
  if (isServerAppointment(code)) {
    return changeServerStatus(code, newStatus);
  }

  // Lịch của khách hàng lưu theo từng tài khoản (xem du-lieu.js), lịch mẫu của bác sĩ lưu riêng
  const storageKeys = getAppointmentKeys().concat(["homecare_doctor_appointments"]);

  for (const key of storageKeys) {
    const list = readStorage(key, []);
    for (const item of list) {
      if (item.code === code) {
        item.status = newStatus;
        writeStorage(key, list);
        return true;
      }
    }
  }
  return true;
}

/* Khung thông báo xanh ở đầu cột nội dung (theo Figma "Thông báo thành công"):
   dòng tiêu đề đậm + dòng giải thích. Khung nằm yên tới khi người dùng làm việc khác
   (chuyển khung, bấm nút khác) để ai đọc chậm cũng kịp đọc. */
const accountNotice = document.getElementById("account-notice");

function showNotice(title, text) {
  document.getElementById("account-notice-title").textContent = title;
  document.getElementById("account-notice-text").textContent = text;
  accountNotice.hidden = false;
  // Khung nằm ở đầu cột: đang cuộn xuống dưới thì kéo lên cho thấy
  if (accountNotice.getBoundingClientRect().top < 140) {
    accountNotice.scrollIntoView({ block: "center" });
  }
}

function hideNotice() {
  accountNotice.hidden = true;
}

// "2026-12-25" -> "25/12/2026" (dùng trong câu hỏi của popup)
function formatShortDate(dateKey) {
  const parts = String(dateKey).split("-");
  return parts.length === 3 ? parts[2] + "/" + parts[1] + "/" + parts[0] : String(dateKey);
}

// [1, 3, 5] -> "Thứ 2, 4, 6";  [6, 0] -> "Thứ 7, Chủ nhật"
function formatWorkDays(workDays) {
  const numbers = [];
  for (const day of [1, 2, 3, 4, 5, 6]) {
    if (workDays.includes(day)) {
      numbers.push(day + 1);
    }
  }
  const parts = [];
  if (numbers.length > 0) {
    parts.push("Thứ " + numbers.join(", "));
  }
  if (workDays.includes(0)) {
    parts.push("Chủ nhật");
  }
  return parts.join(", ");
}

/* Ảnh đại diện người dùng tự tải lên (khung Cài đặt tài khoản), lưu theo số điện thoại.
   Trả về chuỗi "data:image/..." hoặc null nếu chưa có ảnh. */
function getAvatarKey() {
  return "homecare_avatar_" + ((currentUser && (currentUser.phone || currentUser.username)) || "khach");
}

function getAvatarImage() {
  const image = readStorage(getAvatarKey(), null);
  return typeof image === "string" && image.indexOf("data:image/") === 0 ? image : null;
}

// Gắn ảnh (hoặc chữ cái đầu nếu chưa có ảnh) vào 1 vòng tròn avatar
function paintAvatar(element, letter) {
  const image = getAvatarImage();
  element.textContent = letter;
  element.classList.toggle("has-image", image !== null);
  element.style.backgroundImage = image !== null ? 'url("' + image + '")' : "";
}

function showFieldError(inputId, message) {
  document.getElementById(inputId).classList.add("invalid");
  document.getElementById(inputId + "-error").textContent = message;
}

function clearFieldErrors(form) {
  for (const input of form.querySelectorAll(".invalid")) {
    input.classList.remove("invalid");
  }
  for (const error of form.querySelectorAll(".error-text")) {
    error.textContent = "";
  }
}


/* ---------- 4. DỮ LIỆU CỦA TỪNG VAI TRÒ ---------- */

// Hồ sơ khách hàng. Phân biệt theo số điện thoại tài khoản đang đăng nhập
function getProfile() {
  const currentPhone = (currentUser && (currentUser.phone || currentUser.username)) || "";
  const profileKey = currentPhone ? "homecare_profile_" + currentPhone : "homecare_profile";
  let saved = readStorage(profileKey, null);

  if (!saved) {
    saved = readStorage("homecare_profile", null);
    // Nếu hồ sơ cũ trong máy thuộc về số điện thoại khác -> tuyệt đối không dùng
    if (saved && saved.phone && currentPhone && saved.phone !== currentPhone) {
      saved = null;
    }
  }

  // Tìm trong danh sách tài khoản đã đăng ký để lấy họ tên, email, ngày sinh, giới tính
  let accounts = [];
  try {
    accounts = JSON.parse(localStorage.getItem("homecare_accounts")) || [];
  } catch (e) {
    accounts = [];
  }
  const matched = accounts.find(function (acc) {
    return acc.phone === currentPhone && acc.role === "khach-hang";
  });

  const username = (currentUser && currentUser.username) || currentPhone;
  const isPhone = /^\d{10,11}$/.test(username);
  const name = (matched && matched.fullname) ||
    (currentUser && currentUser.name && !currentUser.name.startsWith("0") ? currentUser.name : null) ||
    (saved && saved.name && saved.name !== "Khách hàng HomeCare" ? saved.name : null) ||
    (isPhone ? "Khách hàng " + username.slice(-4) : username);

  const email = (matched && matched.email) || (saved && saved.email) || "";
  const birthday = (matched && matched.birthday) || (saved && saved.birthday) || "";
  const gender = (matched && matched.gender) || (saved && saved.gender) || "";
  const street = (matched && matched.street) || (saved && saved.street) || "";
  const ward = (saved && saved.ward) || "";

  const profile = {
    name: name,
    phone: currentPhone,
    email: email,
    birthday: birthday,
    gender: gender,
    ward: ward,
    street: street
  };

  writeStorage(profileKey, profile);
  writeStorage("homecare_profile", profile);
  return profile;
}

// Lịch hẹn mà bệnh nhân khác đã đặt với bác sĩ (dữ liệu mẫu, tạo 1 lần)
function getDoctorSamples() {
  let list = readStorage("homecare_doctor_appointments", null);

  if (list === null) {
    const address = ", TP. Thủ Đức";
    list = [
      { code: "HC905117", doctorId: 1, serviceId: "kham-tai-nha", date: toDateKey(addDays(1)), time: "14:00",
        patientName: "Trần Thị Mai", phone: "0912345678", address: "21 Lê Văn Việt, P. Tăng Nhơn Phú A" + address,
        note: "Huyết áp cao, hay chóng mặt buổi sáng", total: 330000, payment: "Tiền mặt khi khám xong", status: "cho-xac-nhan" },
      { code: "HC905203", doctorId: 1, serviceId: "kham-trung-tam", date: toDateKey(addDays(2)), time: "14:00",
        patientName: "Lê Văn Hùng", phone: "0938112233", address: PLACE_DETAILS.center,
        note: "Tái khám tiểu đường, mang theo sổ đo đường huyết", total: 200000, payment: "Chuyển khoản ngân hàng", status: "sap-toi" },
      { code: "HC905348", doctorId: 1, serviceId: "kham-tai-nha", date: toDateKey(addDays(4)), time: "14:00",
        patientName: "Phạm Thị Hoa", phone: "0987654321", address: "102 Võ Văn Ngân, P. Linh Chiểu" + address,
        note: "", total: 330000, payment: "Chuyển khoản ngân hàng", status: "cho-xac-nhan" },
      { code: "HC904872", doctorId: 1, serviceId: "kham-tai-nha", date: toDateKey(addDays(-3)), time: "09:00",
        patientName: "Nguyễn Văn Bình", phone: "0909876543", address: "27 Hoàng Diệu 2, P. Linh Trung" + address,
        note: "Đau ngực nhẹ khi gắng sức", total: 330000, payment: "Tiền mặt khi khám xong", status: "hoan-thanh" },
      { code: "HC904615", doctorId: 1, serviceId: "tu-van-online", date: toDateKey(addDays(-6)), time: "15:00",
        patientName: "Võ Thị Lan", phone: "0976543210", address: PLACE_DETAILS.online,
        note: "", total: 150000, payment: "Ví MoMo", status: "hoan-thanh" }
    ];
    writeStorage("homecare_doctor_appointments", list);
  }

  return list;
}

function cleanDocName(text) {
  return String(text || "").replace(/^(BS\.|ThS\.|ĐD\.)\s*/i, "").trim().toLowerCase();
}

// Toàn bộ lịch của bác sĩ = lịch khách hàng vừa đặt với bác sĩ này
// + lịch bệnh nhân đặt thật (tải từ database ở mục 16).
// Chỉ bác sĩ mẫu số 1 (ThS. Trần Ngọc T) mới có dữ liệu mẫu tạo sẵn
function getDoctorAppointments() {
  const loggedDoctor = getLoggedInDoctor();
  const currentDocId = loggedDoctor ? loggedDoctor.id : DEMO_DOCTOR_ID;
  const verified = isVerifiedUser(currentUser);
  const serverCodes = serverDoctorAppointments.map(function (item) { return item.code; });
  // Lịch do các khách hàng trên trình duyệt này đặt (kể cả lịch mẫu của tài khoản dùng thử).
  // Lịch có trên database (source: "server") thì lấy bản từ máy chủ ở dưới, không lấy bản chép ở đây
  const fromCustomers = getAllLocalAppointments().filter(function (item) {
    if (item.source === "server") {
      return false;
    }
    return Number(item.doctorId) === Number(currentDocId) && serverCodes.includes(item.code) === false;
  });

  // Chỉ bác sĩ mẫu số 1 (ThS. Trần Ngọc T) mới có dữ liệu mẫu ban đầu
  const samples = Number(currentDocId) === 1 ? getDoctorSamples() : [];

  // Lọc lịch server đúng với bác sĩ này
  // # ponytail: lọc theo doctorName cho id >= 100 để chống trùng doctor_id cục bộ; nâng cấp lên bảng doctors riêng trên Supabase khi đồng bộ đa thiết bị
  const targetName = loggedDoctor ? cleanDocName(loggedDoctor.name) : "";
  const serverMatched = serverDoctorAppointments.filter(function (item) {
    if (Number(item.doctorId) !== Number(currentDocId)) {
      return false;
    }
    if (Number(currentDocId) >= 100 && item.doctorName && targetName) {
      return cleanDocName(item.doctorName) === targetName;
    }
    return true;
  });

  return samples.concat(fromCustomers, serverMatched);
}


/* ---------- 5. CỘT TRÁI: THÔNG TIN + MENU ---------- */

// Lưu tên hiển thị vào tài khoản -> nút "Tài khoản" trên header cũng đổi theo
function updateDisplayName(name) {
  currentUser.name = name;
  writeStorage("homecare_user", currentUser);

  const headerName = document.getElementById("account-name");
  if (headerName !== null) {
    headerName.textContent = name;
  }
}

function renderSidebar() {
  let name = "";
  let letter = "";
  let contact = "";

  if (isDoctor) {
    // Theo Figma: dưới tên bác sĩ là số điện thoại tài khoản (giống phía khách hàng)
    const doc = getLoggedInDoctor() || findDoctor(DEMO_DOCTOR_ID);
    name = doc.name;
    letter = doc.letter || getInitial(doc.name);
    contact = currentUser.phone || currentUser.username || doc.specialty || "";
  } else {
    const profile = getProfile();
    name = profile.name;
    letter = getInitial(profile.name);
    contact = profile.phone || profile.email || currentUser.username;
  }

  // Ảnh đại diện: cột trái + ô xem trước trong khung Cài đặt tài khoản
  paintAvatar(document.getElementById("user-avatar"), letter);
  paintAvatar(document.getElementById("settings-avatar"), letter);
  document.getElementById("user-name").textContent = name;
  document.getElementById("user-role").textContent = isDoctor ? "BÁC SĨ" : "KHÁCH HÀNG";
  document.getElementById("user-contact").textContent = contact;

  if (currentUser.name !== name) {
    updateDisplayName(name);
  }
}

function renderMenu() {
  let html = "";
  for (const item of ACCOUNT_MENUS[viewerRole]) {
    html += `
      <button type="button" class="menu-button" data-panel="${item.panel}">
        <i class="${item.icon}"></i> ${item.text}
      </button>`;
  }

  if (isDoctor) {
    const currentDocId = getCurrentDoctorId();
    html += `
      <a href="chi-tiet-bac-si.html?id=${currentDocId}" class="menu-button">
        <i class="fa-regular fa-eye"></i> Hồ sơ của tôi
      </a>`;
  }

  accountMenu.innerHTML = html;
}

// Khung "Cài đặt tài khoản" dùng chung cho cả 2 vai trò, mở bằng nút bánh răng ở thanh trên cùng
const SETTINGS_PANEL = "cai-dat";
let currentPanelId = null;

// Các khung mà vai trò đang đăng nhập được mở
function isValidPanel(panelId) {
  if (panelId === SETTINGS_PANEL) {
    return true;
  }
  return ACCOUNT_MENUS[viewerRole].some(function (item) { return item.panel === panelId; });
}

// Mở 1 khung nội dung, ẩn các khung còn lại
function openPanel(panelId) {
  // Chuyển sang khung khác thì cất thông báo cũ (thông báo thuộc về khung trước đó)
  if (currentPanelId !== null && currentPanelId !== panelId) {
    hideNotice();
  }
  currentPanelId = panelId;

  for (const panel of accountPanels) {
    panel.classList.toggle("active", panel.id === panelId);
  }

  const isSettings = panelId === SETTINGS_PANEL;
  // Theo Figma: trang cài đặt không có hàng ô thống kê
  document.getElementById("stat-row").hidden = isSettings;
  if (isSettings) {
    document.getElementById("crumb-panel").textContent = "Cài đặt tài khoản";
  }

  for (const button of accountMenu.querySelectorAll("[data-panel]")) {
    const isActive = button.dataset.panel === panelId;
    button.classList.toggle("active", isActive);
    if (isActive) {
      document.getElementById("crumb-panel").textContent = button.textContent.trim();
    }
  }

  // Tô sáng mục tương ứng trên header (menu của bác sĩ do layout.js tạo, có data-panel)
  // và nút bánh răng khi đang ở trang cài đặt
  for (const link of document.querySelectorAll(".main-header .nav-link[data-panel]")) {
    link.classList.toggle("active", link.dataset.panel === panelId);
  }
  const settingsLink = document.getElementById("settings-link");
  if (settingsLink !== null) {
    settingsLink.classList.toggle("active", isSettings);
  }

  // Ghi #ten-khung lên thanh địa chỉ (không tải lại trang) để tải lại vẫn mở đúng khung
  history.replaceState(null, "", "#" + panelId);
}

// 1 sự kiện cho cả menu: xem phần tử được bấm nằm trong nút nào (event delegation)
accountMenu.addEventListener("click", function (event) {
  const button = event.target.closest("[data-panel]");
  if (button !== null) {
    openPanel(button.dataset.panel);
  }
});


/* ---------- 6. Ô THỐNG KÊ ---------- */
function statCard(icon, value, label) {
  const valueClass = String(value).length >= 11 ? ' class="stat-value-long"' : "";
  return `
    <div class="stat-card">
      <span class="stat-icon"><i class="${icon}"></i></span>
      <div><strong${valueClass}>${value}</strong><small>${label}</small></div>
    </div>`;
}

// Đếm số lịch hẹn thỏa điều kiện / cộng tổng tiền
function countBy(list, check) {
  return list.filter(check).length;
}

function sumCompleted(list) {
  let total = 0;
  for (const item of list) {
    if (item.status === "hoan-thanh") {
      total += item.total;
    }
  }
  return total;
}

function renderStats() {
  let html = "";

  if (isDoctor) {
    const list = getDoctorAppointments();
    const doctor = getLoggedInDoctor() || findDoctor(DEMO_DOCTOR_ID);
    const completedCount = countBy(list, function (a) { return a.status === "hoan-thanh"; });
    const totalVisits = (doctor.visits || 0) + (Number(doctor.id) === 1 ? Math.max(0, completedCount - 2) : completedCount);
    html =
      statCard("fa-regular fa-hourglass-half", countBy(list, function (a) { return a.status === "cho-xac-nhan"; }), "Chờ xác nhận") +
      statCard("fa-regular fa-calendar-check", countBy(list, function (a) { return a.status === "sap-toi"; }), "Lịch sắp tới") +
      statCard("fa-solid fa-user-check", totalVisits, "Lượt khám") +
      statCard("fa-solid fa-sack-dollar", formatMoney(sumCompleted(list)), "Thu nhập đã hoàn thành");
  } else {
    const list = getAppointments();
    html =
      statCard("fa-regular fa-calendar", countBy(list, function (a) { return isUpcoming(a.status); }), "Lịch sắp tới") +
      statCard("fa-regular fa-circle-check", countBy(list, function (a) { return a.status === "hoan-thanh"; }), "Đã hoàn thành") +
      statCard("fa-solid fa-wallet", formatMoney(sumCompleted(list)), "Tổng chi tiêu");
  }

  document.getElementById("stat-row").innerHTML = html;
}


/* ---------- 7. THẺ LỊCH HẸN ---------- */
// Người được khám là "Bố / mẹ" của người đặt -> người đặt là "con" của người bệnh...
// (dùng cho dòng "Đặt hộ bởi tài khoản ... (con)" ở phía bác sĩ)
const BOOKER_RELATIONS = {
  "Bố / mẹ": "con",
  "Con": "bố / mẹ",
  "Vợ / chồng": "vợ / chồng",
  "Người thân khác": "người thân"
};

function createAppointmentCard(item) {
  const doctor = findDoctor(item.doctorId);
  const service = doctor !== null ? findService(doctor, item.serviceId) : null;
  const serviceName = service !== null ? service.name : "Dịch vụ chăm sóc tại nhà";

  let title = "";
  let letter = "";
  let extraLines = "";
  let actions = "";

  if (viewerRole === "khach-hang") {
    // Khách hàng xem: tiêu đề là tên bác sĩ
    title = doctor !== null ? doctor.name : "Bác sĩ HomeCare";
    letter = doctor !== null ? doctor.letter : "H";
    extraLines = `<li><i class="fa-regular fa-user"></i> Người được khám: ${escapeHTML(item.patientName)}</li>`;

    if (isUpcoming(item.status)) {
      actions += `<button type="button" class="btn btn-danger btn-small" data-action="huy" data-code="${item.code}">Hủy lịch</button>`;
    } else {
      actions += `<a href="dat-lich.html?id=${item.doctorId}" class="btn btn-primary btn-small">Đặt lại</a>`;
    }
    actions += `<a href="chi-tiet-bac-si.html?id=${item.doctorId}" class="btn btn-outline btn-small">Xem bác sĩ</a>`;
  } else {
    // Bác sĩ xem: tiêu đề là tên bệnh nhân (bỏ phần "(mẹ)", "(con)" ghi kèm phía khách hàng)
    const patientOnly = item.patientOnly || String(item.patientName).replace(/\s*\([^)]*\)\s*$/, "");
    title = escapeHTML(patientOnly);
    letter = escapeHTML(getInitial(patientOnly));
    // Số điện thoại tách nhóm cho dễ đọc: "0376 906 209" (theo Figma)
    extraLines = `<li><i class="fa-solid fa-phone"></i> ${escapeHTML(formatPhone(item.phone))}</li>`;
    // Đặt lịch cho người thân: ghi rõ tài khoản nào đặt hộ và quan hệ với người bệnh
    const bookerRelation = BOOKER_RELATIONS[item.relation];
    if (bookerRelation !== undefined) {
      const booker = item.accountName || ("số " + formatPhone(item.accountPhone || item.phone));
      extraLines += `<li><i class="fa-regular fa-note-sticky"></i> Đặt hộ bởi tài khoản ${escapeHTML(booker)} (${bookerRelation})</li>`;
    }
    if (item.note) {
      extraLines += `<li><i class="fa-regular fa-note-sticky"></i> ${escapeHTML(item.note)}</li>`;
    }

    if (item.status === "cho-xac-nhan") {
      actions += `<button type="button" class="btn btn-danger btn-small" data-action="tu-choi" data-code="${item.code}">Từ chối</button>`;
      actions += `<button type="button" class="btn btn-primary btn-small" data-action="xac-nhan" data-code="${item.code}">Xác nhận</button>`;
    } else if (item.status === "sap-toi") {
      // Link gọi điện chỉ gồm chữ số
      actions += `<a href="tel:${escapeHTML(String(item.phone).replace(/\D/g, ""))}" class="btn btn-outline btn-small">Gọi bệnh nhân</a>`;
      actions += `<button type="button" class="btn btn-primary btn-small" data-action="hoan-thanh" data-code="${item.code}">Đã khám xong</button>`;
    }
  }

  // Lịch đã xong / đã hủy của bác sĩ không còn nút nào -> bỏ luôn hàng nút
  let actionsHTML = "";
  if (actions !== "") {
    actionsHTML = `<div class="appointment-actions">${actions}</div>`;
  }

  return `
    <article class="appointment-card">
      <div class="appointment-top">
        <span>Mã lịch hẹn: <strong>${item.code}</strong></span>
        <span class="status status-${item.status}">${STATUS_NAMES[item.status]}</span>
      </div>
      <div class="appointment-body">
        <div class="avatar">${letter}</div>
        <div class="appointment-info">
          <h3>${title}</h3>
          <p class="appointment-service">${serviceName}</p>
          <ul class="appointment-meta">
            <li><i class="fa-regular fa-clock"></i> ${item.time} · ${formatDate(item.date)}</li>
            <li><i class="fa-solid fa-location-dot"></i> ${escapeHTML(item.address)}</li>
            ${extraLines}
          </ul>
        </div>
        <div class="appointment-price">
          <strong>${formatMoney(item.total)}</strong>
          <small>${item.payment}</small>
        </div>
      </div>
      ${actionsHTML}
    </article>`;
}

// Vẽ danh sách theo tab lọc + cập nhật số đếm trên từng tab
function renderList(container, filtersId, list, filter) {
  const sorted = sortAppointments(list);

  // Thêm số đếm vào chữ trên mỗi tab: "Sắp tới (2)"
  for (const tab of document.querySelectorAll("#" + filtersId + " .filter-tab")) {
    if (tab.dataset.label === undefined) {
      tab.dataset.label = tab.textContent;       // nhớ chữ gốc ở lần đầu
    }
    const count = countBy(sorted, function (item) { return matchFilter(item.status, tab.dataset.filter); });
    tab.innerHTML = tab.dataset.label + `<span>(${count})</span>`;
  }

  let html = "";
  for (const item of sorted) {
    if (matchFilter(item.status, filter)) {
      html += createAppointmentCard(item);
    }
  }

  if (html === "" && sorted.length === 0 && viewerRole === "khach-hang") {
    // Tài khoản chưa đặt lịch nào (theo Figma "Profile – Chưa có lịch hẹn"): mời đặt lịch đầu tiên
    html = `
      <div class="empty-box empty-first">
        <i class="fa-regular fa-calendar-check"></i>
        <h3>Bạn chưa có lịch hẹn nào</h3>
        <p>Đặt bác sĩ hoặc điều dưỡng đến tận nhà chỉ trong vài bước.</p>
        <a href="dat-kham.html" class="btn btn-primary">Đặt lịch khám</a>
      </div>`;
  } else if (html === "") {
    html = `
      <div class="empty-box">
        <i class="fa-regular fa-calendar"></i>
        <h3>Không có lịch hẹn nào</h3>
        <p>Chưa có lịch hẹn ở mục này.</p>
      </div>`;
  }

  container.innerHTML = html;
}


/* ---------- 8. KHÁCH HÀNG: LỊCH HẸN ---------- */
let customerFilter = "tat-ca";

function renderCustomerList() {
  renderList(customerList, "customer-filters", getAppointments(), customerFilter);
}

customerList.addEventListener("click", function (event) {
  const button = event.target.closest('[data-action="huy"]');
  if (button === null) {
    return;
  }

  // Popup "Hủy lịch hẹn" (theo Figma), mức hoàn tiền khớp bảng chính sách ở trang Hướng dẫn
  const code = button.dataset.code;
  showPopup({
    type: "danger",
    title: "Hủy lịch hẹn",
    message: "Bạn chắc chắn muốn hủy lịch hẹn " + code + "? Hủy trước 24 giờ: hoàn 100%. " +
      "Từ 6 đến dưới 24 giờ: hoàn 50%. Dưới 6 giờ: không hoàn.",
    cancelText: "Giữ lịch",
    confirmText: "Xác nhận hủy",
    danger: true
  }).then(function (isConfirmed) {
    if (isConfirmed) {
      hideNotice();
      changeStatus(code, "da-huy").then(function () {
        renderCustomerList();
        renderStats();
      });
    }
  });
});


/* ---------- 9. BÁC SĨ: LỊCH HẸN BỆNH NHÂN ---------- */
let doctorFilter = "cho-xac-nhan";

function renderDoctorList() {
  renderList(doctorList, "doctor-filters", getDoctorAppointments(), doctorFilter);
}

doctorList.addEventListener("click", async function (event) {
  const button = event.target.closest("[data-action]");
  if (button === null) {
    return;
  }

  const code = button.dataset.code;
  const action = button.dataset.action;
  const appointment = getDoctorAppointments().find(function (item) { return item.code === code; });
  if (appointment === undefined) {
    return;
  }

  // Đổi trạng thái (chờ máy chủ trả lời nếu là lịch trên database) rồi vẽ lại danh sách + ô thống kê.
  // Trả về false nếu không đổi được -> không hiện thông báo "thành công"
  async function applyStatus(newStatus) {
    hideNotice();
    button.disabled = true;                 // chống bấm 2 lần khi mạng chậm
    const isDone = await changeStatus(code, newStatus);
    renderDoctorList();
    renderStats();
    return isDone;
  }

  if (action === "xac-nhan") {
    // Theo Figma: popup "Xác nhận thành công" -> OK -> khung thông báo ở đầu danh sách
    if (await applyStatus("sap-toi")) {
      await showPopup({
        type: "success",
        title: "Xác nhận thành công",
        message: "Bệnh nhân sẽ được thông báo qua SMS.",
        confirmText: "OK"
      });
      showNotice("Đã xác nhận lịch hẹn " + code,
        "Lịch đã chuyển sang tab \"Sắp tới\". Bệnh nhân nhận SMS xác nhận.");
    }
  } else if (action === "hoan-thanh") {
    if (await applyStatus("hoan-thanh")) {
      showNotice("Đã cập nhật: " + code + " hoàn thành",
        "Đã cộng " + formatMoney(appointment.total) + " vào thu nhập. Bệnh nhân có thể đánh giá bác sĩ.");
    }
  } else if (action === "tu-choi") {
    // Hỏi lại trước khi từ chối (không hoàn tác được), nêu rõ lịch nào và giờ nào
    const isConfirmed = await showPopup({
      type: "danger",
      title: "Từ chối lịch hẹn",
      message: "Từ chối lịch hẹn " + code + " (" + appointment.time + " · " + formatShortDate(appointment.date) +
        ")? Bệnh nhân sẽ được hoàn tiền 100%.",
      cancelText: "Quay lại",
      confirmText: "Từ chối",
      danger: true
    });
    if (isConfirmed && await applyStatus("da-huy")) {
      await showPopup({
        type: "success",
        title: "Từ chối thành công",
        message: "Bệnh nhân sẽ được thông báo qua SMS.",
        confirmText: "OK"
      });
      showNotice("Đã từ chối lịch hẹn " + code, "Bệnh nhân sẽ được hoàn tiền 100% trong 24 giờ.");
    }
  }
});


/* ---------- 10. CÁC TAB LỌC ---------- */
function setupFilters(filtersId, onChange) {
  const container = document.getElementById(filtersId);

  container.addEventListener("click", function (event) {
    const clicked = event.target.closest(".filter-tab");
    if (clicked === null) {
      return;
    }
    for (const tab of container.querySelectorAll(".filter-tab")) {
      tab.classList.toggle("active", tab === clicked);
    }
    onChange(clicked.dataset.filter);
  });
}

setupFilters("customer-filters", function (filter) {
  customerFilter = filter;
  renderCustomerList();
});

setupFilters("doctor-filters", function (filter) {
  doctorFilter = filter;
  renderDoctorList();
});


/* ---------- 11. KHÁCH HÀNG: THÔNG TIN CÁ NHÂN ---------- */
const profileForm = document.getElementById("profile-form");
const PROFILE_FIELDS = ["name", "phone", "email", "birthday", "gender", "ward", "street"];

function fillProfileForm() {
  const profile = getProfile();
  for (const field of PROFILE_FIELDS) {
    // VD: field = "name" -> ô có id "profile-name"
    document.getElementById("profile-" + field).value = profile[field] || "";
  }
}

profileForm.addEventListener("submit", function (event) {
  event.preventDefault();
  clearFieldErrors(profileForm);

  // Đọc tất cả các ô vào 1 object
  const profile = {};
  for (const field of PROFILE_FIELDS) {
    profile[field] = document.getElementById("profile-" + field).value.trim();
  }

  let isValid = true;
  if (profile.name.length < 2) {
    showFieldError("profile-name", "Vui lòng nhập họ tên");
    isValid = false;
  }
  if (/^0\d{9}$/.test(profile.phone) === false) {
    showFieldError("profile-phone", "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0");
    isValid = false;
  }
  if (profile.email !== "" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email) === false) {
    showFieldError("profile-email", "Email không đúng định dạng");
    isValid = false;
  }
  if (profile.birthday !== "" && new Date(profile.birthday) > new Date()) {
    showFieldError("profile-birthday", "Ngày sinh không được ở tương lai");
    isValid = false;
  }

  if (isValid === false) {
    return;
  }

  const currentPhone = (currentUser && (currentUser.phone || currentUser.username)) || "";
  const profileKey = currentPhone ? "homecare_profile_" + currentPhone : "homecare_profile";
  profile.phone = currentPhone;
  writeStorage(profileKey, profile);
  writeStorage("homecare_profile", profile);
  updateDisplayName(profile.name);
  renderSidebar();
  showNotice("Đã lưu thông tin cá nhân", "Thông tin sẽ được điền sẵn ở lần đặt lịch tiếp theo.");
});


/* ---------- 12. BÁC SĨ: HỒ SƠ HÀNH NGHỀ ---------- */
const practiceForm = document.getElementById("practice-form");

function fillPracticeForm() {
  const currentDocId = getCurrentDoctorId();
  const currentPhone = (currentUser && (currentUser.phone || currentUser.username)) || "";
  const doctor = getLoggedInDoctor() || findDoctor(DEMO_DOCTOR_ID);
  let doctorProf = currentPhone ? readStorage("homecare_doctor_profile_" + currentPhone, null) : null;
  if (!doctorProf) {
    const fallbackProf = readStorage("homecare_doctor_profile", null);
    if (fallbackProf && (!fallbackProf.phone || !currentPhone || fallbackProf.phone === currentPhone)) {
      doctorProf = fallbackProf;
    }
  }

  document.getElementById("practice-specialty").value = (doctorProf && doctorProf.specialty) || doctor.specialty || "";
  document.getElementById("practice-workplace").value = (doctorProf && doctorProf.workplace) || doctor.workplace || "";
  document.getElementById("practice-experience").value = (doctorProf && doctorProf.experience) || doctor.experience || 5;
  document.getElementById("practice-price").value = (doctorProf && doctorProf.price) || doctor.price || 300000;
  document.getElementById("practice-treats").value = (doctorProf && doctorProf.treats) || doctor.treats || "";
  document.getElementById("practice-bio").value = (doctorProf && doctorProf.bio) || doctor.bio || "";
  document.getElementById("public-profile-link").href = "chi-tiet-bac-si.html?id=" + currentDocId;
}

// Lưu phần bác sĩ đã sửa. du-lieu.js sẽ đọc lại ở trình duyệt và đồng bộ lên Supabase
function saveDoctorEdits(changes, options) {
  const currentDocId = getCurrentDoctorId();
  const currentPhone = (currentUser && (currentUser.phone || currentUser.username)) || "";
  const docKey = currentPhone ? "homecare_doctor_profile_" + currentPhone : "homecare_doctor_profile";
  const doctor = getLoggedInDoctor() || findDoctor(DEMO_DOCTOR_ID);

  let edits = readStorage(docKey, null);
  if (!edits) {
    const fallbackProf = readStorage("homecare_doctor_profile", null);
    edits = (fallbackProf && (!fallbackProf.phone || !currentPhone || fallbackProf.phone === currentPhone))
      ? fallbackProf
      : { id: currentDocId };
  }
  Object.assign(edits, changes);                         // chép các thuộc tính mới đè lên
  edits.id = currentDocId;
  if (currentPhone) {
    edits.phone = currentPhone;
  }
  writeStorage(docKey, edits);
  writeStorage("homecare_doctor_profile", edits);
  if (doctor) {
    Object.assign(doctor, changes);                      // cập nhật luôn dữ liệu đang dùng
  }

  if ((!options || options.sync !== false) && isVerifiedUser(currentUser)) {
    callApi("/api/auth", { method: "PATCH", body: { profile: changes } }).catch(function (error) {
      console.warn("Đồng bộ hồ sơ lên Supabase:", error.message);
    });
  }
}

practiceForm.addEventListener("submit", function (event) {
  event.preventDefault();
  clearFieldErrors(practiceForm);

  const specialty = document.getElementById("practice-specialty").value.trim();
  const workplace = document.getElementById("practice-workplace").value.trim();
  const experience = Number(document.getElementById("practice-experience").value);
  const price = Number(document.getElementById("practice-price").value);

  let isValid = true;
  if (specialty === "") {
    showFieldError("practice-specialty", "Vui lòng nhập chuyên khoa");
    isValid = false;
  }
  if (workplace === "") {
    showFieldError("practice-workplace", "Vui lòng nhập nơi công tác");
    isValid = false;
  }
  // Number.isInteger: kiểm tra có phải số nguyên không (5 -> true, 5.5 -> false)
  if (Number.isInteger(experience) === false || experience < 0 || experience > 60) {
    showFieldError("practice-experience", "Số năm kinh nghiệm từ 0 đến 60");
    isValid = false;
  }
  if (price < 100000) {
    showFieldError("practice-price", "Giá khám tối thiểu 100.000đ");
    isValid = false;
  }

  if (isValid === false) {
    return;
  }

  const currentDoc = getLoggedInDoctor() || findDoctor(DEMO_DOCTOR_ID);
  saveDoctorEdits({
    specialty: specialty,
    workplace: workplace,
    experience: experience,
    price: price,
    // Để trống ô chuyên trị thì giữ nội dung cũ
    treats: document.getElementById("practice-treats").value.trim() || currentDoc.treats || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
    bio: document.getElementById("practice-bio").value.trim()
  });

  renderSidebar();
  showNotice("Đã cập nhật hồ sơ hành nghề", "Bệnh nhân sẽ thấy thông tin mới trên trang hồ sơ của bạn.");
});


/* ---------- 13. BÁC SĨ: LỊCH LÀM VIỆC ---------- */
const scheduleForm = document.getElementById("schedule-form");
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];    // hiện từ Thứ 2 -> Chủ nhật

function fillScheduleForm() {
  const doctor = getLoggedInDoctor() || findDoctor(DEMO_DOCTOR_ID);
  const workDays = (doctor && doctor.workDays) ? doctor.workDays : [1, 2, 3, 4, 5, 6];
  let html = "";

  for (const day of WEEK_ORDER) {
    const checked = workDays.includes(day) ? "checked" : "";
    html += `
      <label class="weekday">
        ${WEEKDAY_NAMES[day]}
        <input type="checkbox" value="${day}" ${checked}>
      </label>`;
  }

  document.getElementById("weekday-grid").innerHTML = html;
  document.getElementById("schedule-start").value = (doctor && doctor.startTime) || "08:00";
  document.getElementById("schedule-end").value = (doctor && doctor.endTime) || "17:00";
}

scheduleForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const scheduleError = document.getElementById("schedule-error");
  scheduleError.textContent = "";

  // Lấy các ngày được tích, đổi value (chuỗi) sang số
  const workDays = [];
  for (const checkbox of scheduleForm.querySelectorAll('.weekday input:checked')) {
    workDays.push(Number(checkbox.value));
  }

  const startTime = document.getElementById("schedule-start").value;
  const endTime = document.getElementById("schedule-end").value;

  if (workDays.length === 0) {
    scheduleError.textContent = "Vui lòng chọn ít nhất 1 ngày làm việc";
    return;
  }
  if (startTime === "" || endTime === "" || toMinutes(endTime) - toMinutes(startTime) < 60) {
    scheduleError.textContent = "Ca làm việc phải dài ít nhất 1 tiếng";
    return;
  }

  saveDoctorEdits({ workDays: workDays, startTime: startTime, endTime: endTime });
  showNotice("Đã lưu lịch làm việc",
    "Bệnh nhân chỉ đặt được lịch vào " + formatWorkDays(workDays) + " (" + startTime + " – " + endTime + ").");
});


/* ---------- 14. ĐĂNG XUẤT ---------- */
// Theo Figma: popup "Đăng xuất" (Ở lại / Đăng xuất), đăng xuất xong về trang chủ
document.getElementById("logout-button").addEventListener("click", async function () {
  const isConfirmed = await showPopup({
    type: "warning",
    title: "Đăng xuất",
    message: "Bạn muốn đăng xuất khỏi HomeCare?",
    cancelText: "Ở lại",
    confirmText: "Đăng xuất"
  });
  if (isConfirmed === false) {
    return;
  }

  removeStorage("homecare_user");
  // Xóa cookie đăng nhập trên máy chủ (lỗi mạng cũng vẫn đăng xuất ở trình duyệt)
  try {
    await callApi("/api/auth?action=logout", { method: "POST" });
  } catch (error) {
    // bỏ qua
  }
  window.location.href = "index.html";
});


/* ---------- 16. LỊCH HẸN TRÊN DATABASE ----------
   AI prompt: "Tạo database lưu thông tin đặt lịch khám" – mục này được viết
   với sự hỗ trợ của AI.
   Chỉ áp dụng cho tài khoản đăng nhập bằng số điện thoại + OTP (verified: true). */
let serverDoctorAppointments = [];       // lịch bệnh nhân đặt với bác sĩ (phía bác sĩ)

// Mã lịch hẹn này có phải lịch lưu trên database không
function isServerAppointment(code) {
  const all = getAppointments().concat(serverDoctorAppointments);
  return all.some(function (item) { return item.code === code && item.source === "server"; });
}

async function loadServerAppointments() {
  if (isVerifiedUser(currentUser) === false) {
    return;
  }

  // Đồng bộ doctorId & hồ sơ bác sĩ từ Supabase trước khi lấy danh sách lịch hẹn
  if (isDoctor) {
    try {
      // Bác sĩ đăng nhập xong vào thẳng trang này (không ghé trang chủ như trước), nên phải tự tải
      // danh sách bác sĩ từ máy chủ để mã bác sĩ ở trình duyệt khớp với mã trên database
      await loadServerDoctors();

      const authData = await callApi("/api/auth");
      if (authData.user) {
        if (authData.user.doctorId && currentUser.doctorId !== authData.user.doctorId) {
          currentUser.doctorId = authData.user.doctorId;
          writeStorage("homecare_user", currentUser);
        }
        // Bản ghi bác sĩ tạo tạm ở trình duyệt (mã 100, 101...) của chính tài khoản này
        // -> đổi sang mã thật trên máy chủ, nếu không sẽ tải nhầm lịch hẹn của mã tạm (luôn rỗng)
        if (authData.user.doctorId) {
          const myPhone = currentUser.phone || currentUser.username;
          const localCopy = doctorData.find(function (d) { return d.phone && d.phone === myPhone; });
          const serverCopy = findDoctor(authData.user.doctorId);
          if (localCopy !== undefined && serverCopy === null) {
            localCopy.id = Number(authData.user.doctorId);
          }
          renderSidebar();
          renderMenu();
          fillPracticeForm();
          if (currentPanelId !== null) {
            openPanel(currentPanelId);     // renderMenu vẽ lại nút -> tô sáng lại mục đang mở
          }
        }
        const serverProfile = authData.user.profile;
        if (serverProfile && Object.keys(serverProfile).length > 0) {
          saveDoctorEdits(serverProfile, { sync: false });
          renderSidebar();
          fillPracticeForm();
          fillScheduleForm();
        }
      }
    } catch (error) {
      // bỏ qua nếu chưa đồng bộ được
    }
  }

  let bookings;
  try {
    const url = isDoctor ? "/api/bookings?doctorId=" + getCurrentDoctorId() : "/api/bookings";
    const data = await callApi(url);
    bookings = data.bookings;
  } catch (error) {
    if (error.status === 401) {
      // Phiên trên máy chủ hết hạn -> coi như chưa xác thực, nhắc đăng nhập lại
      currentUser.verified = false;
      writeStorage("homecare_user", currentUser);
    }
    return;
  }

  const fromServer = bookings.map(bookingToAppointment);

  if (isDoctor) {
    serverDoctorAppointments = fromServer;
    renderDoctorList();
  } else {
    // Khách hàng: thay các lịch cùng mã trong localStorage bằng bản mới nhất từ database
    const serverCodes = fromServer.map(function (item) { return item.code; });
    const localOnly = getAppointments().filter(function (item) {
      return serverCodes.includes(item.code) === false && item.source !== "server";
    });
    saveAppointments(fromServer.concat(localOnly));
    renderCustomerList();
  }
  renderStats();
}

// Trả về true nếu máy chủ đã cập nhật, false nếu bị từ chối (đã hiện popup báo lỗi)
async function changeServerStatus(code, newStatus) {
  let isDone = true;
  try {
    await callApi("/api/bookings", { method: "PATCH", body: { code: code, status: newStatus } });
  } catch (error) {
    // VD: lịch đã bị người khác đổi trạng thái, hết phiên đăng nhập, mất mạng
    isDone = false;
    await showPopup({ type: "warning", title: "Chưa cập nhật được lịch hẹn", message: error.message, confirmText: "Đóng" });
  }
  // Tải lại từ database để hiện đúng trạng thái mới nhất
  await loadServerAppointments();
  return isDone;
}


/* ---------- 17. CÀI ĐẶT TÀI KHOẢN (theo Figma "Cài đặt tài khoản") ----------
   Lưu trong localStorage theo số điện thoại. Riêng đổi mật khẩu gọi lên máy chủ
   (api/auth.js?action=change-password). Thông báo, xác thực 2 bước, đăng xuất thiết bị khác
   và xóa tài khoản là MÔ PHỎNG: chỉ ghi nhận lựa chọn, chưa có hệ thống phía sau. */
const NOTIFY_OPTIONS = {
  "khach-hang": [
    { key: "sms-nhac-lich", text: "SMS nhắc lịch hẹn", on: true },
    { key: "email-xac-nhan", text: "Email xác nhận đặt lịch", on: true },
    { key: "khuyen-mai", text: "Tin khuyến mãi", on: false }
  ],
  "bac-si": [
    { key: "sms-lich-moi", text: "SMS khi có lịch hẹn mới", on: true },
    { key: "nhac-truoc-1h", text: "Nhắc trước giờ khám 1 tiếng", on: true },
    { key: "email-thu-nhap", text: "Email báo cáo thu nhập hằng tuần", on: false }
  ]
};

function getSettingsKey() {
  return "homecare_settings_" + ((currentUser && (currentUser.phone || currentUser.username)) || "khach");
}

function getSettings() {
  const saved = readStorage(getSettingsKey(), null) || {};
  return {
    notify: saved.notify || {},
    twoStep: saved.twoStep !== false,             // mặc định bật
    deleteRequestedAt: saved.deleteRequestedAt || null
  };
}

function saveSettings(settings) {
  writeStorage(getSettingsKey(), settings);
}

// Dòng báo "Đã lưu..." ngay dưới ô vừa bấm
function setSettingsStatus(elementId, text) {
  document.getElementById(elementId).textContent = text;
}

// Đoán tên trình duyệt + hệ điều hành từ navigator.userAgent, VD "Chrome trên Windows"
function describeDevice() {
  const agent = navigator.userAgent;
  let browser = "Trình duyệt";
  if (/Edg\//.test(agent)) {
    browser = "Edge";
  } else if (/OPR\//.test(agent)) {
    browser = "Opera";
  } else if (/Chrome\//.test(agent)) {
    browser = "Chrome";
  } else if (/Firefox\//.test(agent)) {
    browser = "Firefox";
  } else if (/Safari\//.test(agent)) {
    browser = "Safari";
  }
  let system = "thiết bị này";
  if (/iPhone|iPad/.test(agent)) {
    system = "iPhone";
  } else if (/Android/.test(agent)) {
    system = "Android";
  } else if (/Windows/.test(agent)) {
    system = "Windows";
  } else if (/Mac OS X/.test(agent)) {
    system = "macOS";
  } else if (/Linux/.test(agent)) {
    system = "Linux";
  }
  return browser + " trên " + system;
}

// 1721990000000 -> "17/12/2026, 19:40"
function formatDateTime(timestamp) {
  const date = new Date(timestamp);
  const two = function (number) { return String(number).padStart(2, "0"); };
  return two(date.getDate()) + "/" + two(date.getMonth() + 1) + "/" + date.getFullYear() +
    ", " + two(date.getHours()) + ":" + two(date.getMinutes());
}

/* --- 17.1 Ảnh đại diện ---
   Ảnh được thu nhỏ về 256x256 (cắt vuông ở giữa) trước khi lưu để không làm đầy localStorage. */
function resizeAvatar(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onerror = function () { reject(new Error("Không đọc được file ảnh")); };
    reader.onload = function () {
      const image = new Image();
      image.onerror = function () { reject(new Error("File không phải ảnh hợp lệ")); };
      image.onload = function () {
        const size = 256;
        const side = Math.min(image.width, image.height);
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        canvas.getContext("2d").drawImage(image,
          (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function setupAvatarSettings() {
  const avatarInput = document.getElementById("avatar-input");
  const avatarError = document.getElementById("avatar-error");
  const removeButton = document.getElementById("avatar-remove-button");

  function refreshAvatar() {
    renderSidebar();                                   // vẽ lại cả 2 vòng tròn avatar
    removeButton.disabled = getAvatarImage() === null; // chưa có ảnh thì không có gì để xóa
  }
  refreshAvatar();

  document.getElementById("avatar-upload-button").addEventListener("click", function () {
    avatarInput.click();
  });

  avatarInput.addEventListener("change", async function () {
    const file = avatarInput.files[0];
    avatarInput.value = "";                // để chọn lại đúng file cũ vẫn kích hoạt sự kiện change
    avatarError.textContent = "";
    if (file === undefined) {
      return;
    }
    if (file.type !== "image/jpeg" && file.type !== "image/png") {
      avatarError.textContent = "Chỉ nhận ảnh JPG hoặc PNG";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      avatarError.textContent = "Ảnh vượt quá 2 MB, vui lòng chọn ảnh nhỏ hơn";
      return;
    }
    try {
      writeStorage(getAvatarKey(), await resizeAvatar(file));
      // Trình duyệt chặn / đầy localStorage thì ảnh không lưu được -> báo rõ
      if (getAvatarImage() === null) {
        throw new Error("Trình duyệt không cho lưu ảnh (bộ nhớ đầy hoặc đang ở chế độ ẩn danh)");
      }
      refreshAvatar();
      showNotice("Đã cập nhật ảnh đại diện", "Ảnh mới hiển thị ở hồ sơ của bạn.");
    } catch (error) {
      avatarError.textContent = error.message;
    }
  });

  removeButton.addEventListener("click", function () {
    removeStorage(getAvatarKey());
    avatarError.textContent = "";
    refreshAvatar();
    showNotice("Đã xóa ảnh đại diện", "Hồ sơ của bạn hiển thị lại chữ cái đầu của tên.");
  });
}

/* --- 17.2 Đổi mật khẩu --- */
// Tài khoản đăng ký trên trình duyệt này (js/dang-ky.js lưu) trùng với người đang đăng nhập
function findLocalAccountIndex(accounts) {
  const phone = currentUser.phone || currentUser.username;
  return accounts.findIndex(function (account) {
    return account.phone === phone && account.role === viewerRole;
  });
}

function setupPasswordForm() {
  const passwordForm = document.getElementById("password-form");
  const currentInput = document.getElementById("password-current");
  const newInput = document.getElementById("password-new");
  const confirmInput = document.getElementById("password-confirm");
  const submitButton = document.getElementById("password-submit");

  // Gõ lại vào ô nào thì xóa lỗi của ô đó
  for (const input of [currentInput, newInput, confirmInput]) {
    input.addEventListener("input", function () {
      input.classList.remove("invalid");
      document.getElementById(input.id + "-error").textContent = "";
    });
  }

  passwordForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    clearFieldErrors(passwordForm);

    const currentPassword = currentInput.value;
    const newPassword = newInput.value;
    let isValid = true;

    if (currentPassword === "") {
      showFieldError("password-current", "Vui lòng nhập mật khẩu hiện tại");
      isValid = false;
    }
    if (newPassword.length < 6) {
      showFieldError("password-new", "Mật khẩu mới tối thiểu 6 ký tự");
      isValid = false;
    } else if (newPassword === currentPassword) {
      showFieldError("password-new", "Mật khẩu mới phải khác mật khẩu hiện tại");
      isValid = false;
    }
    if (confirmInput.value !== newPassword) {
      showFieldError("password-confirm", "Mật khẩu xác nhận không khớp");
      isValid = false;
    }
    if (isValid === false) {
      // Đưa con trỏ tới ô lỗi đầu tiên
      passwordForm.querySelector(".invalid").focus();
      return;
    }

    const accounts = readStorage("homecare_accounts", []);
    const localIndex = Array.isArray(accounts) ? findLocalAccountIndex(accounts) : -1;

    submitButton.disabled = true;
    let isChanged = false;
    try {
      await callApi("/api/auth?action=change-password", {
        method: "POST",
        body: { currentPassword: currentPassword, newPassword: newPassword }
      });
      isChanged = true;
    } catch (error) {
      // 400: máy chủ đã kiểm tra và từ chối (sai mật khẩu hiện tại...) -> hiện đúng lỗi đó
      if (error.status === 400) {
        const isCurrentWrong = error.message.indexOf("hiện tại") !== -1 && error.message.indexOf("khác") === -1;
        showFieldError(isCurrentWrong ? "password-current" : "password-new", error.message);
      } else if (localIndex !== -1) {
        // Không có phiên trên máy chủ (tài khoản chỉ lưu ở trình duyệt này): đối chiếu tại chỗ
        if (accounts[localIndex].password !== currentPassword) {
          showFieldError("password-current", "Mật khẩu hiện tại không chính xác");
        } else {
          isChanged = true;
        }
      } else if (error.status === 401) {
        showFieldError("password-current",
          "Phiên đăng nhập đã hết hạn hoặc đây là tài khoản dùng thử. Vui lòng đăng nhập lại bằng mã OTP để đổi mật khẩu.");
      } else {
        showFieldError("password-current", error.message);
      }
    }
    submitButton.disabled = false;

    if (isChanged === false) {
      const invalid = passwordForm.querySelector(".invalid");
      if (invalid !== null) {
        invalid.focus();
      }
      return;
    }

    // Bản tài khoản lưu ở trình duyệt (nếu có) cũng đổi theo để lần sau đăng nhập khớp
    if (localIndex !== -1) {
      accounts[localIndex].password = newPassword;
      writeStorage("homecare_accounts", accounts);
    }
    passwordForm.reset();
    showNotice("Đã cập nhật mật khẩu", "Lần đăng nhập sau hãy dùng mật khẩu mới.");
  });
}

/* --- 17.3 Thông báo + bảo mật đăng nhập --- */
function setupNotifySettings() {
  const container = document.getElementById("notify-options");
  const settings = getSettings();
  let html = "";

  for (const option of NOTIFY_OPTIONS[viewerRole]) {
    // Chưa từng chọn -> dùng giá trị mặc định của ô đó
    const isOn = settings.notify[option.key] === undefined ? option.on : settings.notify[option.key] === true;
    html += `
      <label class="toggle-option">
        <input type="checkbox" data-key="${option.key}" ${isOn ? "checked" : ""}> ${option.text}
      </label>`;
  }
  container.innerHTML = html;

  container.addEventListener("change", function (event) {
    const checkbox = event.target.closest("input[data-key]");
    if (checkbox === null) {
      return;
    }
    const current = getSettings();
    current.notify[checkbox.dataset.key] = checkbox.checked;
    saveSettings(current);
    setSettingsStatus("notify-status",
      (checkbox.checked ? "Đã bật: " : "Đã tắt: ") + checkbox.parentElement.textContent.trim() + ".");
  });
}

function setupSecuritySettings() {
  const twoStepCheckbox = document.getElementById("two-step-checkbox");
  twoStepCheckbox.checked = getSettings().twoStep;

  twoStepCheckbox.addEventListener("change", function () {
    const current = getSettings();
    current.twoStep = twoStepCheckbox.checked;
    saveSettings(current);
    setSettingsStatus("security-status",
      twoStepCheckbox.checked ? "Đã bật xác thực 2 bước bằng mã OTP." : "Đã tắt xác thực 2 bước.");
  });

  document.getElementById("logout-others-button").addEventListener("click", async function () {
    const isConfirmed = await showPopup({
      type: "warning",
      title: "Đăng xuất thiết bị khác",
      message: "Các thiết bị khác đang đăng nhập tài khoản này sẽ phải đăng nhập lại. Thiết bị này vẫn giữ đăng nhập.",
      cancelText: "Quay lại",
      confirmText: "Đăng xuất"
    });
    if (isConfirmed) {
      setSettingsStatus("security-status", "Đã đăng xuất khỏi các thiết bị khác.");
    }
  });

  // Thời điểm đăng nhập do js/dang-nhap.js ghi lại; tài khoản đăng nhập từ trước đó thì chưa có
  const loginTime = currentUser.lastLoginAt ? formatDateTime(currentUser.lastLoginAt) : "phiên hiện tại";
  document.getElementById("last-login").textContent =
    "Lần đăng nhập gần nhất: " + loginTime + " – " + describeDevice() + ".";
}

/* --- 17.4 Xóa tài khoản --- */
function setupDeleteAccount() {
  const deleteButton = document.getElementById("delete-account-button");
  const deleteNote = document.getElementById("delete-note");
  const defaultNote = isDoctor
    ? "Hồ sơ sẽ bị ẩn khỏi danh sách bác sĩ. Bạn cần hoàn thành các lịch hẹn đã xác nhận trước khi gửi yêu cầu."
    : "Tài khoản và lịch sử khám sẽ bị xóa vĩnh viễn sau 30 ngày kể từ khi gửi yêu cầu. Các lịch hẹn sắp tới sẽ bị hủy.";

  // Ngày sẽ xóa = ngày gửi yêu cầu + 30 ngày
  function getDeleteDate(requestedAt) {
    return formatDateTime(requestedAt + 30 * 24 * 60 * 60 * 1000).split(",")[0];
  }

  function render() {
    const requestedAt = getSettings().deleteRequestedAt;
    if (requestedAt === null) {
      deleteNote.textContent = defaultNote;
      deleteButton.textContent = "Yêu cầu xóa tài khoản";
    } else {
      deleteNote.textContent = "Bạn đã gửi yêu cầu xóa tài khoản. Tài khoản sẽ bị xóa vào ngày " +
        getDeleteDate(requestedAt) + ". Trước ngày đó bạn có thể hủy yêu cầu.";
      deleteButton.textContent = "Hủy yêu cầu xóa";
    }
  }
  render();

  deleteButton.addEventListener("click", async function () {
    const current = getSettings();

    // Đã gửi yêu cầu -> bấm lần nữa là hủy yêu cầu
    if (current.deleteRequestedAt !== null) {
      current.deleteRequestedAt = null;
      saveSettings(current);
      render();
      showNotice("Đã hủy yêu cầu xóa tài khoản", "Tài khoản của bạn tiếp tục hoạt động bình thường.");
      return;
    }

    // Bác sĩ còn lịch đã xác nhận thì chưa được gửi yêu cầu (theo ghi chú trên thẻ)
    if (isDoctor) {
      const confirmedCount = countBy(getDoctorAppointments(), function (item) { return item.status === "sap-toi"; });
      if (confirmedCount > 0) {
        await showPopup({
          type: "warning",
          title: "Chưa thể gửi yêu cầu",
          message: "Bạn còn " + confirmedCount + " lịch hẹn đã xác nhận. Hãy hoàn thành các lịch này trước khi yêu cầu xóa tài khoản.",
          confirmText: "Đã hiểu"
        });
        return;
      }
    }

    const isConfirmed = await showPopup({
      type: "danger",
      title: "Xóa tài khoản",
      message: isDoctor
        ? "Gửi yêu cầu xóa tài khoản? Hồ sơ của bạn sẽ bị ẩn khỏi danh sách bác sĩ sau 30 ngày."
        : "Gửi yêu cầu xóa tài khoản? Tài khoản và lịch sử khám sẽ bị xóa vĩnh viễn sau 30 ngày, các lịch hẹn sắp tới sẽ bị hủy.",
      cancelText: "Quay lại",
      confirmText: "Gửi yêu cầu",
      danger: true
    });
    if (isConfirmed === false) {
      return;
    }
    current.deleteRequestedAt = Date.now();
    saveSettings(current);
    render();
    showNotice("Đã gửi yêu cầu xóa tài khoản",
      "Tài khoản sẽ bị xóa vào ngày " + getDeleteDate(current.deleteRequestedAt) + ". Bạn có thể hủy yêu cầu trước ngày đó.");
  });
}

function setupSettings() {
  setupAvatarSettings();
  setupPasswordForm();
  setupNotifySettings();
  setupSecuritySettings();
  setupDeleteAccount();
}


/* ---------- 15. CHẠY KHI MỞ TRANG ---------- */
if (currentUser === null) {
  // Chưa đăng nhập -> thay cả khung bằng lời mời đăng nhập
  document.getElementById("account-layout").outerHTML = `
    <div class="empty-box">
      <i class="fa-regular fa-circle-user"></i>
      <h3>Bạn chưa đăng nhập</h3>
      <p>Đăng nhập để xem lịch hẹn và quản lý hồ sơ của bạn.</p>
      <a href="dang-nhap.html?next=ho-so.html" class="btn btn-primary">Đăng nhập</a>
      <a href="dang-ky-khach-hang.html" class="btn btn-outline">Tạo tài khoản</a>
    </div>`;
} else {
  renderSidebar();
  renderMenu();
  renderStats();

  if (isDoctor) {
    renderDoctorList();
    fillPracticeForm();
    fillScheduleForm();
  } else {
    renderCustomerList();
    fillProfileForm();
  }

  // Tải lịch hẹn thật từ database (chạy ngầm, xong thì vẽ lại danh sách)
  loadServerAppointments();

  setupSettings();

  // Bác sĩ: mục đầu của đường dẫn là "Khu làm việc" (về Lịch hẹn bệnh nhân), không phải Trang chủ
  if (isDoctor) {
    const crumbHome = document.getElementById("crumb-home");
    crumbHome.textContent = "Khu làm việc";
    crumbHome.href = "ho-so.html#lich-kham";
  }

  // Mở khung theo #... trên link (VD: ho-so.html#lich-hen, ho-so.html#cai-dat),
  // không hợp lệ thì mở khung đầu tiên của vai trò
  const hashPanel = window.location.hash.replace("#", "");
  openPanel(isValidPanel(hashPanel) ? hashPanel : ACCOUNT_MENUS[viewerRole][0].panel);

  // Bấm link tới khung khác ngay trong trang này (nút bánh răng, "Hồ sơ cá nhân", menu header của
  // bác sĩ, "Khu làm việc") -> trình duyệt chỉ đổi #..., mình mở đúng khung và tải lại lịch hẹn mới nhất
  window.addEventListener("hashchange", function () {
    const nextHash = window.location.hash.replace("#", "");
    if (isValidPanel(nextHash) && nextHash !== currentPanelId) {
      openPanel(nextHash);
      window.scrollTo({ top: 0 });
      if (nextHash !== SETTINGS_PANEL) {
        loadServerAppointments();
      }
    }
  });
}
