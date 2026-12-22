/* =========================================================
   DANG-NHAP.JS - XỬ LÝ TRANG ĐĂNG NHẬP
   Người phụ trách: THÀNH VIÊN 3
   Cần nạp js/du-lieu.js và js/api.js trước file này.

   Chức năng:
   1. Chọn vai trò Khách hàng / Bác sĩ (đổi màu thẻ được chọn)
   2. Chuyển giữa 2 cách đăng nhập: Số điện thoại + OTP / Mật khẩu
   3. Đăng nhập bằng OTP: gửi mã, đếm ngược gửi lại, kiểm tra mã với máy chủ
   4. Bấm con mắt để hiện / ẩn mật khẩu
   5. Kiểm tra dữ liệu khi bấm "Đăng nhập" (cách mật khẩu)
   6. Đăng nhập xong quay lại đúng trang (?next=...)
   7. Các nút chưa làm (Facebook, Zalo...) -> báo "đang phát triển"
   ========================================================= */


/* ---------- 1. LẤY CÁC PHẦN TỬ HTML ---------- */
const loginForm = document.getElementById("login-form");
const roleCards = document.querySelectorAll(".role-card");
const registerLink = document.getElementById("register-link");

const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const togglePasswordButton = document.getElementById("toggle-password");
const eyeIcon = document.getElementById("eye-icon");

const methodTabs = document.querySelectorAll(".method-tab");
const otpForm = document.getElementById("otp-form");
const otpPhoneInput = document.getElementById("otp-phone");
const otpCodeInput = document.getElementById("otp-code");
const otpCodeGroup = document.getElementById("otp-code-group");
const otpSubmit = document.getElementById("otp-submit");
const resendButton = document.getElementById("resend-otp");
const changePhoneButton = document.getElementById("change-phone");
const otpInfo = document.getElementById("otp-info");
const otpDemo = document.getElementById("otp-demo");
const otpDemoCode = document.getElementById("otp-demo-code");


/* ---------- 2. CHỌN VAI TRÒ ----------
   Mỗi thẻ vai trò chứa 1 nút radio. Khi radio thay đổi:
   - Xóa class "active" ở TẤT CẢ thẻ
   - Thêm class "active" cho thẻ vừa chọn
   - Đổi link "Đăng ký ngay" sang đúng trang đăng ký */
for (const card of roleCards) {
  const radio = card.querySelector("input");

  radio.addEventListener("change", function () {
    clearError("username-box", "username-error");
    clearError("password-box", "password-error");
    clearError("otp-phone-box", "otp-phone-error");
    clearError("otp-code-box", "otp-code-error");

    // Bước 1: bỏ chọn tất cả
    for (const otherCard of roleCards) {
      otherCard.classList.remove("active");
    }

    // Bước 2: tô màu thẻ đang chọn
    card.classList.add("active");

    // Bước 3: đổi link đăng ký
    if (radio.value === "bac-si") {
      registerLink.href = "dang-ky-bac-si.html";
    } else {
      registerLink.href = "dang-ky-khach-hang.html";
    }

    // Bước 4: ô tài khoản của cách đăng nhập bằng mật khẩu (bác sĩ dùng được tên đăng nhập)
    updateUsernameField();
  });
}

/* Ô tài khoản ở form mật khẩu:
   - Khách hàng: chỉ đăng nhập bằng số điện thoại (đúng như Figma)
   - Bác sĩ    : số điện thoại HOẶC tên đăng nhập (VD: tranngoct) */
function updateUsernameField() {
  const isDoctorRole = getSelectedRole() === "bac-si";
  document.getElementById("username-label").textContent = isDoctorRole ? "Số điện thoại hoặc tên đăng nhập" : "Số điện thoại";
  document.getElementById("username-icon").className = isDoctorRole ? "fa-regular fa-user" : "fa-solid fa-phone";
  usernameInput.placeholder = isDoctorRole ? "Nhập số điện thoại hoặc tên đăng nhập" : "Nhập số điện thoại (10 hoặc 11 số)";
}

// Vai trò đang chọn: tìm radio name="role" đang được tích (:checked)
function getSelectedRole() {
  return document.querySelector('input[name="role"]:checked').value;
}


/* ---------- 3. HIỆN / ẨN MẬT KHẨU ----------
   Ô mật khẩu có type="password" (hiện dấu •••).
   Đổi sang type="text" thì sẽ thấy chữ thật. */
togglePasswordButton.addEventListener("click", function () {
  if (passwordInput.type === "password") {
    passwordInput.type = "text";
    eyeIcon.className = "fa-regular fa-eye";        // icon mắt mở
  } else {
    passwordInput.type = "password";
    eyeIcon.className = "fa-regular fa-eye-slash";  // icon mắt gạch
  }
});


/* ---------- 4. HÀM HIỆN / XÓA LỖI ----------
   boxId:   id của khung .input-box (để tô viền đỏ)
   errorId: id của dòng chữ báo lỗi */
function showError(boxId, errorId, message) {
  document.getElementById(boxId).classList.add("invalid");
  document.getElementById(errorId).textContent = message;
}

function clearError(boxId, errorId) {
  document.getElementById(boxId).classList.remove("invalid");
  document.getElementById(errorId).textContent = "";
}


/* ---------- 5. ĐĂNG NHẬP XONG THÌ ĐI ĐÂU ----------
   Đến từ trang khác (VD: dang-nhap.html?next=dat-lich.html%3Fid%3D3) -> quay lại trang đó.
   Chỉ cho phép vài trang trong website để tránh bị chuyển sang trang lạ. */
function goToNextPage() {
  const nextPage = new URLSearchParams(window.location.search).get("next");
  const isSafe = nextPage !== null && /^(ho-so|dat-lich|thanh-toan)\.html([?#][\w\-=&%.#]*)?$/.test(nextPage);
  window.location.href = isSafe ? nextPage : "index.html";
}

/* Đăng nhập thành công (theo Figma):
   - Bác sĩ    : vào thẳng khu làm việc (Lịch hẹn bệnh nhân), không qua trang của khách hàng
   - Khách hàng: hiện popup "Đăng nhập thành công", bấm OK rồi mới chuyển trang */
function finishLogin(role) {
  if (role === "bac-si") {
    window.location.href = "ho-so.html#lich-kham";
    return;
  }
  showPopup({
    type: "success",
    title: "Đăng nhập thành công",
    message: "Chào mừng bạn quay lại HomeCare!",
    confirmText: "OK"
  }).then(goToNextPage);
}

// Lưu tài khoản vào localStorage để header hiện tên, trang hồ sơ biết vai trò
function saveUser(user) {
  // Ghi lại thời điểm đăng nhập -> trang Cài đặt tài khoản hiện "Lần đăng nhập gần nhất"
  user.lastLoginAt = Date.now();
  try {
    localStorage.setItem("homecare_user", JSON.stringify(user));
  } catch (error) {
    // Trình duyệt chặn lưu trữ (ẩn danh) -> bỏ qua
  }
}


/* ---------- 6. ĐĂNG NHẬP BẰNG MẬT KHẨU (KIỂM TRA KHI BẤM "ĐĂNG NHẬP") ---------- */
loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();   // chặn form tải lại trang

  // Bỏ khoảng trắng, dấu chấm, gạch nối trong số điện thoại ("0901 234 567" -> "0901234567")
  let username = usernameInput.value.trim();
  if (/^[\d\s.\-]+$/.test(username)) {
    username = username.replace(/[\s.\-]/g, "");
  }
  const password = passwordInput.value;
  let isValid = true;       // giả sử ban đầu là hợp lệ

  // Có chữ cái -> đây là tên đăng nhập của bác sĩ (VD: tranngoct), không phải số điện thoại
  const isLoginName = /[a-z]/i.test(username);

  if (username === "") {
    showError("username-box", "username-error",
      getSelectedRole() === "bac-si" ? "Vui lòng nhập số điện thoại hoặc tên đăng nhập" : "Vui lòng nhập số điện thoại");
    isValid = false;
  } else if (isLoginName && /^[a-z0-9._]{3,30}$/i.test(username) === false) {
    showError("username-box", "username-error", "Tên đăng nhập chỉ gồm chữ không dấu và số, viết liền (VD: tranngoct)");
    isValid = false;
  } else if (isLoginName === false && /^\d{10,11}$/.test(username) === false) {
    // Số điện thoại: đúng 10 hoặc 11 chữ số (giống cách đăng nhập OTP)
    showError("username-box", "username-error", "Số điện thoại phải gồm đúng 10 hoặc 11 chữ số");
    isValid = false;
  } else {
    clearError("username-box", "username-error");
  }

  // Kiểm tra mật khẩu
  if (password === "") {
    showError("password-box", "password-error", "Vui lòng nhập mật khẩu");
    isValid = false;
  } else if (password.length < 6) {
    showError("password-box", "password-error", "Mật khẩu phải có ít nhất 6 ký tự");
    isValid = false;
  } else {
    clearError("password-box", "password-error");
  }

  // Có lỗi thì dừng lại
  if (isValid === false) {
    return;
  }

  // Tên đăng nhập chỉ thuộc về tài khoản bác sĩ -> đăng nhập vai trò Bác sĩ dù form đang chọn Khách hàng
  const selectedRole = isLoginName ? "bac-si" : getSelectedRole();

  // 1. Đăng nhập qua máy chủ (nguồn chuẩn khi có API). Nút hiện vòng xoay ngay trong lúc chờ
  const loginButton = loginForm.querySelector('button[type="submit"]');
  let serverUser = null;
  let hasServer = true;
  setButtonBusy(loginButton, true);
  try {
    const res = await callApi("/api/auth?action=login-password", {
      method: "POST",
      body: { username: username, password: password, role: selectedRole }
    });
    serverUser = res.user;
  } catch (apiError) {
    setButtonBusy(loginButton, false);
    if (apiError.status === 400) {
      if (apiError.message.includes("mật khẩu") || apiError.message.includes("Mật khẩu")) {
        showError("password-box", "password-error", apiError.message);
      } else {
        showError("username-box", "username-error", apiError.message);
      }
      return;
    }
    // Không có máy chủ API (mở bằng Live Server) -> dùng tài khoản lưu ở trình duyệt bên dưới.
    // Lỗi khác (máy chủ đang hỏng, mất mạng giữa chừng) -> báo lỗi, không đăng nhập "tạm"
    hasServer = apiError.noServer !== true;
    if (hasServer) {
      showError("username-box", "username-error", apiError.message);
      return;
    }
  }

  if (serverUser !== null) {
    rememberLogin(serverUser, true);
    finishLogin(serverUser.role);     // nút vẫn khóa tới khi chuyển trang -> không gửi đăng nhập 2 lần
    return;
  }

  // 2. Không có máy chủ: kiểm tra với tài khoản đã đăng ký trên trình duyệt này + tài khoản dùng thử
  const loginName = username.toLowerCase();
  const allMatched = readAccounts().concat(getDemoAccounts()).filter(function (acc) {
    return isLoginName ? acc.username === loginName : acc.phone === username;
  });

  if (allMatched.length === 0) {
    showError("username-box", "username-error",
      isLoginName ? "Tên đăng nhập này không tồn tại trong hệ thống" : "Số điện thoại này chưa được đăng ký trong hệ thống");
    return;
  }

  // Tài khoản có vai trò khớp với vai trò đang chọn
  const matched = allMatched.find(function (acc) {
    return acc.role === selectedRole;
  });

  if (!matched) {
    const registeredRoleVN = allMatched[0].role === "bac-si" ? "Bác sĩ" : "Khách hàng";
    const selectedRoleVN = selectedRole === "bac-si" ? "Bác sĩ" : "Khách hàng";
    showError("username-box", "username-error", "Số điện thoại này chỉ mới đăng ký tài khoản " + registeredRoleVN + ", chưa đăng ký tài khoản " + selectedRoleVN + ".");
    return;
  }

  if (matched.password !== password) {
    showError("password-box", "password-error", "Mật khẩu không chính xác");
    return;
  }

  rememberLogin({
    phone: matched.phone,
    role: selectedRole,
    name: matched.fullname,
    doctorId: matched.doctorId
  }, false);
  finishLogin(selectedRole);
});


/* ---------- 6b. GHI NHỚ TÀI KHOẢN VỪA ĐĂNG NHẬP ----------
   account : { phone, role, name, doctorId, profile, profileComplete }
             (máy chủ trả về; hoặc tài khoản lưu ở trình duyệt khi không có máy chủ)
   Việc làm:
   - Chép thông tin vào hồ sơ ở trình duyệt để trang hồ sơ, trang đặt lịch điền sẵn.
   - Lưu "homecare_user" để header và các trang khác biết ai đang đăng nhập.
   Không tự điền nơi công tác, số năm kinh nghiệm, giá khám cho bác sĩ: các mục đó
   lấy từ dữ liệu bác sĩ mẫu hoặc do bác sĩ tự nhập ở Hồ sơ hành nghề. */

// Tài khoản dùng thử khi không có máy chủ: khách hàng mẫu + 12 bác sĩ mẫu (js/du-lieu.js)
function getDemoAccounts() {
  const list = [
    { phone: DEMO_CUSTOMER_PHONE, email: "khachhang@gmail.com", fullname: "Nguyễn Văn A", password: DEMO_PASSWORD, role: "khach-hang" }
  ];
  for (const doctor of doctorData) {
    if (isSampleDoctor(doctor)) {
      list.push({ phone: doctor.phone, username: doctor.username, fullname: doctor.name, password: doctor.password, role: "bac-si", doctorId: doctor.id });
    }
  }
  return list;
}

function rememberLogin(account, isVerified) {
  const phone = account.phone;
  const role = account.role;
  const registered = readAccounts().find(function (acc) { return acc.phone === phone && acc.role === role; });
  let displayName = account.name || (registered ? registered.fullname : "") || "";

  if (role === "bac-si") {
    const docKey = "homecare_doctor_profile_" + phone;
    const saved = readDoctorProfile(docKey) || {};
    const serverProfile = account.profile || {};
    const isNurse = serverProfile.type === "dieu-duong" || saved.type === "dieu-duong" ||
      (registered !== undefined && Array.isArray(registered.certificates) && registered.certificates.includes("dieu-duong"));
    const fullname = displayName || saved.fullname || "Bác sĩ HomeCare";
    displayName = /^(BS\.|ThS\.|TS\.|ĐD\.)/i.test(fullname) ? fullname : (isNurse ? "ĐD. " : "BS. ") + fullname;

    // Có máy chủ: phần bác sĩ đã sửa lấy theo máy chủ. Không có máy chủ: giữ phần đã lưu ở trình duyệt
    const localProfile = isVerified ? {} : Object.assign({}, saved);
    Object.assign(localProfile, {
      v: DOCTOR_PROFILE_VERSION,
      id: account.doctorId || saved.id,
      fullname: fullname,
      name: displayName,
      phone: phone,
      email: (registered && registered.email) || saved.email || "",
      type: isNurse ? "dieu-duong" : "bac-si"
    });
    if (isSampleDoctor({ id: localProfile.id }) === false) {
      // Bác sĩ tự đăng ký: chuyên khoa theo loại chứng chỉ, khu vực theo tỉnh/thành đã chọn lúc đăng ký
      localProfile.specialty = localProfile.specialty || (registered && registered.specialty) || saved.specialty ||
        (isNurse ? "Chăm sóc & Điều dưỡng tại nhà" : "Nội tổng quát & Đa khoa");
      localProfile.area = localProfile.area || (registered && registered.street) || saved.area || "TP. Hồ Chí Minh";
    }
    applyDoctorEdits(localProfile, serverProfile);
    writeStorage(docKey, localProfile);
    writeStorage("homecare_doctor_profile", localProfile);
  } else {
    const profileKey = "homecare_profile_" + phone;
    const saved = readStorage(profileKey, null) || {};
    displayName = displayName || saved.name || "Khách hàng " + phone.slice(-4);
    const profile = {
      name: displayName,
      phone: phone,
      email: (registered && registered.email) || saved.email || "",
      birthday: (registered && registered.birthday) || saved.birthday || "",
      gender: (registered && registered.gender) || saved.gender || "",
      ward: saved.ward || "",
      street: (registered && registered.street) || saved.street || ""
    };
    writeStorage(profileKey, profile);
    writeStorage("homecare_profile", profile);
  }

  saveUser({
    username: phone,
    phone: phone,
    role: role,
    name: displayName,
    doctorId: account.doctorId || undefined,
    profileComplete: account.profileComplete,
    verified: true            // đã đăng nhập -> được đặt lịch
  });
}


/* ---------- 7. ĐANG GÕ -> XÓA LỖI CỦA Ô ĐÓ ---------- */
usernameInput.addEventListener("input", function () {
  clearError("username-box", "username-error");
});

passwordInput.addEventListener("input", function () {
  clearError("password-box", "password-error");
});


/* =========================================================
   AI prompt: "Có thể đăng nhập bằng số điện thoại kèm mã OTP" –
   các mục 8 -> 11 bên dưới được viết với sự hỗ trợ của AI.
   ========================================================= */

/* ---------- 8. CHUYỂN TAB OTP / MẬT KHẨU ---------- */
function showMethod(method) {
  for (const tab of methodTabs) {
    const isActive = tab.dataset.method === method;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", isActive);
  }
  otpForm.hidden = method !== "otp";
  loginForm.hidden = method !== "password";
}

for (const tab of methodTabs) {
  tab.addEventListener("click", function () {
    showMethod(tab.dataset.method);
  });
}


/* ---------- 9. GỬI MÃ OTP ---------- */
let otpSent = false;        // đã gửi mã chưa (để biết nút chính đang là "Gửi mã" hay "Đăng nhập")
let sentPhone = "";         // số điện thoại đã nhận mã
let countdownTimer = null;

// Chỉ giữ lại chữ số khi gõ (gõ chữ hoặc dấu cách sẽ bị bỏ)
function keepDigits(input) {
  input.addEventListener("input", function () {
    input.value = input.value.replace(/\D/g, "");
  });
}
keepDigits(otpPhoneInput);
keepDigits(otpCodeInput);

// Đếm ngược "Gửi lại (60s)"
function startCountdown(seconds) {
  clearInterval(countdownTimer);
  let left = seconds;
  resendButton.disabled = true;
  resendButton.textContent = "Gửi lại (" + left + "s)";

  countdownTimer = setInterval(function () {
    left--;
    if (left <= 0) {
      clearInterval(countdownTimer);
      resendButton.disabled = false;
      resendButton.textContent = "Gửi lại";
    } else {
      resendButton.textContent = "Gửi lại (" + left + "s)";
    }
  }, 1000);
}

function setLoading(isLoading, text) {
  otpSubmit.disabled = isLoading;
  otpSubmit.innerHTML = isLoading ? `<i class="fa-solid fa-spinner fa-spin"></i> ${text}` : text;
}

async function sendOtp() {
  const phone = otpPhoneInput.value.trim();

  // Đúng 10 hoặc 11 chữ số
  if (/^\d{10,11}$/.test(phone) === false) {
    showError("otp-phone-box", "otp-phone-error", "Số điện thoại phải gồm đúng 10 hoặc 11 chữ số");
    otpPhoneInput.focus();
    return;
  }
  clearError("otp-phone-box", "otp-phone-error");

  setLoading(true, "Đang gửi mã...");
  try {
    // Gửi kèm vai trò: vai trò Bác sĩ thì số điện thoại phải đăng ký hồ sơ bác sĩ trước,
    // máy chủ báo ngay ở bước này (chưa đăng ký thì không gửi mã)
    const result = await callApi("/api/auth?action=send-otp", { method: "POST", body: { phone: phone, role: getSelectedRole() } });

    otpSent = true;
    sentPhone = phone;
    otpPhoneInput.readOnly = true;
    changePhoneButton.hidden = false;
    otpCodeGroup.hidden = false;
    otpCodeInput.value = "";
    otpCodeInput.focus();
    otpInfo.textContent = "Mã đã được gửi tới " + phone + ", có hiệu lực trong " + Math.round(result.expiresIn / 60) + " phút.";
    startCountdown(result.resendIn);

    // Chế độ demo: máy chủ trả mã về để hiện lên màn hình
    if (result.demoCode) {
      otpDemoCode.textContent = result.demoCode;
      otpDemo.hidden = false;
    }

    setLoading(false, "Xác nhận đăng nhập");
  } catch (error) {
    setLoading(false, otpSent ? "Xác nhận đăng nhập" : "Gửi mã OTP");
    showError("otp-phone-box", "otp-phone-error", error.message);
  }
}


/* ---------- 10. KIỂM TRA MÃ OTP VÀ ĐĂNG NHẬP ---------- */
async function verifyOtp() {
  const code = otpCodeInput.value.trim();
  if (/^\d{6}$/.test(code) === false) {
    showError("otp-code-box", "otp-code-error", "Mã OTP gồm 6 chữ số");
    otpCodeInput.focus();
    return;
  }
  clearError("otp-code-box", "otp-code-error");

  setLoading(true, "Đang kiểm tra...");
  try {
    const result = await callApi("/api/auth?action=verify-otp", {
      method: "POST",
      body: { phone: sentPhone, code: code, role: getSelectedRole() }
    });

    rememberLogin(result.user, true);
    finishLogin(result.user.role);
  } catch (error) {
    setLoading(false, "Xác nhận đăng nhập");
    showError("otp-code-box", "otp-code-error", error.message);
  }
}

// Nút chính: chưa gửi mã -> gửi mã; đã gửi -> kiểm tra mã
otpForm.addEventListener("submit", function (event) {
  event.preventDefault();
  if (otpSent) {
    verifyOtp();
  } else {
    sendOtp();
  }
});

resendButton.addEventListener("click", function () {
  otpSent = false;
  sendOtp();
});

// Đổi số khác: quay về bước nhập số điện thoại
changePhoneButton.addEventListener("click", function () {
  clearInterval(countdownTimer);
  otpSent = false;
  otpPhoneInput.readOnly = false;
  otpPhoneInput.focus();
  changePhoneButton.hidden = true;
  otpCodeGroup.hidden = true;
  otpDemo.hidden = true;
  clearError("otp-code-box", "otp-code-error");
  setLoading(false, "Gửi mã OTP");
});

otpPhoneInput.addEventListener("input", function () {
  clearError("otp-phone-box", "otp-phone-error");
});

otpCodeInput.addEventListener("input", function () {
  clearError("otp-code-box", "otp-code-error");
});


/* ---------- 11. LÝ DO PHẢI ĐĂNG NHẬP (?ly-do=...) ---------- */
const loginReasons = {
  "dat-lich": "Vui lòng đăng nhập bằng số điện thoại để đặt lịch khám.",
  "otp": "Đặt lịch khám cần xác thực số điện thoại bằng mã OTP.",
  "het-phien": "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
  "chua-dang-ky": "Tài khoản bác sĩ này chưa đăng ký hồ sơ. Vui lòng bấm \"Đăng ký ngay\" để đăng ký hồ sơ bác sĩ."
};
const reason = new URLSearchParams(window.location.search).get("ly-do");
if (loginReasons[reason] !== undefined) {
  const notice = document.getElementById("login-notice");
  notice.textContent = loginReasons[reason];
  notice.hidden = false;
}

// Điền sẵn số điện thoại và chuyển tab mật khẩu nếu vừa đăng ký xong
const queryParams = new URLSearchParams(window.location.search);
const redirectPhone = queryParams.get("phone");
const redirectMethod = queryParams.get("method");
const redirectRole = queryParams.get("role");

if (redirectRole === "bac-si" || redirectRole === "khach-hang") {
  const roleRadio = document.querySelector(`input[name="role"][value="${redirectRole}"]`);
  if (roleRadio !== null) {
    roleRadio.checked = true;
    roleRadio.dispatchEvent(new Event("change"));
  }
}
if (redirectPhone) {
  otpPhoneInput.value = redirectPhone;
  usernameInput.value = redirectPhone;
}
if (redirectMethod === "password") {
  showMethod("password");
}


/* ---------- 12. CÁC CHỨC NĂNG CHƯA LÀM ----------
   Các nút/link có class "coming-soon" chỉ hiện thông báo */
const comingSoonItems = document.querySelectorAll(".coming-soon");

for (const item of comingSoonItems) {
  item.addEventListener("click", function (event) {
    event.preventDefault();   // link "#" không nhảy lên đầu trang
    showComingSoon();         // popup "Sắp ra mắt" (js/tien-ich.js)
  });
}

// Trình duyệt có thể nhớ vai trò đã chọn khi tải lại trang -> đặt nhãn ô tài khoản theo vai trò đang chọn
updateUsernameField();
