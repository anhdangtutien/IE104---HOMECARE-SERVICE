/* =========================================================
   CHI-TIET-BAC-SI.JS - TRANG HỒ SƠ BÁC SĨ
   Người phụ trách: THÀNH VIÊN 2
   Cần nạp js/du-lieu.js trước file này.

   Chức năng:
   1. Đọc id trên link (chi-tiet-bac-si.html?id=1) để biết xem bác sĩ nào
   2. Điền thông tin, giới thiệu, quá trình công tác
   3. Tạo bảng giá dịch vụ, mỗi dòng có nút "Chọn" sang trang đặt lịch
   4. Tạo lịch làm việc 7 ngày tới, bấm khung giờ trống để đặt lịch
   5. Hiện đánh giá + chuyển tab
   ========================================================= */


/* ---------- 1. ĐỌC ID TRÊN LINK ---------- */
const profileParams = new URLSearchParams(window.location.search);
let profileDoctor = findDoctor(profileParams.get("id"));
const viewerUser = getCurrentUser();
const isDoctorUser = viewerUser !== null && viewerUser.role === "bac-si";


/* ---------- 2. ĐIỀN THÔNG TIN CƠ BẢN ---------- */
function fillBasicInfo(doctor) {
  document.title = doctor.name + " - HomeCare";
  document.getElementById("crumb-name").textContent = doctor.name;

  document.getElementById("doctor-avatar").textContent = doctor.letter;
  document.getElementById("doctor-name").textContent = doctor.name;
  document.getElementById("doctor-specialty").textContent = doctor.specialty;
  // Theo Figma: "4.9 (128 lượt khám)". Bác sĩ mới chưa ai đánh giá thì không hiện điểm sao
  const visits = getDoctorVisits(doctor);
  document.getElementById("doctor-rating").textContent = hasRating(doctor)
    ? doctor.rating.toFixed(1) + " (" + visits + " lượt khám)"
    : "Chưa có đánh giá (" + visits + " lượt khám)";
  // Bác sĩ mới đăng ký chưa điền Hồ sơ hành nghề (chỉ chính bác sĩ đó xem trước được): ghi rõ là chưa cập nhật
  document.getElementById("doctor-experience").textContent = Number.isInteger(doctor.experience)
    ? doctor.experience + " năm kinh nghiệm"
    : "Chưa cập nhật số năm kinh nghiệm";
  document.getElementById("doctor-workplace").textContent = doctor.workplace || "Chưa cập nhật nơi công tác";
  // Hồ sơ chưa hoàn tất thì chưa được HomeCare xác minh -> ẩn nhãn "Đã xác minh"
  const verifiedBadge = document.querySelector(".verified-badge");
  if (verifiedBadge !== null) {
    verifiedBadge.hidden = doctor.draft === true;
  }
  document.getElementById("doctor-area").textContent = "Phục vụ tại " + doctor.area;
  document.getElementById("doctor-price").textContent = formatMoney(doctor.price);

  const bookButton = document.getElementById("book-button");
  const onlineButton = document.getElementById("online-button");

  if (isDoctorUser) {
    /* Bác sĩ xem trước hồ sơ công khai của mình (theo Figma "Hồ sơ của tôi (xem trước)"):
       - đường dẫn đầu trang đổi thành Khu làm việc > Hồ sơ của tôi > tên
       - hiện khung "Chế độ xem trước"
       - ẩn mọi nút đặt lịch và ô hotline đặt lịch (bác sĩ không đặt lịch) */
    const crumbHome = document.getElementById("crumb-home");
    const crumbList = document.getElementById("crumb-list");
    if (crumbHome !== null && crumbList !== null) {
      crumbHome.textContent = "Khu làm việc";
      crumbHome.href = "ho-so.html#lich-kham";
      crumbList.textContent = "Hồ sơ của tôi";
      crumbList.href = "ho-so.html#ho-so-hanh-nghe";
    }
    document.getElementById("preview-notice").hidden = false;
    if (doctor.draft === true) {
      // Hồ sơ chưa hoàn tất: nói rõ bệnh nhân CHƯA thấy trang này
      const noticeText = document.querySelector("#preview-notice .notice-text span");
      if (noticeText !== null) {
        noticeText.textContent = "Bệnh nhân chưa thấy hồ sơ này. Hãy điền xong mục Hồ sơ hành nghề (nơi công tác, số năm kinh nghiệm, giá khám) để hồ sơ hiện trong danh sách bác sĩ.";
      }
    }
    if (bookButton !== null) {
      bookButton.remove();
    }
    if (onlineButton !== null) {
      onlineButton.remove();
    }
    const asideHotline = document.querySelector(".aside-hotline");
    if (asideHotline !== null) {
      asideHotline.remove();
    }
  } else {
    if (bookButton !== null) {
      bookButton.href = "dat-lich.html?id=" + doctor.id;
    }
    // Nút "Tư vấn online": chỉ bác sĩ có gói này (điều dưỡng thì ẩn nút)
    if (onlineButton !== null) {
      const onlineService = getServices(doctor).find(function (service) { return service.place === "online"; });
      if (onlineService === undefined) {
        onlineButton.remove();
      } else {
        onlineButton.href = "dat-lich.html?id=" + doctor.id + "&dv=" + onlineService.id;
      }
    }
  }

  // Bác sĩ hay điều dưỡng -> chữ trên nút khác nhau
  let role = "bác sĩ";
  if (doctor.type === "dieu-duong") {
    role = "điều dưỡng";
  }

  // Bác sĩ đã tự viết giới thiệu (ở trang hồ sơ) thì dùng luôn
  if (doctor.bio) {
    document.getElementById("doctor-bio").textContent = doctor.bio;
    return;
  }

  // Đoạn giới thiệu tự viết chỉ nêu những gì có thật trong hồ sơ
  let bio = doctor.name + " là " + role + " chuyên về " + doctor.specialty.toLowerCase();
  if (Number.isInteger(doctor.experience)) {
    bio += " với " + doctor.experience + " năm kinh nghiệm";
  }
  if (doctor.workplace) {
    bio += ", hiện đang công tác tại " + doctor.workplace;
  }
  bio += ". ";
  if (hasRating(doctor)) {
    bio += "Với phong cách tận tâm, giải thích dễ hiểu, " + doctor.name + " đã thực hiện " + visits +
      " lượt chăm sóc tại nhà qua HomeCare và luôn được người bệnh đánh giá cao về sự chu đáo, đúng giờ.";
  } else if (visits > 0) {
    bio += doctor.name + " đã thực hiện " + visits + " lượt chăm sóc qua HomeCare.";
  } else {
    bio += doctor.name + " vừa tham gia đội ngũ chăm sóc tại nhà của HomeCare.";
  }
  document.getElementById("doctor-bio").textContent = bio;
}


/* ---------- 3. CHUYÊN TRỊ + QUÁ TRÌNH CÔNG TÁC ---------- */
function fillTreatsAndTimeline(doctor) {
  // "A, B, C" -> tách theo dấu phẩy thành mảng ["A", " B", " C"], rồi trim() bỏ khoảng trắng
  // (escapeHTML vì bác sĩ có thể tự sửa nội dung này ở trang hồ sơ)
  const treats = doctor.treats.split(",");
  let treatsHTML = "";
  for (const item of treats) {
    if (item.trim() !== "") {
      treatsHTML += `<li>${escapeHTML(item.trim())}</li>`;
    }
  }
  document.getElementById("doctor-treats").innerHTML = treatsHTML;

  // Tính các mốc năm dựa vào số năm kinh nghiệm
  const thisYear = new Date().getFullYear();
  const milestones = [];

  if (isSampleDoctor(doctor)) {
    const startYear = thisYear - doctor.experience;
    let school = "Tốt nghiệp Bác sĩ Y khoa – Đại học Y Dược TP.HCM";
    if (doctor.type === "dieu-duong") {
      school = "Tốt nghiệp Cử nhân Điều dưỡng – Trường ĐH Y khoa Phạm Ngọc Thạch";
    }
    milestones.push({ year: startYear - 1, text: school });
    milestones.push({ year: startYear + " – nay", text: "Công tác tại " + escapeHTML(doctor.workplace) });
    milestones.push({ year: thisYear - 1 + " – nay", text: "Thành viên đội ngũ chăm sóc tại nhà HomeCare" });
  } else {
    // Bác sĩ tự đăng ký: chỉ ghi các mốc suy ra được từ hồ sơ đã khai, không tự thêm trường đã học
    if (Number.isInteger(doctor.experience) && doctor.workplace) {
      milestones.push({ year: thisYear - doctor.experience + " – nay", text: "Công tác tại " + escapeHTML(doctor.workplace) });
    }
    milestones.push({ year: thisYear, text: "Tham gia đội ngũ chăm sóc tại nhà HomeCare" });
  }

  let timelineHTML = "";
  for (const item of milestones) {
    timelineHTML += `<li><strong>${item.year}</strong>${item.text}</li>`;
  }
  document.getElementById("doctor-timeline").innerHTML = timelineHTML;
}


/* ---------- 4. BẢNG GIÁ DỊCH VỤ ---------- */
function fillServiceTable(doctor) {
  let html = "";

  for (const service of getServices(doctor)) {
    html += `
      <tr>
        <td><strong>${service.name}</strong><small>${service.desc}</small></td>
        <td>${service.duration}</td>
        <td class="price">${formatMoney(service.price)}</td>
        <td>
          ${isDoctorUser ? "" : `<a href="dat-lich.html?id=${doctor.id}&dv=${service.id}" class="btn btn-outline btn-small">Chọn</a>`}
        </td>
      </tr>`;
  }

  document.getElementById("service-rows").innerHTML = html;
}


/* ---------- 5. LỊCH LÀM VIỆC 7 NGÀY TỚI ----------
   Mỗi ngày là 1 cột. Trong cột:
   - Ngày nghỉ           -> 1 ô "Nghỉ"
   - Khung giờ đã kín    -> ô gạch ngang, không bấm được
   - Khung giờ còn trống -> link sang trang đặt lịch, mang theo ngày + giờ */
let profileBookedSlots = [];      // khung giờ đã có người đặt thật (từ database), VD: [{ date, time }]

function isRealBooked(dateKey, time) {
  return profileBookedSlots.some(function (slot) { return slot.date === dateKey && slot.time === time; });
}

// Tải các khung giờ đã có người đặt rồi vẽ lại lịch, để trang này và trang đặt lịch
// cùng hiện một khung giờ là "đã kín"
function loadBookedSlots(doctor) {
  fetch("/api/bookings?doctorId=" + doctor.id + "&slots=1")
    .then(function (res) {
      const isJson = (res.headers.get("Content-Type") || "").includes("application/json");
      return res.ok && isJson ? res.json() : null;
    })
    .then(function (data) {
      if (data !== null && Array.isArray(data.slots) && profileDoctor !== null && profileDoctor.id === doctor.id) {
        profileBookedSlots = data.slots;
        fillSchedule(profileDoctor);
      }
    })
    .catch(function () {
      // Không có máy chủ -> chỉ hiện các khung giờ bận giả lập
    });
}

function fillSchedule(doctor) {
  const slots = getTimeSlots(doctor);

  // Cột HÔM NAY đứng đầu, ô ngày được tô đậm để biết hôm nay là ngày nào (tính theo ngày giờ của máy,
  // nên sang ngày mới thì ô tô đậm tự chuyển theo). Cột này không có khung giờ để bấm
  // vì lịch khám phải đặt trước ít nhất 1 ngày
  const today = addDays(0);
  const todayText = String(today.getDate()).padStart(2, "0") + "/" + String(today.getMonth() + 1).padStart(2, "0");
  let todaySlot = `<span class="slot off">Nghỉ</span>`;
  if (isWorkingDay(doctor, today)) {
    todaySlot = `<span class="slot off" title="Lịch khám cần đặt trước ít nhất 1 ngày">Đặt trước 1&nbsp;ngày</span>`;
  }

  let html = `
      <div class="schedule-day today">
        <div class="schedule-day-head" aria-current="date">
          <strong>Hôm nay</strong>${todayText}
        </div>
        ${todaySlot}
      </div>`;

  for (const date of getNextDays()) {
    const dateKey = toDateKey(date);
    const dayMonth = String(date.getDate()).padStart(2, "0") + "/" + String(date.getMonth() + 1).padStart(2, "0");

    let slotsHTML = "";

    if (isWorkingDay(doctor, date) === false) {
      slotsHTML = `<span class="slot off">Nghỉ</span>`;
    } else {
      // forEach cho biết cả giá trị (time) lẫn vị trí (index) của phần tử
      slots.forEach(function (time, index) {
        if (isSlotBooked(doctor, dateKey, index) || isRealBooked(dateKey, time)) {
          slotsHTML += `<span class="slot full" title="Đã có người đặt">${time}</span>`;
        } else if (isDoctorUser) {
          slotsHTML += `<span class="slot" title="Còn trống">${time}</span>`;
        } else {
          slotsHTML += `<a class="slot" href="dat-lich.html?id=${doctor.id}&ngay=${dateKey}&gio=${time}">${time}</a>`;
        }
      });
    }

    html += `
      <div class="schedule-day">
        <div class="schedule-day-head">
          <strong>${WEEKDAY_NAMES[date.getDay()]}</strong>${dayMonth}
        </div>
        ${slotsHTML}
      </div>`;
  }

  document.getElementById("schedule-grid").innerHTML = html;
  if (isDoctorUser) {
    const scheduleNote = document.querySelector("#lich-lam-viec .note");
    if (scheduleNote !== null) {
      scheduleNote.textContent = "Lịch làm việc dự kiến trong 7 ngày tới (chế độ chỉ xem dành cho bác sĩ).";
    }
  }
}


/* ---------- 6. ĐÁNH GIÁ ---------- */
const sampleReviews = [
  { name: "Chị Thu Hà", stars: 5, date: "2 ngày trước",
    text: "Đến đúng giờ, khám rất kỹ và giải thích dễ hiểu. Bố mình lớn tuổi nên được khám tại nhà đỡ vất vả hơn nhiều." },
  { name: "Anh Minh Quân", stars: 5, date: "1 tuần trước",
    text: "Đặt lịch nhanh, nhân viên gọi xác nhận ngay. Sẽ tiếp tục dùng dịch vụ cho cả gia đình." },
  { name: "Cô Lan", stars: 4, date: "2 tuần trước",
    text: "Chuyên môn tốt, dặn dò kỹ cách dùng thuốc. Chỉ mong có thêm khung giờ buổi tối." },
  { name: "Anh Tuấn", stars: 5, date: "3 tuần trước",
    text: "Rất tận tâm, còn hướng dẫn người nhà cách theo dõi huyết áp mỗi ngày." },
  { name: "Chị Ngọc Anh", stars: 5, date: "1 tháng trước",
    text: "Bé nhà mình sợ đi viện nên khám tại nhà rất tiện. Thái độ nhẹ nhàng, bé hợp tác ngay." }
];

function fillReviews(doctor) {
  // Bác sĩ mới chưa có ai đánh giá: không hiện điểm sao, biểu đồ hay nhận xét mẫu
  if (hasRating(doctor) === false) {
    document.getElementById("review-summary").innerHTML = "";
    document.getElementById("review-list").innerHTML = `
      <li class="review-empty">
        <i class="fa-regular fa-star"></i>
        <strong>Chưa có đánh giá</strong>
        <p>Đánh giá của người bệnh sẽ hiện ở đây sau các lượt khám đầu tiên.</p>
      </li>`;
    return;
  }

  // Tỉ lệ mỗi mức sao, suy ra từ điểm trung bình (chỉ để minh họa)
  const fivePercent = Math.round((doctor.rating - 4) * 90);
  const bars = [
    { stars: 5, percent: fivePercent },
    { stars: 4, percent: 96 - fivePercent },
    { stars: 3, percent: 3 },
    { stars: 2, percent: 1 },
    { stars: 1, percent: 0 }
  ];

  let barsHTML = "";
  for (const bar of bars) {
    barsHTML += `
      <div class="review-bar">
        <span>${bar.stars} ★</span>
        <div class="bar-track"><div class="bar-fill" style="width: ${bar.percent}%"></div></div>
        <span>${bar.percent}%</span>
      </div>`;
  }

  document.getElementById("review-summary").innerHTML = `
    <div class="review-score">
      <strong>${doctor.rating.toFixed(1)}</strong>
      <span class="rating">★★★★★</span><br>
      <small>${Math.round(getDoctorVisits(doctor) * 0.6)} đánh giá</small>
    </div>
    <div class="review-bars">${barsHTML}</div>`;

  // Mỗi bác sĩ lấy 3 đánh giá khác nhau: bắt đầu từ vị trí theo id
  // (% 5 = lấy phần dư khi chia 5 -> luôn nằm trong khoảng 0..4)
  let listHTML = "";
  for (let i = 0; i < 3; i++) {
    const review = sampleReviews[(doctor.id + i) % sampleReviews.length];
    listHTML += `
      <li>
        <div class="review-head">
          <strong>${review.name}</strong>
          <small>${review.date}</small>
        </div>
        <p class="rating">${"★".repeat(review.stars)}${"☆".repeat(5 - review.stars)}</p>
        <p>${review.text}</p>
      </li>`;
  }
  document.getElementById("review-list").innerHTML = listHTML;
}


/* ---------- 7. CHUYỂN TAB ---------- */
const profileTabs = document.querySelectorAll(".profile-tab");
const tabPanels = document.querySelectorAll(".tab-panel");

function openTab(tabName) {
  for (const tab of profileTabs) {
    // classList.toggle(tên, điều_kiện): điều kiện đúng thì thêm class, sai thì gỡ
    tab.classList.toggle("active", tab.dataset.tab === tabName);
  }
  for (const panel of tabPanels) {
    panel.classList.toggle("active", panel.id === tabName);
  }
}

for (const tab of profileTabs) {
  tab.addEventListener("click", function () {
    openTab(tab.dataset.tab);
  });
}


/* ---------- 8. CHẠY KHI MỞ TRANG ---------- */
function renderProfilePage(doc) {
  fillBasicInfo(doc);
  fillTreatsAndTimeline(doc);
  fillServiceTable(doc);
  fillSchedule(doc);
  fillReviews(doc);

  // Link có dạng ...#lich-lam-viec -> mở sẵn tab lịch làm việc
  const hashPanel = document.getElementById(window.location.hash.replace("#", ""));
  if (hashPanel !== null && hashPanel.classList.contains("tab-panel")) {
    openTab(hashPanel.id);
  }
}

function showDoctorNotFound() {
  document.getElementById("doctor-profile").innerHTML = `
    <div class="empty-box">
      <i class="fa-solid fa-user-doctor"></i>
      <h3>Không tìm thấy bác sĩ</h3>
      <p>Đường dẫn không đúng hoặc bác sĩ không còn hoạt động.</p>
      ${isDoctorUser
        ? `<a href="ho-so.html#lich-kham" class="btn btn-primary">Về khu làm việc</a>`
        : `<a href="dat-kham.html" class="btn btn-primary">Xem danh sách bác sĩ</a>`}
    </div>`;
}

/* Tài khoản bác sĩ chỉ xem trước hồ sơ của CHÍNH MÌNH ("Hồ sơ của tôi"):
   link mang mã của bác sĩ khác thì chuyển về hồ sơ của mình, vì trang đang ở chế độ xem trước
   (đường dẫn "Hồ sơ của tôi", khung "Chế độ xem trước") sẽ sai với hồ sơ người khác. */
function startProfilePage() {
  if (isDoctorUser) {
    const own = getLoggedInDoctor();
    if (String(profileParams.get("id")) !== String(own.id)) {
      window.location.replace("chi-tiet-bac-si.html?id=" + own.id + window.location.hash);
      return;
    }
    profileDoctor = own;
  } else if (profileDoctor !== null && profileDoctor.draft === true) {
    profileDoctor = null;           // hồ sơ chưa hoàn tất: bệnh nhân chưa xem được
  }

  if (profileDoctor !== null) {
    renderProfilePage(profileDoctor);
    loadBookedSlots(profileDoctor);
  } else {
    showDoctorNotFound();
  }
}

// Vẽ ngay bằng dữ liệu đang có, rồi vẽ lại khi máy chủ trả về danh sách bác sĩ mới nhất
// (phần bác sĩ vừa sửa, bác sĩ mới đăng ký, số lượt khám mới)
if (profileDoctor !== null && isDoctorUser === false && profileDoctor.draft !== true) {
  renderProfilePage(profileDoctor);
}
loadServerDoctors().then(function () {
  profileDoctor = findDoctor(profileParams.get("id"));
  startProfilePage();
});

// Trang để mở qua đêm: sang ngày mới thì vẽ lại bảng lịch để cột Hôm nay chuyển sang ngày mới
onDayChange(function () {
  if (profileDoctor !== null && document.getElementById("schedule-grid") !== null) {
    fillSchedule(profileDoctor);
    loadBookedSlots(profileDoctor);
  }
});
