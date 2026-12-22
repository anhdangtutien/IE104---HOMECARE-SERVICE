

/* ---------- 1. ĐỌC THAM SỐ TRÊN LINK ---------- */
const bookingParams = new URLSearchParams(window.location.search);
let bookingDoctor = findDoctor(bookingParams.get("id"));

// Tài khoản đang đăng nhập (dang-nhap.js lưu). Đăng nhập OTP thì có verified: true + phone
const bookingUser = getCurrentUser();


/* ---------- 2. BIẾN LƯU LỰA CHỌN HIỆN TẠI ---------- */
let selectedServiceId = null;   // VD: "kham-tai-nha"
let selectedDate = null;        // VD: "2026-11-25"
let selectedTime = null;        // VD: "09:00"
let serverBookedSlots = [];     // khung giờ đã có người đặt (từ database), VD: [{ date, time }]


/* ---------- 3. LẤY CÁC PHẦN TỬ HTML ---------- */
const bookingForm = document.getElementById("booking-form");
const serviceOptions = document.getElementById("service-options");
const dateOptions = document.getElementById("date-options");
const slotOptions = document.getElementById("slot-options");
const slotNote = document.getElementById("slot-note");

const patientName = document.getElementById("patient-name");
const patientPhone = document.getElementById("patient-phone");
const patientRelation = document.getElementById("patient-relation");
const patientWard = document.getElementById("patient-ward");
const patientAddress = document.getElementById("patient-address");
const patientNote = document.getElementById("patient-note");
const addressFields = document.querySelectorAll(".address-field");

const symptomSelect = document.getElementById("symptom-select");
const symptomSummary = document.getElementById("symptom-summary");
const symptomCheckboxes = document.querySelectorAll('input[name="symptom"]');
const symptomOther = document.getElementById("symptom-other");


/* ---------- 4. HIỆN / XÓA LỖI ---------- */
function showError(input, errorId, message) {
  if (input !== null) {
    input.classList.add("invalid");
  }
  document.getElementById(errorId).textContent = message;
}

function clearError(input, errorId) {
  if (input !== null) {
    input.classList.remove("invalid");
  }
  document.getElementById(errorId).textContent = "";
}


/* ---------- 5. BÁC SĨ ĐÃ CHỌN ---------- */
function renderDoctorMini(doctor) {
  // Tên, chuyên khoa của bác sĩ tự đăng ký là chữ do người dùng nhập -> escapeHTML để không bị chèn mã HTML
  document.getElementById("doctor-mini").innerHTML = `
    <div class="avatar">${escapeHTML(doctor.letter)}</div>
    <div class="doctor-mini-info">
      <h3>${escapeHTML(doctor.name)}</h3>
      <p>${escapeHTML(doctor.specialty)}</p>
    </div>
    <div class="doctor-mini-links">
      <a href="chi-tiet-bac-si.html?id=${doctor.id}" class="btn btn-outline btn-small">Xem hồ sơ</a>
      <a href="dat-kham.html" class="btn btn-outline btn-small">Đổi bác sĩ</a>
    </div>`;

  document.getElementById("sum-doctor").textContent = doctor.name;
}


/* ---------- 6. CHỌN GÓI DỊCH VỤ ---------- */
function renderServices(doctor) {
  let html = "";
  for (const service of getServices(doctor)) {
    html += `
      <label class="service-option">
        <input type="radio" name="service" value="${service.id}">
        <span>
          <strong>${service.name}</strong>
          <small>${service.desc} · ${service.duration}</small>
          <span class="price">${formatMoney(service.price)}</span>
        </span>
      </label>`;
  }
  serviceOptions.innerHTML = html;

  // Các radio vừa được tạo bằng innerHTML -> lấy ra rồi gắn sự kiện
  const radios = serviceOptions.querySelectorAll("input");
  for (const radio of radios) {
    radio.addEventListener("change", function () {
      selectedServiceId = radio.value;
      clearError(null, "service-error");
      updateAddressFields();
      updateSummary();
    });
  }
}

// Chọn sẵn 1 gói (khi link có &dv=... hoặc quay lại từ trang thanh toán)
function selectService(serviceId) {
  const radios = serviceOptions.querySelectorAll("input");
  for (const radio of radios) {
    if (radio.value === serviceId) {
      radio.checked = true;
      selectedServiceId = serviceId;
    }
  }
}

// Chỉ gói bác sĩ ĐẾN NHÀ mới cần địa chỉ. Tư vấn online, khám tại trung tâm,
// kê thuốc theo đơn -> ẩn 2 ô Phường và Số nhà (theo Figma "Book – Tư vấn online")
function updateAddressFields() {
  const service = findBookableService(bookingDoctor, selectedServiceId);
  const needsAddress = isHomeService(service);

  for (const field of addressFields) {
    field.hidden = needsAddress === false;
  }
}


/* ---------- 7. CHỌN NGÀY ---------- */
// Lịch khám phải đặt trước ít nhất 1 ngày -> ô Hôm nay chỉ để xem, bấm vào thì hiện dòng nhắc này
const TODAY_NOTE = "Lịch khám cần đặt trước ít nhất 1 ngày – vui lòng chọn từ ngày mai.";

function clearTodayNote() {
  if (document.getElementById("time-error").textContent === TODAY_NOTE) {
    clearError(null, "time-error");
  }
}

function renderDates(doctor) {
  dateOptions.innerHTML = "";

  // Ô HÔM NAY đứng đầu dải ngày: trông như các ô ngày khác, chỉ có chữ "Hôm nay" màu xanh để biết
  // hôm nay là ngày nào (tính theo ngày giờ của máy, nên sang ngày mới thì ô này tự chuyển theo).
  // Dùng class riêng "date-today", không có data-date -> không bao giờ trở thành ngày được chọn
  const today = addDays(0);
  const todayButton = document.createElement("button");
  todayButton.type = "button";
  todayButton.className = "date-today";
  todayButton.title = "Hôm nay – lịch khám cần đặt trước ít nhất 1 ngày";
  todayButton.setAttribute("aria-disabled", "true");
  todayButton.innerHTML = `<span class="date-today-label">Hôm nay</span><strong>${today.getDate()}</strong>Tháng ${today.getMonth() + 1}`;
  todayButton.addEventListener("click", function () {
    showError(null, "time-error", TODAY_NOTE);
  });
  dateOptions.appendChild(todayButton);

  for (const date of getNextDays()) {
    // Tạo nút bằng createElement để gắn sự kiện trực tiếp
    const button = document.createElement("button");
    button.type = "button";
    button.className = "date-option";
    button.dataset.date = toDateKey(date);
    button.innerHTML = `${WEEKDAY_NAMES[date.getDay()]}<strong>${date.getDate()}</strong>Tháng ${date.getMonth() + 1}`;

    if (isWorkingDay(doctor, date) === false) {
      button.disabled = true;
      button.title = "Bác sĩ nghỉ ngày này";
    }

    button.addEventListener("click", function () {
      selectDate(button.dataset.date);
    });

    dateOptions.appendChild(button);
  }
}

function selectDate(dateKey) {
  selectedDate = dateKey;
  selectedTime = null;          // đổi ngày thì phải chọn lại giờ
  clearTodayNote();             // đã chọn một ngày hợp lệ -> bỏ dòng nhắc của ô Hôm nay

  const buttons = dateOptions.querySelectorAll(".date-option");
  for (const button of buttons) {
    button.classList.toggle("active", button.dataset.date === dateKey);
  }

  renderSlots();
  updateSummary();
}


/* ---------- 8. CHỌN GIỜ ---------- */
function renderSlots() {
  slotOptions.innerHTML = "";

  if (selectedDate === null) {
    slotOptions.innerHTML = `<p class="slot-empty">Vui lòng chọn ngày trước.</p>`;
    slotNote.hidden = true;
    return;
  }
  // Đã chọn ngày -> hiện dòng giải thích giờ bị gạch ngang (theo Figma)
  slotNote.hidden = false;

  getTimeSlots(bookingDoctor).forEach(function (time, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "slot-option";
    button.textContent = time;

    if (isSlotBooked(bookingDoctor, selectedDate, index) || isServerBooked(selectedDate, time)) {
      button.disabled = true;
      button.title = "Đã có người đặt";
    }

    if (time === selectedTime) {
      button.classList.add("active");
    }

    button.addEventListener("click", function () {
      selectedTime = time;

      const allSlots = slotOptions.querySelectorAll(".slot-option");
      for (const slot of allSlots) {
        slot.classList.remove("active");
      }
      button.classList.add("active");

      clearError(null, "time-error");
      updateSummary();
    });

    slotOptions.appendChild(button);
  });
}


function isFreeSlot(dateKey, time) {
  const index = getTimeSlots(bookingDoctor).indexOf(time);   
  return index !== -1 && isSlotBooked(bookingDoctor, dateKey, index) === false &&
    isServerBooked(dateKey, time) === false;
}

// AI prompt: "Tạo database lưu thông tin đặt lịch khám" – khung giờ đã có người đặt thật
// (lưu trong database) cũng bị khóa, ngoài các khung giả lập bằng isSlotBooked() ở du-lieu.js
function isServerBooked(dateKey, time) {
  return serverBookedSlots.some(function (slot) {
    return slot.date === dateKey && slot.time === time;
  });
}

async function loadServerSlots() {
  try {
    const data = await callApi("/api/bookings?doctorId=" + bookingDoctor.id + "&slots=1");
    serverBookedSlots = data.slots;

    // Giờ đang chọn vừa bị người khác đặt -> bỏ chọn
    if (selectedDate !== null && selectedTime !== null && isServerBooked(selectedDate, selectedTime)) {
      selectedTime = null;
      updateSummary();
    }
    renderSlots();
  } catch (error) {
   
  }
}


function preselectDateTime(dateKey, time) {
 
  if (dateKey === null || /^\d{4}-\d{2}-\d{2}$/.test(dateKey) === false) {
    return;
  }

  const dateButton = dateOptions.querySelector(`[data-date="${dateKey}"]`);
  if (dateButton === null || dateButton.disabled) {
    return;
  }

  selectDate(dateKey);
  if (time !== null && isFreeSlot(dateKey, time)) {
    selectedTime = time;
    renderSlots();
  }
}


/* ---------- 9. KHUNG TÓM TẮT + TÍNH TIỀN ---------- */
function updateSummary() {
  const service = findBookableService(bookingDoctor, selectedServiceId);

  let servicePrice = 0;
  let travelFee = 0;
  let serviceText = "Chưa chọn";
  let placeText = "Khám tại nhà";

  if (service !== null) {
    servicePrice = service.price;
    serviceText = service.name;
    placeText = PLACE_NAMES[service.place] || PLACE_NAMES.home;
    // Phí di chuyển chỉ tính khi bác sĩ đến nhà
    if (isHomeService(service)) {
      travelFee = TRAVEL_FEE;
    }
  }

  let timeText = "Chưa chọn";
  if (selectedDate !== null && selectedTime !== null) {
    timeText = selectedTime + " · " + formatDate(selectedDate);
  } else if (selectedDate !== null) {
    timeText = formatDate(selectedDate) + " (chưa chọn giờ)";
  }

  document.getElementById("sum-service").textContent = serviceText;
  document.getElementById("sum-time").textContent = timeText;
  document.getElementById("sum-place").textContent = placeText;
  document.getElementById("sum-price").textContent = formatMoney(servicePrice);
  document.getElementById("sum-travel").textContent = formatMoney(travelFee);
  document.getElementById("sum-total").textContent = formatMoney(servicePrice + travelFee);
}


/* ---------- 10. KIỂM TRA FORM ----------
   Trả về phần tử lỗi ĐẦU TIÊN (để cuộn tới), không có lỗi thì trả về null */
function validateBooking() {
  let firstError = null;

  // Ghi nhớ lỗi đầu tiên
  function markError(element) {
    if (firstError === null) {
      firstError = element;
    }
  }

  if (selectedServiceId === null) {
    showError(null, "service-error", "Vui lòng chọn một gói dịch vụ");
    markError(serviceOptions);
  }

  if (selectedDate === null || selectedTime === null) {
    showError(null, "time-error", "Vui lòng chọn ngày và khung giờ khám");
    markError(dateOptions);
  } else {
    clearTodayNote();           // ngày giờ đã hợp lệ -> không để lại dòng nhắc của ô Hôm nay
  }

  if (patientName.value.trim().length < 2) {
    showError(patientName, "patient-name-error", "Vui lòng nhập họ tên người được khám");
    markError(patientName);
  }

  // SĐT liên hệ khác: KHÔNG bắt buộc (đã có SĐT đăng nhập),
  // nhưng nếu có nhập thì phải đúng 10 hoặc 11 chữ số
  const phone = patientPhone.value.trim();
  if (phone !== "" && /^\d{10,11}$/.test(phone) === false) {
    showError(patientPhone, "patient-phone-error", "Số điện thoại phải gồm đúng 10 hoặc 11 chữ số");
    markError(patientPhone);
  }

  
  if (getSelectedSymptoms().includes("Khác") && symptomOther.value.trim() === "") {
    showError(symptomOther, "symptom-error", "Vui lòng mô tả triệu chứng khác");
    markError(symptomOther);
  }

  // Chỉ kiểm tra địa chỉ khi ô địa chỉ đang hiện (không phải tư vấn video)
  if (patientWard.closest(".address-field").hidden === false) {
    if (patientWard.value === "") {
      showError(patientWard, "patient-ward-error", "Vui lòng chọn phường");
      markError(patientWard);
    }
    // Số nhà, tên đường: điền gì cũng được (mỗi nơi ghi địa chỉ một kiểu), chỉ không được để trống
    if (patientAddress.value.trim() === "") {
      showError(patientAddress, "patient-address-error", "Vui lòng nhập số nhà, tên đường");
      markError(patientAddress);
    }
  }

  return firstError;
}


const fieldsToWatch = [
  [patientName, "patient-name-error"],
  [patientPhone, "patient-phone-error"],
  [patientWard, "patient-ward-error"],
  [patientAddress, "patient-address-error"],
  [symptomOther, "symptom-error"]
];


patientPhone.addEventListener("input", function () {
  patientPhone.value = patientPhone.value.replace(/\D/g, "");
});

for (const pair of fieldsToWatch) {
  const input = pair[0];
  const errorId = pair[1];
  input.addEventListener("input", function () {
    clearError(input, errorId);
  });
}


/* ---------- 10b. TRIỆU CHỨNG (DANH SÁCH XỔ XUỐNG CÓ Ô TÍCH) ----------
   AI prompt: "Triệu chứng: dạng danh sách xổ xuống có ô vuông để tích chọn,
   kèm mục 'Khác' (Other) để tự nhập" – mục này được viết với sự hỗ trợ của AI. */

// Mảng các triệu chứng đang được tích, VD: ["Sốt", "Ho", "Khác"]
function getSelectedSymptoms() {
  const selected = [];
  for (const checkbox of symptomCheckboxes) {
    if (checkbox.checked) {
      selected.push(checkbox.value);
    }
  }
  return selected;
}


function updateSymptoms() {
  const selected = getSelectedSymptoms();

  if (selected.length === 0) {
    symptomSummary.textContent = "-- Chọn triệu chứng --";
    symptomSummary.classList.remove("has-value");
  } else {
    symptomSummary.textContent = selected.join(", ");
    symptomSummary.classList.add("has-value");
  }

  const hasOther = selected.includes("Khác");
  symptomOther.hidden = hasOther === false;
  if (hasOther === false) {
    clearError(symptomOther, "symptom-error");
  }
}

for (const checkbox of symptomCheckboxes) {
  checkbox.addEventListener("change", function () {
    updateSymptoms();
    
    if (checkbox.value === "Khác" && checkbox.checked) {
      symptomOther.focus();
    }
  });
}


document.addEventListener("click", function (event) {
  if (symptomSelect.open && symptomSelect.contains(event.target) === false) {
    symptomSelect.open = false;
  }
});

symptomSelect.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    symptomSelect.open = false;
    symptomSelect.querySelector("summary").focus();
  }
});


function restoreSymptoms(symptoms, otherText) {
  for (const checkbox of symptomCheckboxes) {
    checkbox.checked = symptoms.includes(checkbox.value);
  }
  symptomOther.value = otherText || "";
  updateSymptoms();
}


/* ---------- 11. BẤM "TIẾP TỤC THANH TOÁN" ---------- */
bookingForm.addEventListener("submit", function (event) {
  event.preventDefault();

  if (bookingUser !== null && bookingUser.role === "bac-si") {
    return;
  }

  const firstError = validateBooking();
  if (firstError !== null) {
    firstError.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const service = findBookableService(bookingDoctor, selectedServiceId);
  const isOnline = isHomeService(service) === false;      // không đến nhà -> không cần địa chỉ

  
  const pendingBooking = {
    doctorId: bookingDoctor.id,
    serviceId: service.id,
    date: selectedDate,
    time: selectedTime,
    patientName: patientName.value.trim(),
    accountPhone: bookingUser.phone,            // SĐT đăng nhập
    contactPhone: patientPhone.value.trim(),    // SĐT khác, có thể để trống
    relation: patientRelation.value,
    symptoms: getSelectedSymptoms(),
    symptomOther: getSelectedSymptoms().includes("Khác") ? symptomOther.value.trim() : "",
    ward: isOnline ? "" : patientWard.value,
    street: isOnline ? "" : patientAddress.value.trim(),
    note: patientNote.value.trim(),
    servicePrice: service.price,
    travelFee: isOnline ? 0 : TRAVEL_FEE
  };

  writeStorage("homecare_pending", pendingBooking);
  window.location.href = "thanh-toan.html";
});


/* ---------- 12. ĐIỀN SẴN DỮ LIỆU CŨ ----------
   Ưu tiên: đơn tạm (khi bấm "Sửa" ở trang thanh toán) -> hồ sơ đã lưu -> để trống */
function fillSavedData() {
  const bookingPhone = bookingUser ? (bookingUser.phone || bookingUser.username) : "";
  // Đơn tạm của TÀI KHOẢN KHÁC dùng chung trình duyệt thì không dùng (tránh điền nhầm thông tin người khác)
  let pending = readStorage("homecare_pending", null);
  if (pending !== null && pending.accountPhone !== bookingPhone) {
    pending = null;
  }
  const profileKey = bookingPhone ? "homecare_profile_" + bookingPhone : "homecare_profile";
  let profile = readStorage(profileKey, null);
  if (!profile || (profile.phone && profile.phone !== bookingPhone)) {
    profile = readStorage("homecare_profile", null);
    if (profile && profile.phone && profile.phone !== bookingPhone) {
      profile = null;
    }
  }

  let source = null;
  if (pending !== null && pending.doctorId === bookingDoctor.id) {
    source = pending;
    selectService(pending.serviceId);
    preselectDateTime(pending.date, pending.time);
  } else if (profile !== null) {
   
    source = { patientName: profile.name, ward: profile.ward, street: profile.street };
  }

  if (source !== null) {
    patientName.value = source.patientName || "";   
    patientPhone.value = source.contactPhone || "";
    if (Array.isArray(source.symptoms)) {
      restoreSymptoms(source.symptoms, source.symptomOther);
    }
    patientWard.value = source.ward || "";
    patientAddress.value = source.street || "";
    if (source.relation) {
      patientRelation.value = source.relation;
    }
    if (source.note) {
      patientNote.value = source.note;
    }
  }
}


/* ---------- 13. CHẠY KHI MỞ TRANG ---------- */
// Khóa chức năng đặt lịch nếu đang đăng nhập bằng tài khoản bác sĩ
function initBookingPage(doctor) {
  bookingDoctor = doctor;
  renderDoctorMini(bookingDoctor);
  renderServices(bookingDoctor);
  renderDates(bookingDoctor);
  renderSlots();

  document.getElementById("account-note").innerHTML = `
    <i class="fa-solid fa-circle-check"></i>
    <span>Đặt lịch bằng tài khoản <strong>${escapeHTML(bookingUser.phone)}</strong> –
    HomeCare sẽ gọi xác nhận qua số này.</span>`;

  selectService(getServices(bookingDoctor)[0].id);
  fillSavedData();

  // Link cũ còn dùng mã "tu-van-video" -> nay là gói "tu-van-online"
  let serviceFromLink = bookingParams.get("dv");
  if (serviceFromLink === "tu-van-video") {
    serviceFromLink = "tu-van-online";
  }
  if (findBookableService(bookingDoctor, serviceFromLink) !== null) {
    selectService(serviceFromLink);
  }

  preselectDateTime(bookingParams.get("ngay"), bookingParams.get("gio"));

  const noteFromLink = bookingParams.get("ghi-chu");
  if (noteFromLink !== null) {
    patientNote.value = noteFromLink;
  }

  updateAddressFields();
  updateSummary();
  loadServerSlots();

  // Trang để mở qua đêm: sang ngày mới thì vẽ lại dải ngày để ô Hôm nay chuyển sang ngày mới.
  // Ngày giờ đang chọn nếu vẫn còn đặt được thì giữ nguyên, nếu đã thành "hôm nay" thì bỏ chọn
  onDayChange(function () {
    const keptDate = selectedDate;
    const keptTime = selectedTime;
    selectedDate = null;
    selectedTime = null;
    renderDates(bookingDoctor);
    preselectDateTime(keptDate, keptTime);
    renderSlots();
    updateSummary();
    loadServerSlots();
  });
}

function showNoDoctorSelected() {
  document.getElementById("booking-area").innerHTML = `
    <div class="empty-box">
      <i class="fa-solid fa-user-doctor"></i>
      <h3>Bạn chưa chọn bác sĩ</h3>
      <p>Hãy chọn một bác sĩ hoặc điều dưỡng trước khi đặt lịch.</p>
      <a href="dat-kham.html" class="btn btn-primary">Chọn bác sĩ</a>
    </div>`;
}

if (bookingUser !== null && bookingUser.role === "bac-si") {
  document.getElementById("booking-area").innerHTML = `
    <div class="empty-box">
      <i class="fa-solid fa-user-doctor"></i>
      <h3>Tài khoản bác sĩ không sử dụng chức năng đặt lịch</h3>
      <p>Bạn đang đăng nhập bằng tài khoản bác sĩ. Hãy vào trang quản lý để xem và xác nhận lịch hẹn của bệnh nhân, hoặc đăng xuất để dùng tài khoản khách hàng.</p>
      <a href="ho-so.html#lich-kham" class="btn btn-primary">
        <i class="fa-solid fa-stethoscope"></i> Lịch hẹn bệnh nhân
      </a>
    </div>`;
} else if (isVerifiedUser(bookingUser) === false) {
  const notLoggedIn = bookingUser === null;
  document.getElementById("booking-area").innerHTML = `
    <div class="empty-box">
      <i class="fa-solid fa-mobile-screen-button"></i>
      <h3>${notLoggedIn ? "Vui lòng đăng nhập để đặt lịch khám" : "Cần xác thực số điện thoại"}</h3>
      <p>${notLoggedIn
        ? "Bạn cần đăng nhập bằng số điện thoại (nhận mã OTP) trước khi đặt lịch."
        : "Tài khoản đăng nhập bằng mật khẩu chưa xác thực số điện thoại. Vui lòng đăng nhập bằng số điện thoại + mã OTP để đặt lịch."}</p>
      <a href="${getLoginLink(notLoggedIn ? "dat-lich" : "otp")}" class="btn btn-primary">
        <i class="fa-solid fa-right-to-bracket"></i> Đăng nhập bằng số điện thoại
      </a>
    </div>`;
} else if (bookingParams.get("id") !== null) {
  const cachedDoctor = findDoctor(bookingParams.get("id"));
  // draft: hồ sơ bác sĩ chưa hoàn tất, chưa nhận đặt lịch
  if (cachedDoctor !== null && cachedDoctor.draft !== true) {
    // Dựng trang NGAY bằng dữ liệu đang có; giá khám / lịch làm việc vừa đổi trên máy chủ
    // thì trang tự tải lại 1 lần (xem reloadIfDoctorChanged ở js/du-lieu.js)
    initBookingPage(cachedDoctor);
    reloadIfDoctorChanged(cachedDoctor.id);
  } else {
    // Trình duyệt chưa biết bác sĩ này (VD: bác sĩ mới đăng ký) -> chờ danh sách từ máy chủ
    loadServerDoctors().then(function () {
      const found = findDoctor(bookingParams.get("id"));
      if (found !== null && found.draft !== true) {
        initBookingPage(found);
      } else {
        showNoDoctorSelected();
      }
    });
  }
} else {
  showNoDoctorSelected();
}
