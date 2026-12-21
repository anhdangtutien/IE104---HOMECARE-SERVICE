/* =========================================================
   DANG-KY.JS - KIỂM TRA FORM ĐĂNG KÝ
   Dùng chung cho dang-ky-khach-hang.html và dang-ky-bac-si.html
   Người phụ trách: THÀNH VIÊN 4

   Chức năng:
   1. Kiểm tra từng ô: họ tên, email, SĐT, ngày sinh, tỉnh/thành,
      loại chứng chỉ (chỉ trang bác sĩ), đồng ý điều khoản
   2. Hiện lỗi màu đỏ ngay dưới ô bị sai
   3. Tải file: bấm chọn hoặc kéo thả, kiểm tra loại file và dung lượng
   ========================================================= */


/* ---------- 1. LẤY CÁC PHẦN TỬ HTML ---------- */
const registerForm = document.getElementById("register-form");
const fullnameInput = document.getElementById("fullname");
const emailInput = document.getElementById("email");
const phoneInput = document.getElementById("phone");
const birthdayInput = document.getElementById("birthday");
const citySelect = document.getElementById("city");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirm-password");
const termsCheckbox = document.getElementById("terms");

// Ô này CHỈ có ở trang bác sĩ. Ở trang khách hàng sẽ là null (không tìm thấy)
const certificateGroup = document.getElementById("certificate-group");
const registerRole = certificateGroup !== null ? "bac-si" : "khach-hang";
const registerRoleLabel = registerRole === "bac-si" ? "Bác sĩ" : "Khách hàng";

// Phần tải file
const uploadBox = document.getElementById("upload-box");
const fileInput = document.getElementById("file-input");
const fileNameText = document.getElementById("file-name");


/* ---------- 2. HÀM HIỆN / XÓA LỖI ----------
   element: ô cần tô viền đỏ
   errorId: id của dòng <p> báo lỗi bên dưới ô đó          */
function showError(element, errorId, message) {
  element.classList.add("invalid");
  document.getElementById(errorId).textContent = message;
}

function clearError(element, errorId) {
  element.classList.remove("invalid");
  document.getElementById(errorId).textContent = "";
}




/* ---------- 3. CÁC HÀM KIỂM TRA TỪNG Ô ----------
   Mỗi hàm trả về: true  = hợp lệ
                   false = có lỗi                        */

function checkFullname() {
  const value = fullnameInput.value.trim();

  if (value === "") {
    showError(fullnameInput, "fullname-error", "Họ và tên không được để trống");
    return false;
  }

  clearError(fullnameInput, "fullname-error");
  return true;
}


function checkEmail() {
  const value = emailInput.value.trim();

  // Biểu thức chính quy (regex) kiểm tra dạng: chu@ten-mien.duoi
  // Ví dụ hợp lệ: an.nguyen@gmail.com
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (value === "") {
    showError(emailInput, "email-error", "Email không được để trống");
    return false;
  }

  if (emailPattern.test(value) === false) {
    showError(emailInput, "email-error", "Email không hợp lệ");
    return false;
  }

  clearError(emailInput, "email-error");
  return true;
}



function checkPhone() {
  const value = phoneInput.value.trim();

  // Regex: bắt đầu bằng số 0, theo sau là đúng 9 chữ số -> tổng 10 số
  const phonePattern = /^0[0-9]{9}$/;

  if (phonePattern.test(value) === false) {
    showError(phoneInput, "phone-error", "Số điện thoại phải có 10 chữ số");
    return false;
  }

  clearError(phoneInput, "phone-error");
  return true;
}



function checkBirthday() {
  const value = birthdayInput.value;   // dạng "2003-05-20", rỗng nếu chưa chọn

  if (value === "") {
    showError(birthdayInput, "birthday-error", "Vui lòng chọn ngày sinh");
    return false;
  }

  // Ngày sinh không được lớn hơn ngày hôm nay
  const birthday = new Date(value);
  const today = new Date();

  if (birthday > today) {
    showError(birthdayInput, "birthday-error", "Ngày sinh không được ở tương lai");
    return false;
  }

  clearError(birthdayInput, "birthday-error");
  return true;
}


function checkCity() {
  // Lựa chọn đầu tiên "Chọn tỉnh/thành phố" có value="" (rỗng)
  if (citySelect.value === "") {
    showError(citySelect, "city-error", "Vui lòng chọn tỉnh/thành phố");
    return false;
  }

  clearError(citySelect, "city-error");
  return true;
}


function checkPassword() {
  const value = passwordInput.value;

  if (value === "") {
    showError(passwordInput, "password-error", "Mật khẩu không được để trống");
    return false;
  }

  if (value.length < 6) {
    showError(passwordInput, "password-error", "Mật khẩu phải có ít nhất 6 ký tự");
    return false;
  }

  clearError(passwordInput, "password-error");
  return true;
}


function checkConfirmPassword() {
  const value = confirmPasswordInput.value;
  const password = passwordInput.value;

  if (value === "") {
    showError(confirmPasswordInput, "confirm-password-error", "Vui lòng xác nhận lại mật khẩu");
    return false;
  }

  if (value !== password) {
    showError(confirmPasswordInput, "confirm-password-error", "Mật khẩu xác nhận không khớp");
    return false;
  }

  clearError(confirmPasswordInput, "confirm-password-error");
  return true;
}



function checkCertificate() {
  // Trang khách hàng không có ô này -> bỏ qua, coi như hợp lệ
  if (certificateGroup === null) {
    return true;
  }

  // Tìm các checkbox chứng chỉ ĐANG ĐƯỢC TÍCH
  const checkedBoxes = document.querySelectorAll('input[name="certificate"]:checked');

  if (checkedBoxes.length === 0) {
    showError(certificateGroup, "certificate-error", "Vui lòng chọn ít nhất 1 loại chứng chỉ");
    return false;
  }

  clearError(certificateGroup, "certificate-error");
  return true;
}



function checkTerms() {
  if (termsCheckbox.checked === false) {
    showError(termsCheckbox, "terms-error", "Bạn cần đồng ý với điều khoản dịch vụ");
    return false;
  }

  clearError(termsCheckbox, "terms-error");
  return true;
}




/* ---------- 4. KIỂM TRA NGAY KHI NGƯỜI DÙNG RỜI KHỎI Ô ----------
   "blur"   = khi bấm ra ngoài ô (ô mất con trỏ)
   "change" = khi giá trị thay đổi (dùng cho select, ngày, checkbox) */
fullnameInput.addEventListener("blur", checkFullname);
emailInput.addEventListener("blur", checkEmail);
phoneInput.addEventListener("blur", checkPhone);
birthdayInput.addEventListener("change", checkBirthday);
citySelect.addEventListener("change", checkCity);
passwordInput.addEventListener("blur", checkPassword);
confirmPasswordInput.addEventListener("blur", checkConfirmPassword);
passwordInput.addEventListener("input", function () { clearError(passwordInput, "password-error"); });
confirmPasswordInput.addEventListener("input", function () { clearError(confirmPasswordInput, "confirm-password-error"); });
termsCheckbox.addEventListener("change", checkTerms);

// Bấm icon mắt để hiện / ẩn mật khẩu
const togglePasswordButtons = document.querySelectorAll(".toggle-password-btn");
for (const btn of togglePasswordButtons) {
  btn.addEventListener("click", function () {
    const targetId = btn.dataset.target;
    const input = document.getElementById(targetId);
    const icon = btn.querySelector("i");
    if (input.type === "password") {
      input.type = "text";
      icon.className = "fa-regular fa-eye";
    } else {
      input.type = "password";
      icon.className = "fa-regular fa-eye-slash";
    }
  });
}

if (certificateGroup !== null) {
  certificateGroup.addEventListener("change", checkCertificate);
}




/* ---------- 5. TẢI FILE ---------- */
const MAX_FILE_SIZE = 10 * 1024 * 1024;               // 10MB đổi ra byte
const ALLOWED_EXTENSIONS = ["pdf", "jpg", "jpeg", "png"];
const DEFAULT_UPLOAD_TEXT = "Nhấn để tải lên hoặc kéo thả file";

// Đưa khung tải file về trạng thái ban đầu
function resetUpload() {
  fileInput.value = "";
  fileNameText.textContent = DEFAULT_UPLOAD_TEXT;
  uploadBox.classList.remove("has-file");
}

// Kiểm tra file người dùng chọn
function handleFile(file) {
  // Lấy đuôi file: "CCCD.PNG" -> tách theo dấu "." -> lấy phần cuối -> "png"
  const extension = file.name.split(".").pop().toLowerCase();

  if (ALLOWED_EXTENSIONS.includes(extension) === false) {
    resetUpload();
    showError(uploadBox, "file-error", "Chỉ chấp nhận file PDF, JPG, PNG");
    return;
  }

  if (file.size > MAX_FILE_SIZE) {
    resetUpload();
    showError(uploadBox, "file-error", "File quá lớn, tối đa 10MB");
    return;
  }

  // File hợp lệ -> hiện tên file
  clearError(uploadBox, "file-error");
  fileNameText.textContent = "Đã chọn: " + file.name;
  uploadBox.classList.add("has-file");
}

// Cách 1: bấm vào khung -> chọn file từ máy
fileInput.addEventListener("change", function () {
  // fileInput.files là danh sách file đã chọn, lấy file đầu tiên [0]
  if (fileInput.files.length > 0) {
    handleFile(fileInput.files[0]);
  }
});

// Cách 2: kéo file thả vào khung
// "dragover": file đang được kéo phía trên khung
uploadBox.addEventListener("dragover", function (event) {
  event.preventDefault();          // bắt buộc, nếu không trình duyệt sẽ mở file ra
  uploadBox.classList.add("dragover");
});

// "dragleave": kéo file ra khỏi khung
uploadBox.addEventListener("dragleave", function () {
  uploadBox.classList.remove("dragover");
});

// "drop": thả file xuống
uploadBox.addEventListener("drop", function (event) {
  event.preventDefault();
  uploadBox.classList.remove("dragover");

  const droppedFiles = event.dataTransfer.files;
  if (droppedFiles.length > 0) {
    fileInput.files = droppedFiles;  // gán file vào ô input để form có dữ liệu
    handleFile(droppedFiles[0]);
  }
});




/* ---------- 6. KHI BẤM "ĐĂNG KÝ NGAY" ---------- */
registerForm.addEventListener("submit", async function (event) {
  event.preventDefault();          // chặn form tải lại trang

  // Gọi TẤT CẢ hàm kiểm tra (không dừng ở lỗi đầu tiên)
  // để người dùng thấy hết các ô bị sai cùng lúc
  let isValid = true;

  if (checkFullname() === false) isValid = false;
  if (checkEmail() === false) isValid = false;
  if (checkPhone() === false) isValid = false;
  if (checkBirthday() === false) isValid = false;
  if (checkCity() === false) isValid = false;
  if (checkPassword() === false) isValid = false;
  if (checkConfirmPassword() === false) isValid = false;
  if (checkCertificate() === false) isValid = false;
  if (checkTerms() === false) isValid = false;

  if (isValid === false) {
    // Cuộn tới ô bị lỗi đầu tiên cho người dùng dễ thấy
    const firstError = document.querySelector(".invalid");
    firstError.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const submitButton = registerForm.querySelector('button[type="submit"]');
  const originalText = submitButton.textContent;
  submitButton.disabled = true;
  submitButton.textContent = "Đang xử lý...";

  const fullname = fullnameInput.value.trim();
  const email = emailInput.value.trim();
  const phone = phoneInput.value.trim();
  const password = passwordInput.value;
  const birthday = birthdayInput ? birthdayInput.value : "";
  const genderRadio = document.querySelector('input[name="gender"]:checked');
  const gender = genderRadio ? genderRadio.value : "";
  const city = citySelect && citySelect.selectedIndex > 0 ? citySelect.options[citySelect.selectedIndex].text : "";
  const role = certificateGroup !== null ? "bac-si" : "khach-hang";

  const certBoxes = document.querySelectorAll('input[name="certificate"]:checked');
  const certificates = Array.from(certBoxes).map(function (c) { return c.value; });
  const isNurse = certificates.includes("dieu-duong");

  // 1. Lưu vào máy chủ / Supabase (nguồn chuẩn duy nhất khi có API)
  let serverRegistered = false;
  try {
    if (typeof callApi === "function") {
      const registerBody = { phone: phone, password: password, name: fullname, role: role };
      if (role === "bac-si") {
        registerBody.profile = {
          specialty: isNurse ? "Chăm sóc & Điều dưỡng tại nhà" : "Nội tổng quát & Đa khoa",
          area: city || "TP. Hồ Chí Minh",
          type: isNurse ? "dieu-duong" : "bac-si"
        };
      }
      await callApi("/api/auth?action=register", {
        method: "POST",
        body: registerBody
      });
      serverRegistered = true;
    }
  } catch (error) {
    // Chỉ khi trang chạy không kèm máy chủ API (Live Server) mới đăng ký tạm ở trình duyệt.
    // Máy chủ từ chối (trùng số...) hoặc mất mạng -> báo lỗi, không tạo tài khoản "ảo"
    const isOffline = error.noServer === true;
    if (isOffline === false) {
      submitButton.disabled = false;
      submitButton.textContent = originalText;
      showError(phoneInput, "phone-error", error.message || "Số điện thoại này đã được đăng ký tài khoản.");
      phoneInput.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
  }

  // 2. Lưu dự phòng vào localStorage
  let accounts = [];
  try {
    accounts = JSON.parse(localStorage.getItem("homecare_accounts")) || [];
  } catch (e) {
    accounts = [];
  }

  const existingIndex = accounts.findIndex(function (acc) {
    return acc.phone === phone && acc.role === role;
  });
  const emailExists = accounts.some(function (acc) {
    return acc.role === role && acc.phone !== phone && acc.email && acc.email.toLowerCase() === email.toLowerCase();
  });

  if (serverRegistered === false) {
    if (existingIndex !== -1) {
      submitButton.disabled = false;
      submitButton.textContent = originalText;
      showError(phoneInput, "phone-error", "Số điện thoại này đã được đăng ký tài khoản " + registerRoleLabel + ". Vui lòng đăng nhập.");
      phoneInput.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (emailExists) {
      submitButton.disabled = false;
      submitButton.textContent = originalText;
      showError(emailInput, "email-error", "Email này đã được đăng ký tài khoản " + registerRoleLabel + ". Vui lòng đăng nhập.");
      emailInput.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
  }

  const newAccount = {
    server: serverRegistered,     // true = tài khoản nằm trên máy chủ (máy chủ là nguồn chuẩn)
    fullname: fullname,
    email: email,
    phone: phone,
    // Tài khoản trên máy chủ: không lưu mật khẩu ở trình duyệt (máy chủ giữ bản băm)
    password: serverRegistered ? undefined : password,
    birthday: birthday,
    gender: gender,
    street: city,
    role: role,
    certificates: certificates,
    specialty: isNurse ? "Chăm sóc & Điều dưỡng tại nhà" : "Nội tổng quát & Đa khoa",
    registeredAt: new Date().toISOString()
  };

  if (existingIndex !== -1) {
    accounts[existingIndex] = newAccount;
  } else {
    accounts.push(newAccount);
  }

  try {
    localStorage.setItem("homecare_accounts", JSON.stringify(accounts));
    // Lưu thẳng vào hồ sơ cá nhân theo từng (vai trò + SĐT) để khi mở trang ho-so.html có ngay thông tin
    if (role === "khach-hang") {
      const custProf = {
        name: fullname,
        phone: phone,
        email: email,
        birthday: birthday,
        gender: gender,
        ward: "",
        street: city
      };
      localStorage.setItem("homecare_profile_" + phone, JSON.stringify(custProf));
      localStorage.setItem("homecare_profile", JSON.stringify(custProf));
    } else if (role === "bac-si") {
      // Chỉ lưu những gì bác sĩ đã khai lúc đăng ký. Nơi công tác, số năm kinh nghiệm, giá khám
      // do bác sĩ tự điền sau ở mục Hồ sơ hành nghề (không tự điền thay). v: 2 = kiểu bản lưu mới (js/du-lieu.js)
      const docProf = {
        v: 2,
        fullname: fullname,
        name: /^(BS\.|ThS\.|TS\.|ĐD\.)/i.test(fullname) ? fullname : (isNurse ? "ĐD. " : "BS. ") + fullname,
        phone: phone,
        email: email,
        type: isNurse ? "dieu-duong" : "bac-si",
        specialty: newAccount.specialty,
        area: city || "TP. Hồ Chí Minh"
      };
      localStorage.setItem("homecare_doctor_profile_" + phone, JSON.stringify(docProf));
      localStorage.setItem("homecare_doctor_profile", JSON.stringify(docProf));
    }
  } catch (e) {
    // Trình duyệt ẩn danh
  }

  submitButton.disabled = false;
  submitButton.textContent = originalText;

  // Popup "Đăng ký thành công" (theo Figma), bấm OK thì sang trang đăng nhập đúng vai trò.
  // Tài khoản bác sĩ có thêm lời nhắn về việc duyệt hồ sơ
  showPopup({
    type: "success",
    title: "Đăng ký thành công",
    // Bản demo chưa có bước duyệt thủ công nên hồ sơ bác sĩ được duyệt ngay (nói rõ để không gây hiểu nhầm)
    message: role === "bac-si"
      ? "Hồ sơ của bạn đang chờ HomeCare duyệt trong 1–3 ngày làm việc. Ở bản demo, hồ sơ được duyệt ngay: " +
        "bạn đăng nhập với vai trò Bác sĩ và điền Hồ sơ hành nghề để bệnh nhân tìm thấy bạn."
      : "Chào mừng bạn đến với HomeCare.",
    confirmText: "OK"
  }).then(function () {
    window.location.href = "dang-nhap.html?phone=" + encodeURIComponent(phone) + "&method=password&role=" + encodeURIComponent(role);
  });
});

