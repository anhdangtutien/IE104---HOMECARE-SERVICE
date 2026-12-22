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

// Bản ghi bác sĩ của tài khoản đang đăng nhập: hàm getLoggedInDoctor() nằm ở js/du-lieu.js
// (trang xem trước hồ sơ cũng dùng). Mã bác sĩ do máy chủ cấp lúc đăng nhập.
function getCurrentDoctorId() {
  return getLoggedInDoctor().id;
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

  // Lịch mẫu (du-lieu.js mục 5b): 1 bản ghi dùng chung cho khách hàng mẫu và bác sĩ, lưu trạng thái theo mã
  if (isSampleCode(code)) {
    setSampleStatus(code, newStatus);
    return true;
  }

  // Lịch chỉ lưu ở trình duyệt (khi không có máy chủ), mỗi tài khoản khách hàng 1 danh sách
  for (const key of getAppointmentKeys()) {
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

/* Toàn bộ lịch của bác sĩ đang đăng nhập =
     lịch mẫu của bác sĩ đó (du-lieu.js mục 5b, chỉ vài bác sĩ mẫu có)
   + lịch bệnh nhân đặt thật, tải từ database ở mục 16 (máy chủ chỉ trả lịch của đúng bác sĩ này)
   + lịch chỉ lưu ở trình duyệt (trường hợp không có máy chủ). */
function getDoctorAppointments() {
  const currentDocId = getCurrentDoctorId();
  const serverCodes = serverDoctorAppointments.map(function (item) { return item.code; });
  const localOnly = getAllLocalAppointments().filter(function (item) {
    return item.source !== "server" && Number(item.doctorId) === Number(currentDocId) &&
      serverCodes.includes(item.code) === false;
  });
  return getDoctorSamples(currentDocId).concat(localOnly, serverDoctorAppointments);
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
    const doc = getLoggedInDoctor();
    name = doc.name;
    letter = doc.letter || getInitial(doc.name);
    contact = currentUser.phone || currentUser.username || "";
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
/* 1 ô thống kê. filter (không bắt buộc) = tab lọc của danh sách lịch hẹn ứng với ô này:
   có filter thì ô là 1 link, bấm vào sẽ mở khung lịch hẹn và chọn sẵn tab đó (xem sự kiện click bên dưới). */
function statCard(icon, value, label, filter) {
  // Số dài thì chữ nhỏ lại cho vừa ô: "1.250.000đ" (9–10 ký tự), "12.500.000đ" (từ 11 ký tự)
  const length = String(value).length;
  let valueClass = "";
  if (length >= 11) {
    valueClass = ' class="stat-value-xlong"';
  } else if (length >= 9) {
    valueClass = ' class="stat-value-long"';
  }
  const inside = `
      <span class="stat-icon"><i class="${icon}"></i></span>
      <div><strong${valueClass}>${value}</strong><small>${label}</small></div>`;

  if (filter === undefined) {
    return `
    <div class="stat-card">${inside}
    </div>`;
  }
  // Dùng thẻ <a> để bấm được bằng cả chuột lẫn bàn phím (Tab + Enter)
  const panelId = ACCOUNT_MENUS[viewerRole][0].panel;        // lich-hen (khách hàng) / lich-kham (bác sĩ)
  return `
    <a href="ho-so.html#${panelId}" class="stat-card stat-card-link" data-filter="${filter}" title="Xem danh sách: ${label}">${inside}
    </a>`;
}

/* Bấm ô thống kê có link (Lịch sắp tới, Đã hoàn thành, Chờ xác nhận) -> mở khung lịch hẹn
   và chọn đúng tab lọc tương ứng, để con số trên ô khớp với danh sách hiện ra bên dưới. */
document.getElementById("stat-row").addEventListener("click", function (event) {
  const card = event.target.closest(".stat-card-link");
  if (card === null) {
    return;
  }
  event.preventDefault();           // tự mở khung, không để trình duyệt nhảy theo link

  const panelId = ACCOUNT_MENUS[viewerRole][0].panel;
  const wasOtherPanel = currentPanelId !== panelId;
  openPanel(panelId);

  // Bấm hộ tab lọc -> dùng lại đúng phần xử lý của tab (tô sáng tab + vẽ lại danh sách)
  const filtersId = isDoctor ? "doctor-filters" : "customer-filters";
  const tab = document.querySelector("#" + filtersId + ' [data-filter="' + card.dataset.filter + '"]');
  if (tab !== null) {
    tab.click();
  }

  // Điện thoại (bố cục 1 cột): khung lịch hẹn nằm bên dưới -> cuộn tới đó. Màn hình lớn: giữ nguyên vị trí
  if (window.matchMedia("(max-width: 992px)").matches) {
    document.getElementById(panelId).scrollIntoView({ block: "start" });
  }
  if (wasOtherPanel) {
    loadServerAppointments();       // vừa chuyển khung -> lấy lịch hẹn mới nhất (chạy ngầm)
  }
});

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
    const doctor = getLoggedInDoctor();
    /* Lượt khám = số gốc của bác sĩ + các lịch vừa hoàn thành trong danh sách.
       Lịch mẫu vốn đã "Đã hoàn thành" từ đầu thì nằm sẵn trong số gốc, không cộng lần nữa.
       (Cùng cách tính với getDoctorVisits() ở du-lieu.js -> trang hồ sơ công khai hiện cùng con số.) */
    const baseVisits = doctor.baseVisits !== undefined ? doctor.baseVisits : 0;
    const newlyCompleted = countBy(list, function (a) {
      return a.status === "hoan-thanh" && a.defaultStatus !== "hoan-thanh";
    });
    const totalVisits = baseVisits + newlyCompleted;
    html =
      statCard("fa-regular fa-hourglass-half", countBy(list, function (a) { return a.status === "cho-xac-nhan"; }), "Chờ xác nhận", "cho-xac-nhan") +
      statCard("fa-regular fa-calendar-check", countBy(list, function (a) { return a.status === "sap-toi"; }), "Lịch sắp tới", "sap-toi") +
      statCard("fa-solid fa-user-check", totalVisits, "Lượt khám") +
      statCard("fa-solid fa-sack-dollar", formatMoney(sumCompleted(list)), "Thu nhập đã hoàn thành");
  } else {
    const list = getAppointments();
    html =
      statCard("fa-regular fa-calendar", countBy(list, function (a) { return isUpcoming(a.status); }), "Lịch sắp tới", "sap-toi") +
      statCard("fa-regular fa-circle-check", countBy(list, function (a) { return a.status === "hoan-thanh"; }), "Đã hoàn thành", "hoan-thanh") +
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
  // Bác sĩ đã rời hệ thống (không còn trong danh sách) -> dùng tên bác sĩ, tên dịch vụ lưu kèm lịch hẹn
  const serviceName = service !== null ? service.name : (item.serviceName || "Dịch vụ chăm sóc tại nhà");

  let title = "";
  let letter = "";
  let extraLines = "";
  let actions = "";

  if (viewerRole === "khach-hang") {
    // Khách hàng xem: tiêu đề là tên bác sĩ
    title = escapeHTML(doctor !== null ? doctor.name : (item.doctorName || "Bác sĩ HomeCare"));
    letter = escapeHTML(doctor !== null ? doctor.letter : getInitial(item.doctorName || "H"));
    extraLines = `<li><i class="fa-regular fa-user"></i> Người được khám: ${escapeHTML(item.patientName)}</li>`;

    if (isUpcoming(item.status)) {
      actions += `<button type="button" class="btn btn-danger btn-small" data-action="huy" data-code="${item.code}">Hủy lịch</button>`;
    } else if (doctor !== null) {
      actions += `<a href="dat-lich.html?id=${item.doctorId}" class="btn btn-primary btn-small">Đặt lại</a>`;
    }
    // Bác sĩ không còn trong danh sách thì không có trang hồ sơ để mở
    if (doctor !== null) {
      actions += `<a href="chi-tiet-bac-si.html?id=${item.doctorId}" class="btn btn-outline btn-small">Xem bác sĩ</a>`;
    }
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
          <p class="appointment-service">${escapeHTML(serviceName)}</p>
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

  // Đổi trạng thái rồi vẽ lại danh sách + ô thống kê. Lịch trên database: trang đổi ngay,
  // sau đó mới chờ máy chủ trả lời (xem changeServerStatus ở mục 16).
  // Trả về false nếu không đổi được -> không hiện thông báo "thành công"
  async function applyStatus(newStatus) {
    hideNotice();
    button.disabled = true;                 // chống bấm 2 lần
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
    // Lịch chưa tới giờ hẹn mà bấm "Đã khám xong" -> hỏi lại cho chắc (tránh bấm nhầm)
    const timeParts = appointment.time.split(":");
    const startsAt = fromDateKey(appointment.date);
    startsAt.setHours(Number(timeParts[0]), Number(timeParts[1]), 0, 0);
    if (startsAt > new Date()) {
      const isEarlyConfirmed = await showPopup({
        type: "warning",
        title: "Lịch hẹn chưa tới giờ khám",
        message: "Lịch hẹn " + code + " hẹn lúc " + appointment.time + " · " + formatShortDate(appointment.date) +
          ". Bạn chắc chắn đã khám xong cho bệnh nhân này?",
        cancelText: "Chưa khám",
        confirmText: "Đã khám xong"
      });
      if (isEarlyConfirmed === false) {
        return;
      }
    }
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
  // Bản ghi bác sĩ đã gồm phần tự sửa (lưu ở trình duyệt và trên máy chủ).
  // Bác sĩ mới đăng ký: nơi công tác và số năm kinh nghiệm để trống cho bác sĩ tự điền
  const doctor = getLoggedInDoctor();
  document.getElementById("practice-specialty").value = doctor.specialty || "";
  document.getElementById("practice-workplace").value = doctor.workplace || "";
  document.getElementById("practice-experience").value = Number.isInteger(doctor.experience) ? doctor.experience : "";
  document.getElementById("practice-price").value = doctor.price || 300000;
  document.getElementById("practice-treats").value = doctor.treats || "";
  document.getElementById("practice-bio").value = doctor.bio || "";
  document.getElementById("public-profile-link").href = "chi-tiet-bac-si.html?id=" + doctor.id;
}

/* Bác sĩ tự đăng ký chưa điền xong Hồ sơ hành nghề thì bệnh nhân chưa thấy trong danh sách bác sĩ
   -> hiện khung nhắc màu vàng cho tới khi lưu đủ nơi công tác, số năm kinh nghiệm, giá khám */
function renderProfileWarning() {
  const warning = document.getElementById("profile-warning");
  warning.hidden = isDoctor === false || isDoctorProfileComplete(getLoggedInDoctor());
}

// Ghi phần bác sĩ đã sửa vào bản lưu ở trình duyệt + bản ghi bác sĩ đang dùng trên trang
function storeDoctorEdits(changes) {
  const doctor = getLoggedInDoctor();
  const currentPhone = currentUser.phone || currentUser.username || "";
  const docKey = "homecare_doctor_profile_" + currentPhone;
  const edits = readDoctorProfile(docKey) || {};
  Object.assign(edits, changes);
  edits.v = DOCTOR_PROFILE_VERSION;
  edits.id = doctor.id;
  edits.phone = currentPhone;
  edits.name = doctor.name;
  writeStorage(docKey, edits);
  writeStorage("homecare_doctor_profile", edits);      // du-lieu.js đọc lại ở các trang khác
  applyDoctorEdits(doctor, changes);
  if (changes.bio !== undefined) {
    doctor.bio = changes.bio;                          // cho phép xóa trắng phần giới thiệu
    edits.bio = changes.bio;
    writeStorage(docKey, edits);
    writeStorage("homecare_doctor_profile", edits);
  }
}

/* Lưu phần bác sĩ đã sửa (hồ sơ hành nghề / lịch làm việc).
   Lưu lên MÁY CHỦ trước: đó là nguồn chuẩn để bệnh nhân ở thiết bị khác thấy thông tin mới
   và để máy chủ tính tiền, kiểm tra ngày giờ khi nhận lịch đặt. Máy chủ từ chối -> báo lỗi, không lưu.
   Trả về true nếu đã lưu. */
async function saveDoctorEdits(changes) {
  try {
    const result = await callApi("/api/auth", { method: "PATCH", body: { profile: changes } });
    if (result.user) {
      currentUser.profileComplete = result.user.profileComplete;
      writeStorage("homecare_user", currentUser);
    }
    refreshServerDoctors();        // chạy ngầm: cập nhật bản lưu danh sách bác sĩ ở trình duyệt
  } catch (error) {
    // Không có máy chủ API (mở bằng Live Server) -> chỉ lưu ở trình duyệt. Lỗi khác -> dừng
    if (error.noServer !== true) {
      const message = error.status === 401
        ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng xuất rồi đăng nhập lại để lưu thay đổi."
        : error.message;
      await showPopup({ type: "warning", title: "Chưa lưu được thay đổi", message: message, confirmText: "Đóng" });
      return false;
    }
  }
  storeDoctorEdits(changes);
  return true;
}

practiceForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  clearFieldErrors(practiceForm);

  const specialty = document.getElementById("practice-specialty").value.trim();
  const workplace = document.getElementById("practice-workplace").value.trim();
  const experienceText = document.getElementById("practice-experience").value.trim();
  const experience = Number(experienceText);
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
  // Để trống thì không tự coi là 0 năm: bác sĩ phải tự nhập
  if (experienceText === "") {
    showFieldError("practice-experience", "Vui lòng nhập số năm kinh nghiệm");
    isValid = false;
  } else if (Number.isInteger(experience) === false || experience < 0 || experience > 60) {
    showFieldError("practice-experience", "Số năm kinh nghiệm từ 0 đến 60");
    isValid = false;
  }
  if (Number.isInteger(price) === false || price < 100000) {
    showFieldError("practice-price", "Giá khám là số nguyên, tối thiểu 100.000đ");
    isValid = false;
  } else if (price > 50000000) {
    showFieldError("practice-price", "Giá khám tối đa 50.000.000đ");
    isValid = false;
  }

  if (isValid === false) {
    return;
  }

  const currentDoc = getLoggedInDoctor();
  const wasComplete = isDoctorProfileComplete(currentDoc);
  const submitButton = practiceForm.querySelector('button[type="submit"]');
  setButtonBusy(submitButton, true);           // hiện vòng xoay + chống bấm 2 lần
  const isSaved = await saveDoctorEdits({
    specialty: specialty,
    workplace: workplace,
    experience: experience,
    price: price,
    // Để trống ô chuyên trị thì giữ nội dung cũ
    treats: document.getElementById("practice-treats").value.trim() || currentDoc.treats || "Khám, tư vấn và chăm sóc sức khỏe tại nhà",
    bio: document.getElementById("practice-bio").value.trim()
  });
  setButtonBusy(submitButton, false);
  if (isSaved === false) {
    return;
  }

  fillPracticeForm();
  renderSidebar();
  renderProfileWarning();
  showNotice("Đã cập nhật hồ sơ hành nghề", wasComplete
    ? "Bệnh nhân sẽ thấy thông tin mới trên trang hồ sơ của bạn."
    : "Hồ sơ đã hoàn tất. Bệnh nhân có thể tìm thấy và đặt lịch với bạn từ bây giờ.");
});


/* ---------- 13. BÁC SĨ: LỊCH LÀM VIỆC ---------- */
const scheduleForm = document.getElementById("schedule-form");
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];    // hiện từ Thứ 2 -> Chủ nhật

function fillScheduleForm() {
  const doctor = getLoggedInDoctor();
  const workDays = Array.isArray(doctor.workDays) ? doctor.workDays : [1, 2, 3, 4, 5, 6];
  let html = "";

  for (const day of WEEK_ORDER) {
    const checked = workDays.includes(day) ? "checked" : "";
    html += `
      <label class="weekday">
        <input type="checkbox" value="${day}" ${checked}>
        ${WEEKDAY_NAMES[day]}
      </label>`;
  }

  document.getElementById("weekday-grid").innerHTML = html;
  document.getElementById("schedule-start").value = (doctor && doctor.startTime) || "08:00";
  document.getElementById("schedule-end").value = (doctor && doctor.endTime) || "17:00";
}

scheduleForm.addEventListener("submit", async function (event) {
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

  const submitButton = scheduleForm.querySelector('button[type="submit"]');
  setButtonBusy(submitButton, true);
  const isSaved = await saveDoctorEdits({ workDays: workDays, startTime: startTime, endTime: endTime });
  setButtonBusy(submitButton, false);
  if (isSaved === false) {
    return;
  }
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
  // Bác sĩ: xóa luôn bản lưu lịch hẹn bệnh nhân, không để thông tin bệnh nhân nằm lại trên máy dùng chung
  if (isDoctor) {
    removeStorage(DOCTOR_BOOKINGS_KEY);
  }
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
/* Lịch bệnh nhân đặt với bác sĩ (phía bác sĩ). Lưu thêm 1 bản ở trình duyệt theo số điện thoại
   của bác sĩ: lần sau mở trang là hiện NGAY bản đã lưu, trong lúc đó vẫn tải bản mới nhất từ database. */
const DOCTOR_BOOKINGS_KEY = isDoctor ? "homecare_doctor_bookings_" + currentUser.phone : null;
let serverDoctorAppointments = isDoctor ? readStorage(DOCTOR_BOOKINGS_KEY, []) : [];
let lastServerProfile = null;            // hồ sơ bác sĩ nhận từ máy chủ ở lần tải trước (dạng chuỗi JSON)

/* Đổi trạng thái lịch hẹn: trang đổi NGAY rồi mới gửi lên máy chủ (không bắt người dùng chờ mạng).
   pendingStatus : { mã lịch: trạng thái mới } của các lịch đang chờ máy chủ trả lời
   changeVersion : tăng 1 mỗi lần bắt đầu / kết thúc một lần đổi trạng thái. Lần tải danh sách nào
                   bắt đầu trước đó thì có thể đang cầm dữ liệu cũ -> bỏ kết quả, tải lại. */
const pendingStatus = {};
let changeVersion = 0;

// Mã lịch hẹn này có phải lịch lưu trên database không
function isServerAppointment(code) {
  const all = getAppointments().concat(serverDoctorAppointments);
  return all.some(function (item) { return item.code === code && item.source === "server"; });
}

// Phiên đăng nhập trên máy chủ không còn (hết hạn, hoặc cookie thuộc tài khoản khác):
// đăng xuất ở trình duyệt và mời đăng nhập lại, tránh hiện dữ liệu của nhầm tài khoản
function forceLogin(reason) {
  removeStorage("homecare_user");
  window.location.href = "dang-nhap.html?next=ho-so.html&role=" + viewerRole + "&ly-do=" + reason;
}

async function loadServerAppointments() {
  if (isVerifiedUser(currentUser) === false) {
    return;
  }
  const versionAtStart = changeVersion;

  /* Gửi cả 3 yêu cầu CÙNG LÚC rồi mới chờ kết quả (trước đây gửi lần lượt, chậm gấp 3):
     16.1. Danh sách bác sĩ mới nhất (tên bác sĩ trên thẻ lịch hẹn, phần bác sĩ đã sửa...)
     16.2. Phiên đăng nhập còn không, có đúng tài khoản đang hiện trên trang không
     16.4. Lịch hẹn: khách hàng -> lịch mình đã đặt; bác sĩ -> lịch bệnh nhân đặt với mình
     .catch ở 2 yêu cầu sau: giữ lỗi lại để xử lý bên dưới theo đúng thứ tự. */
  const doctorsRequest = loadServerDoctors();
  const authRequest = callApi("/api/auth").catch(function (error) { return { failed: error }; });
  const bookingsRequest = callApi("/api/bookings").catch(function (error) { return { failed: error }; });

  await doctorsRequest;
  const authData = await authRequest;
  if (authData.failed !== undefined) {
    return;                                   // không có máy chủ / mất mạng -> dùng dữ liệu ở trình duyệt
  }
  const serverUser = authData.user;
  if (serverUser === null || serverUser.phone !== currentUser.phone || serverUser.role !== currentUser.role) {
    forceLogin(authData.notice === "chua-dang-ky" ? "chua-dang-ky" : "het-phien");
    return;
  }

  // 16.3. Bác sĩ: đồng bộ mã bác sĩ, tên và phần hồ sơ đã lưu trên máy chủ
  if (isDoctor) {
    currentUser.doctorId = serverUser.doctorId;
    currentUser.profileComplete = serverUser.profileComplete;
    writeStorage("homecare_user", currentUser);
    // Chỉ điền lại 2 form khi hồ sơ trên máy chủ KHÁC lần tải trước. Hàm này chạy lại mỗi lần đổi khung,
    // nếu lần nào cũng điền lại thì sẽ xóa mất chữ bác sĩ đang gõ dở trong form
    const profileText = JSON.stringify(serverUser.profile || {});
    if (profileText !== lastServerProfile) {
      lastServerProfile = profileText;
      if (profileText !== "{}") {
        storeDoctorEdits(serverUser.profile);
      }
      fillPracticeForm();
      fillScheduleForm();
    }
    renderSidebar();
    renderMenu();
    renderProfileWarning();
    if (currentPanelId !== null) {
      openPanel(currentPanelId);              // renderMenu vẽ lại nút -> tô sáng lại mục đang mở
    }
  }

  const bookingsData = await bookingsRequest;
  if (bookingsData.failed !== undefined) {
    if (bookingsData.failed.status === 401) {
      forceLogin("het-phien");
    }
    return;
  }

  // Trong lúc chờ, người dùng vừa đổi trạng thái 1 lịch -> danh sách này có thể đã cũ, tải lại bản mới
  if (versionAtStart !== changeVersion) {
    return loadServerAppointments();
  }

  const fromServer = bookingsData.bookings.map(bookingToAppointment);
  // Lịch đang chờ máy chủ ghi nhận trạng thái mới: giữ trạng thái người dùng vừa chọn
  for (const item of fromServer) {
    if (pendingStatus[item.code] !== undefined) {
      item.status = pendingStatus[item.code];
    }
  }

  if (isDoctor) {
    serverDoctorAppointments = fromServer;
    writeStorage(DOCTOR_BOOKINGS_KEY, fromServer);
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

// Ghi trạng thái mới của 1 lịch trên database vào bản đang giữ ở trình duyệt. Trả về trạng thái cũ
function setServerStatusLocally(code, newStatus) {
  let oldStatus = null;
  if (isDoctor) {
    for (const item of serverDoctorAppointments) {
      if (item.code === code) {
        oldStatus = item.status;
        item.status = newStatus;
      }
    }
    writeStorage(DOCTOR_BOOKINGS_KEY, serverDoctorAppointments);
  } else {
    const list = getAppointments();
    for (const item of list) {
      if (item.code === code) {
        oldStatus = item.status;
        item.status = newStatus;
      }
    }
    saveAppointments(list);
  }
  return oldStatus;
}

// Vẽ lại danh sách lịch hẹn + các ô thống kê của vai trò đang xem
function renderAppointments() {
  if (isDoctor) {
    renderDoctorList();
  } else {
    renderCustomerList();
  }
  renderStats();
}

/* Đổi trạng thái 1 lịch hẹn lưu trên database.
   Bước 1: đổi NGAY trên trang (thẻ lịch chuyển tab, ô thống kê cập nhật) để người dùng thấy phản hồi tức thì.
   Bước 2: gửi lên máy chủ. Máy chủ từ chối (lịch đã bị đổi ở nơi khác, hết phiên, mất mạng)
           -> trả trang về trạng thái cũ, báo lỗi và tải lại danh sách mới nhất.
   Trả về true nếu máy chủ đã cập nhật, false nếu bị từ chối (đã hiện popup báo lỗi). */
async function changeServerStatus(code, newStatus) {
  const oldStatus = setServerStatusLocally(code, newStatus);
  pendingStatus[code] = newStatus;
  changeVersion += 1;
  renderAppointments();

  let isDone = true;
  let failMessage = "";
  try {
    await callApi("/api/bookings", { method: "PATCH", body: { code: code, status: newStatus } });
  } catch (error) {
    isDone = false;
    failMessage = error.message;
  }
  delete pendingStatus[code];
  changeVersion += 1;

  if (isDone === false) {
    if (oldStatus !== null) {
      setServerStatusLocally(code, oldStatus);
    }
    renderAppointments();
    await showPopup({ type: "warning", title: "Chưa cập nhật được lịch hẹn", message: failMessage, confirmText: "Đóng" });
    loadServerAppointments();                 // chạy ngầm: lấy trạng thái thật trên database
  }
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
      } else if (error.noServer === true && localIndex !== -1) {
        // Trang chạy không kèm máy chủ API (tài khoản chỉ lưu ở trình duyệt này): đối chiếu tại chỗ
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
    if (localIndex !== -1 && accounts[localIndex].server !== true) {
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

  renderProfileWarning();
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
