/* =========================================================
   THANH-TOAN.JS - TRANG THANH TOÁN & XÁC NHẬN
   Người phụ trách: THÀNH VIÊN 2
   Cần nạp js/du-lieu.js và js/api.js trước file này.

   Chức năng:
   1. Đọc đơn tạm (do dat-lich.js lưu) và hiện thông tin lịch hẹn
   2. Đổi phương thức thanh toán -> hiện hướng dẫn tương ứng
   3. Áp dụng mã giảm giá, tính lại tổng tiền
   4. Xác nhận: gửi lịch hẹn lên máy chủ để LƯU VÀO DATABASE
      (máy chủ tạo mã lịch hẹn, tự tính lại tiền, kiểm tra trùng giờ)
   5. Chọn VNPay: chuyển sang cổng thanh toán sandbox, xong quay về trang này
      (thanh-toan.html?ma=HC123456&ket-qua=thanh-cong | that-bai)
   6. Hiện màn hình thành công / thanh toán thất bại
   ========================================================= */


/* ---------- 1. ĐỌC ĐƠN TẠM ---------- */
const payUser = getCurrentUser();
const isDoctorUser = payUser !== null && payUser.role === "bac-si";
// Đơn tạm phải là của CHÍNH tài khoản đang đăng nhập. Đơn của tài khoản khác dùng chung
// trình duyệt (hoặc đơn làm dở trước khi đăng xuất) thì coi như chưa có đơn
let pendingBooking = readStorage("homecare_pending", null);
if (pendingBooking !== null && (payUser === null || pendingBooking.accountPhone !== payUser.phone)) {
  pendingBooking = null;
}

let payDoctor = null;
let payService = null;

// Tìm bác sĩ + gói dịch vụ của đơn tạm, và lấy lại giá mới nhất
// (bác sĩ có thể vừa đổi giá khám sau khi khách chọn xong ở trang đặt lịch)
function resolvePending() {
  payDoctor = null;
  payService = null;
  if (pendingBooking === null) {
    return;
  }
  const doctor = findDoctor(pendingBooking.doctorId);
  if (doctor === null || doctor.draft === true) {
    return;
  }
  payDoctor = doctor;
  // Chỉ nhận các gói đang mở đặt lịch. Đơn tạm còn giữ gói cũ đã ngừng -> coi như chưa có đơn
  payService = findBookableService(payDoctor, pendingBooking.serviceId);
  if (payService !== null) {
    pendingBooking.servicePrice = payService.price;
    pendingBooking.travelFee = isHomeService(payService) ? TRAVEL_FEE : 0;
  }
}

const pageParams = new URLSearchParams(window.location.search);
const returnCode = pageParams.get("ma");
const returnResult = pageParams.get("ket-qua");

const PAYMENT_NAMES = {
  cash: "Tiền mặt khi khám xong",
  bank: "Chuyển khoản ngân hàng",
  momo: "Ví MoMo",
  vnpay: "VNPay (sandbox)"
};

let appliedPromo = null;


/* ---------- 2. LẤY CÁC PHẦN TỬ HTML ---------- */
const paymentForm = document.getElementById("payment-form");
const payDetail = document.getElementById("pay-detail");
const promoInput = document.getElementById("promo-input");
const promoButton = document.getElementById("promo-button");
const promoMessage = document.getElementById("promo-message");
const promoHint = document.getElementById("promo-hint");
const agreeCheckbox = document.getElementById("agree-checkbox");
const agreeError = document.getElementById("agree-error");
const confirmButton = document.getElementById("confirm-button");
const submitError = document.getElementById("submit-error");
const retryButton = document.getElementById("retry-payment");


/* ---------- 3. CÁC HÀM TÍNH TOÁN ---------- */

function getPaymentMethod() {
  return document.querySelector('input[name="payment"]:checked').value;
}

function getFullAddress(booking) {
  // Gói không đến nhà (tư vấn online, khám tại trung tâm, kê thuốc): hiện hình thức khám thay địa chỉ
  if (isHomeService(payService) === false) {
    return PLACE_DETAILS[payService.place];
  }
  return booking.street + ", " + booking.ward + ", TP. Thủ Đức";
}

// Tính tất cả các khoản tiền, trả về 1 object
// (máy chủ cũng tính lại y hệt trong api/_lib/catalog.js, không tin số tiền trình duyệt gửi)
function calculateMoney() {
  const subtotal = pendingBooking.servicePrice + pendingBooking.travelFee;
  let discount = 0;

  if (appliedPromo === "HOMECARE10") {
    discount = Math.min(Math.round(pendingBooking.servicePrice * 0.1), 50000);
  } else if (appliedPromo === "THAYLUANDEPTRAI") {
    // Giảm đúng 10% phí dịch vụ, không giới hạn số tiền giảm
    discount = Math.round(pendingBooking.servicePrice * 0.1);
  } else if (appliedPromo === "GIAM50K") {
    discount = 50000;
  }

  if (getPaymentMethod() === "momo") {
    discount += Math.min(Math.round(pendingBooking.servicePrice * 0.05), 20000);
  }

  return {
    subtotal: subtotal,
    discount: discount,
    total: subtotal - discount
  };
}

function getSymptomText(symptoms, otherText) {
  const list = (symptoms || []).filter(function (item) { return item !== "Khác"; });
  if (otherText) {
    list.push(otherText);
  }
  return list.join(", ");
}


/* ---------- 4. HIỆN THÔNG TIN LỊCH HẸN ---------- */
function renderAppointmentInfo() {
  document.getElementById("edit-link").href = "dat-lich.html?id=" + payDoctor.id;

  // Chữ do người dùng gõ (tên, địa chỉ, ghi chú) phải qua escapeHTML trước khi đưa vào innerHTML
  let extraRows = "";
  if (pendingBooking.contactPhone) {
    extraRows += `<dt>SĐT liên hệ khác</dt><dd>${escapeHTML(pendingBooking.contactPhone)}</dd>`;
  }
  const symptomText = getSymptomText(pendingBooking.symptoms, pendingBooking.symptomOther);
  if (symptomText !== "") {
    extraRows += `<dt>Triệu chứng</dt><dd>${escapeHTML(symptomText)}</dd>`;
  }
  if (pendingBooking.note) {
    extraRows += `<dt>Ghi chú</dt><dd>${escapeHTML(pendingBooking.note)}</dd>`;
  }

  document.getElementById("appointment-info").innerHTML = `
    <div class="info-doctor">
      <div class="avatar">${escapeHTML(payDoctor.letter)}</div>
      <div>
        <strong>${escapeHTML(payDoctor.name)}</strong>
        <small>${escapeHTML(payDoctor.specialty)}</small>
      </div>
    </div>
    <dl class="info-list">
      <dt>Dịch vụ</dt><dd>${payService.name}</dd>
      <dt>Thời gian</dt><dd>${pendingBooking.time} · ${formatDate(pendingBooking.date)}</dd>
      <dt>${isHomeService(payService) ? "Địa điểm" : "Hình thức"}</dt><dd>${escapeHTML(getFullAddress(pendingBooking))}</dd>
      <dt>Người được khám</dt><dd>${escapeHTML(pendingBooking.patientName)} (${escapeHTML(pendingBooking.relation)})</dd>
      <dt>Tài khoản đặt lịch</dt><dd>${escapeHTML(pendingBooking.accountPhone || "")}</dd>
      ${extraRows}
    </dl>`;
}


/* ---------- 5. CẬP NHẬT TIỀN Ở CỘT PHẢI ---------- */
function updateMoney() {
  const money = calculateMoney();
  document.getElementById("pay-price").textContent = formatMoney(pendingBooking.servicePrice);
  document.getElementById("pay-travel").textContent = formatMoney(pendingBooking.travelFee);
  document.getElementById("pay-discount").textContent = "-" + formatMoney(money.discount);
  document.getElementById("pay-total").textContent = formatMoney(money.total);
}


/* ---------- 6. HƯỚNG DẪN THEO PHƯƠNG THỨC THANH TOÁN ---------- */
function renderPayDetail() {
  const method = getPaymentMethod();
  const total = formatMoney(calculateMoney().total);

  if (method === "bank") {
    payDetail.innerHTML = `
      <div class="qr-box"><i class="fa-solid fa-qrcode"></i></div>
      <div>
        <p><strong>Ngân hàng:</strong> Vietcombank – CN Thủ Đức</p>
        <p><strong>Số tài khoản:</strong> 1023 4567 89</p>
        <p><strong>Chủ tài khoản:</strong> CONG TY HOMECARE</p>
        <p><strong>Số tiền:</strong> ${total}</p>
        <p><strong>Nội dung:</strong> mã lịch hẹn (hiện sau khi xác nhận)</p>
      </div>`;
  } else if (method === "momo") {
    payDetail.innerHTML = `
      <div class="qr-box"><i class="fa-solid fa-qrcode"></i></div>
      <p>Mở ứng dụng MoMo, quét mã QR để thanh toán <strong>${total}</strong>.
         Ưu đãi giảm 5% đã được trừ vào tổng tiền.</p>`;
  } else if (method === "vnpay") {
    // AI prompt: "Tích hợp cổng thanh toán ở chế độ test (sandbox)"
    payDetail.innerHTML = `
      <div>
        <p class="pay-note"><i class="fa-solid fa-circle-info"></i>
           <span>Sau khi xác nhận, bạn được chuyển sang <strong>cổng VNPay (môi trường thử nghiệm)</strong>
           để thanh toán <strong>${total}</strong>. Không trừ tiền thật.</span></p>
        <div class="test-card">
          <strong>Thẻ test của VNPay:</strong> ngân hàng NCB · số thẻ <code>9704198526191432198</code> ·
          tên <code>NGUYEN VAN A</code> · ngày phát hành <code>07/15</code> · OTP <code>123456</code>
        </div>
      </div>`;
  } else {
    payDetail.innerHTML = `
      <p class="pay-note"><i class="fa-solid fa-circle-info"></i>
         <span>Vui lòng chuẩn bị <strong>${total}</strong> để thanh toán cho bác sĩ sau khi khám xong.
         Bác sĩ sẽ gửi hóa đơn điện tử qua SMS.</span></p>`;
  }
}

const paymentRadios = document.querySelectorAll('input[name="payment"]');
for (const radio of paymentRadios) {
  radio.addEventListener("change", function () {
    submitError.textContent = "";
    updateMoney();
    renderPayDetail();
  });
}


/* ---------- 7. MÃ GIẢM GIÁ ---------- */
function showPromoMessage(text, isOk) {
  promoMessage.textContent = text;
  promoMessage.classList.toggle("ok", isOk);
  promoMessage.classList.toggle("fail", isOk === false);
}

promoButton.addEventListener("click", function () {
  const code = promoInput.value.trim().toUpperCase();
  const subtotal = pendingBooking.servicePrice + pendingBooking.travelFee;

  // Chưa gõ mã mà bấm "Áp dụng" (theo Figma "Payment – Chưa nhập mã giảm giá"):
  // dòng báo lỗi kèm luôn mã dùng thử nên tạm ẩn dòng gợi ý bên dưới cho khỏi lặp
  if (code === "") {
    showPromoMessage("Vui lòng nhập mã giảm giá trước khi bấm Áp dụng. Mã dùng thử: HOMECARE10, GIAM50K.", false);
    promoHint.hidden = true;
    promoInput.focus();
    return;
  }
  promoHint.hidden = false;

  if (code === "HOMECARE10") {
    appliedPromo = code;
    showPromoMessage("Đã áp dụng mã HOMECARE10: giảm 10% phí dịch vụ", true);
  } else if (code === "THAYLUANDEPTRAI") {
    appliedPromo = code;
    showPromoMessage("Đã áp dụng mã THAYLUANDEPTRAI: giảm 10% phí dịch vụ", true);
  } else if (code === "GIAM50K") {
    if (subtotal < 300000) {
      appliedPromo = null;
      showPromoMessage("Mã GIAM50K chỉ dùng cho đơn từ 300.000đ", false);
    } else {
      appliedPromo = code;
      showPromoMessage("Đã áp dụng mã GIAM50K: giảm 50.000đ", true);
    }
  } else {
    appliedPromo = null;
    showPromoMessage("Mã giảm giá không tồn tại hoặc đã hết hạn", false);
  }

  updateMoney();
  renderPayDetail();
});

promoInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    event.preventDefault();
    promoButton.click();
  }
});


/* =========================================================
   AI prompt: "Tạo database lưu thông tin đặt lịch khám; tích hợp cổng
   thanh toán ở chế độ test (sandbox)" – mục 8 -> 10 bên dưới được viết
   với sự hỗ trợ của AI.
   ========================================================= */

/* ---------- 8. XÁC NHẬN ĐẶT LỊCH -> LƯU VÀO DATABASE ---------- */
agreeCheckbox.addEventListener("change", function () {
  agreeError.textContent = "";
});

function setConfirmLoading(isLoading, text) {
  confirmButton.disabled = isLoading;
  confirmButton.innerHTML = isLoading
    ? `<i class="fa-solid fa-spinner fa-spin"></i> ${text}`
    : `<i class="fa-solid fa-lock"></i> Xác nhận đặt lịch`;
}

function saveLocalCopy(booking) {
  const appointments = getAppointments().filter(function (item) { return item.code !== booking.code; });
  appointments.unshift(bookingToAppointment(booking));
  saveAppointments(appointments);
}

async function goToVnpay(code) {
  const result = await callApi("/api/payment", { method: "POST", body: { code: code } });
  window.location.href = result.url;
}

paymentForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (isDoctorUser) {
    return;
  }
  submitError.textContent = "";

  if (agreeCheckbox.checked === false) {
    agreeError.textContent = "Bạn cần đồng ý với điều khoản trước khi đặt lịch";
    return;
  }

  setConfirmLoading(true, "Đang lưu lịch hẹn...");

  // Bấm rất sớm, khi danh sách bác sĩ mới nhất chưa về: chờ nó về trước (tối đa 4 giây). Nếu giá khám vừa đổi
  // thì trang đang tự tải lại để hiện số tiền mới (reloadIfDoctorChanged) -> không gửi đơn với số tiền cũ trên màn hình.
  // Bình thường danh sách đã về từ trước khi người dùng kịp tích ô đồng ý nên không phải chờ gì.
  await Promise.race([
    loadServerDoctors(),
    new Promise(function (resolve) { setTimeout(resolve, 4000); })
  ]);
  if (isPageReloading) {
    return;
  }

  // 8.1. Gửi lịch hẹn lên máy chủ (KHÔNG gửi số tiền: máy chủ tự tính)
  let booking;
  try {
    const result = await callApi("/api/bookings", {
      method: "POST",
      body: {
        doctorId: pendingBooking.doctorId,
        serviceId: pendingBooking.serviceId,
        date: pendingBooking.date,
        time: pendingBooking.time,
        patientName: pendingBooking.patientName,
        relation: pendingBooking.relation,
        contactPhone: pendingBooking.contactPhone || "",
        symptoms: pendingBooking.symptoms || [],
        symptomOther: pendingBooking.symptomOther || "",
        ward: pendingBooking.ward,
        street: pendingBooking.street,
        note: pendingBooking.note,
        promoCode: appliedPromo || "",
        paymentMethod: getPaymentMethod()
      }
    });
    booking = result.booking;
  } catch (error) {
    setConfirmLoading(false);

    // 401: chưa đăng nhập / phiên hết hạn -> sang trang đăng nhập rồi quay lại đây (đơn tạm vẫn còn)
    if (error.status === 401) {
      window.location.href = "dang-nhap.html?next=thanh-toan.html&ly-do=het-phien";
      return;
    }
    submitError.textContent = error.message;
    return;
  }

  removeStorage("homecare_pending");
  saveLocalCopy(booking);

  // 8.3. VNPay: chuyển sang cổng thanh toán. Cách khác: hiện màn hình thành công luôn
  if (booking.paymentMethod === "vnpay") {
    setConfirmLoading(true, "Đang chuyển sang VNPay...");
    try {
      await goToVnpay(booking.code);
    } catch (error) {
      showResult(booking, error.message);
    }
    return;
  }

  showResult(booking, null);
});


/* ---------- 9. MÀN HÌNH KẾT QUẢ ----------
   failMessage = null -> đặt lịch thành công; có chữ -> thanh toán VNPay chưa thành công */
function showResult(booking, failMessage) {
  document.getElementById("payment-area").hidden = true;
  document.getElementById("success-view").hidden = false;

  const stepItems = document.querySelectorAll("#steps li");
  stepItems[1].className = "done";
  stepItems[1].querySelector(".step-number").innerHTML = `<i class="fa-solid fa-check"></i>`;
  stepItems[2].className = "current";

  if (failMessage !== null) {
    document.getElementById("success-icon").classList.add("failed");
    document.getElementById("success-icon").innerHTML = `<i class="fa-solid fa-exclamation"></i>`;
    document.getElementById("success-title").textContent = "Lịch hẹn đã được lưu, chưa thanh toán";
    document.getElementById("success-sub").textContent = failMessage;
    retryButton.hidden = false;
    retryButton.onclick = async function () {
      retryButton.disabled = true;
      try {
        await goToVnpay(booking.code);
      } catch (error) {
        retryButton.disabled = false;
        document.getElementById("success-sub").textContent = error.message;
      }
    };
  }

  let paymentText = formatMoney(booking.total) + " – " + booking.paymentName;
  if (booking.paymentMethod === "vnpay") {
    paymentText += " (" + booking.paymentStatusName + ")";
  }

  let symptomRow = "";
  const symptomText = getSymptomText(booking.symptoms, booking.symptomOther);
  if (symptomText !== "") {
    symptomRow = `<dt>Triệu chứng</dt><dd>${escapeHTML(symptomText)}</dd>`;
  }

  document.getElementById("success-code").textContent = booking.code;
  document.getElementById("success-list").innerHTML = `
    <dt>Bác sĩ</dt><dd>${escapeHTML(booking.doctorName)}</dd>
    <dt>Dịch vụ</dt><dd>${escapeHTML(booking.serviceName)}</dd>
    <dt>Thời gian</dt><dd>${booking.time} · ${formatDate(booking.date)}</dd>
    <dt>${booking.isOnline ? "Hình thức" : "Địa điểm"}</dt><dd>${escapeHTML(booking.address)}</dd>
    ${symptomRow}
    <dt>Thanh toán</dt><dd>${escapeHTML(paymentText)}</dd>`;

  window.scrollTo({ top: 0, behavior: "smooth" });
}


/* ---------- 10. QUAY VỀ TỪ VNPAY ----------
   api/vnpay-return.js đã kiểm tra chữ ký và cập nhật database,
   trang này chỉ đọc lại lịch hẹn để hiển thị */
async function showVnpayReturn() {
  const paymentArea = document.getElementById("payment-area");
  paymentArea.innerHTML = `
    <div class="empty-box">
      <i class="fa-solid fa-spinner fa-spin"></i>
      <h3>Đang kiểm tra kết quả thanh toán...</h3>
    </div>`;

  try {
    const result = await callApi("/api/bookings?code=" + encodeURIComponent(returnCode));
    const booking = result.booking;
    saveLocalCopy(booking);

    if (booking.paymentStatus === "da-thanh-toan") {
      showResult(booking, null);
    } else {
      showResult(booking, "Thanh toán VNPay chưa thành công hoặc đã bị hủy. Bạn có thể thanh toán lại hoặc thanh toán tiền mặt khi khám.");
    }
  } catch (error) {
    // 401: phiên đăng nhập hết hạn -> đăng nhập lại rồi quay về đúng trang kết quả này
    const button = error.status === 401
      ? `<a href="${getLoginLink("het-phien")}" class="btn btn-primary">Đăng nhập lại để xem kết quả</a>`
      : `<a href="ho-so.html#lich-hen" class="btn btn-primary">Xem lịch hẹn của tôi</a>`;
    paymentArea.innerHTML = `
      <div class="empty-box">
        <i class="fa-regular fa-circle-xmark"></i>
        <h3>Không đọc được kết quả thanh toán</h3>
        <p>${escapeHTML(error.message)}</p>
        ${button}
      </div>`;
  }
}


/* ---------- 11. CHẠY KHI MỞ TRANG ---------- */
// Tiền mặt chỉ áp dụng khi gặp trực tiếp bác sĩ (tại nhà / tại trung tâm).
// Tư vấn online, kê thuốc theo đơn: khóa lựa chọn tiền mặt và chọn sẵn chuyển khoản (theo Figma)
function lockCashIfNeeded() {
  if (isCashAllowed(payService)) {
    return;
  }
  const cashRadio = document.querySelector('input[name="payment"][value="cash"]');
  const cashOption = cashRadio.closest(".pay-option");
  cashRadio.disabled = true;
  cashOption.classList.add("disabled");
  cashOption.querySelector("small").textContent = "Không áp dụng cho " + payService.name.toLowerCase();
  if (cashRadio.checked) {
    document.querySelector('input[name="payment"][value="bank"]').checked = true;
  }
}

function initPaymentPage() {
  lockCashIfNeeded();
  renderAppointmentInfo();
  updateMoney();
  renderPayDetail();

  // Hỏi máy chủ đã cấu hình VNPay chưa; chưa thì khóa lựa chọn VNPay
  callApi("/api/auth").then(function (data) {
    if (data.config.vnpay === false) {
      const vnpayOption = document.getElementById("vnpay-option");
      vnpayOption.classList.add("disabled");
      vnpayOption.querySelector("input").disabled = true;
      vnpayOption.querySelector("small").textContent = "Máy chủ chưa cấu hình VNPay sandbox";
    }
  }).catch(function () {
  });
}

function showEmptyPending() {
  document.getElementById("payment-area").innerHTML = `
    <div class="empty-box">
      <i class="fa-regular fa-calendar-xmark"></i>
      <h3>Chưa có lịch hẹn nào đang chờ thanh toán</h3>
      <p>Hãy chọn bác sĩ và thời gian khám trước nhé.</p>
      <a href="dat-kham.html" class="btn btn-primary">Đặt lịch khám</a>
    </div>`;
}

if (isDoctorUser) {
  document.getElementById("payment-area").innerHTML = `
    <div class="empty-box">
      <i class="fa-solid fa-user-doctor"></i>
      <h3>Tài khoản bác sĩ không sử dụng chức năng đặt lịch</h3>
      <p>Bạn đang đăng nhập bằng tài khoản bác sĩ nên không thể đặt lịch hoặc thanh toán dịch vụ. Vui lòng quản lý lịch hẹn bệnh nhân tại hồ sơ.</p>
      <a href="ho-so.html#lich-kham" class="btn btn-primary">Lịch hẹn bệnh nhân</a>
    </div>`;
} else if (returnCode !== null) {
  showVnpayReturn();
} else if (returnResult === "loi") {
  document.getElementById("payment-area").innerHTML = `
    <div class="empty-box">
      <i class="fa-regular fa-circle-xmark"></i>
      <h3>Kết quả thanh toán không hợp lệ</h3>
      <p>Dữ liệu VNPay trả về sai chữ ký hoặc sai số tiền. Lịch hẹn chưa được cập nhật.</p>
      <a href="ho-so.html#lich-hen" class="btn btn-primary">Xem lịch hẹn của tôi</a>
    </div>`;
} else if (pendingBooking === null) {
  showEmptyPending();
} else {
  resolvePending();
  if (payDoctor !== null && payService !== null) {
    // Hiện trang NGAY bằng dữ liệu đang có; giá khám vừa đổi trên máy chủ thì trang tự tải lại 1 lần
    // (xem reloadIfDoctorChanged ở js/du-lieu.js). Số tiền lưu vào lịch hẹn luôn do máy chủ tính.
    initPaymentPage();
    reloadIfDoctorChanged(payDoctor.id);
  } else {
    // Trình duyệt chưa biết bác sĩ của đơn này -> chờ danh sách bác sĩ từ máy chủ
    loadServerDoctors().then(function () {
      resolvePending();
      if (payDoctor !== null && payService !== null) {
        initPaymentPage();
      } else {
        showEmptyPending();
      }
    });
  }
}
