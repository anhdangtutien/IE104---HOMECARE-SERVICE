/* =========================================================
   TIEN-ICH.JS - TIỆN ÍCH DÙNG CHUNG CHO MỌI TRANG
   (theo bản thiết kế Figma: trang Component > Popups, Nút lên đầu trang)

   Nạp file này TRƯỚC các file JS khác của trang.

   Nội dung:
   1. showPopup(...)  : hộp thoại giữa màn hình, thay cho alert() / confirm()
                        của trình duyệt (đăng nhập thành công, xác nhận đăng xuất,
                        hủy lịch hẹn, từ chối lịch hẹn, tính năng sắp ra mắt...)
   2. Nút lên đầu trang: nút tròn ở cuối trang, bấm 1 lần cuộn về đầu trang
   ========================================================= */


/* ---------- 1. HỘP THOẠI (POPUP) ----------
   Cách dùng:
     showPopup({
       type: "success" | "warning" | "danger" | "info",   // màu + biểu tượng
       title: "Đăng xuất",
       message: "Bạn muốn đăng xuất khỏi HomeCare?",
       confirmText: "Đăng xuất",      // nút chính (mặc định "OK")
       cancelText: "Ở lại",           // nút phụ – bỏ trống thì popup chỉ có 1 nút
       danger: true                   // nút chính màu đỏ (hành động không hoàn tác được)
     }).then(function (isConfirmed) { ... });

   Kết quả (Promise):
   - Popup 2 nút: true khi bấm nút chính; false khi bấm nút phụ, dấu X, nền mờ hoặc phím Esc
   - Popup 1 nút: luôn true (đóng bằng cách nào cũng coi như "đã đọc")              */
function showPopup(options) {
  const settings = options || {};
  const type = settings.type || "info";
  const hasCancel = typeof settings.cancelText === "string" && settings.cancelText !== "";

  // Biểu tượng trong vòng tròn: dấu tích (thành công), "!" (cảnh báo), "i" (thông tin)
  let iconHTML = "i";
  if (type === "success") {
    iconHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  } else if (type === "warning" || type === "danger") {
    iconHTML = "!";
  }

  return new Promise(function (resolve) {
    // Phần tử đang được chọn trước khi mở popup -> đóng popup thì trả con trỏ về đó
    const previousFocus = document.activeElement;

    const overlay = document.createElement("div");
    overlay.className = "popup-overlay";

    const dialog = document.createElement("div");
    dialog.className = "popup popup-" + type;
    dialog.setAttribute("role", hasCancel ? "alertdialog" : "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "popup-title");
    dialog.setAttribute("aria-describedby", "popup-message");

    dialog.innerHTML =
      '<button type="button" class="popup-close" aria-label="Đóng">' +
        '<svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><path d="M1 1l12 12M13 1L1 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
      "</button>" +
      '<div class="popup-icon" aria-hidden="true">' + iconHTML + "</div>" +
      '<h2 class="popup-title" id="popup-title"></h2>' +
      '<p class="popup-message" id="popup-message"></p>' +
      '<div class="popup-buttons"></div>';

    // Chữ do JS / người dùng đưa vào -> dùng textContent để không bị chèn mã HTML
    dialog.querySelector(".popup-title").textContent = settings.title || "";
    dialog.querySelector(".popup-message").textContent = settings.message || "";

    const buttons = dialog.querySelector(".popup-buttons");
    let cancelButton = null;
    if (hasCancel) {
      cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "popup-button popup-button-outline";
      cancelButton.textContent = settings.cancelText;
      buttons.appendChild(cancelButton);
    }
    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.className = "popup-button" + (settings.danger === true ? " popup-button-danger" : "");
    confirmButton.textContent = settings.confirmText || "OK";
    buttons.appendChild(confirmButton);

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    document.body.classList.add("popup-open");        // khóa cuộn trang phía sau

    let isClosed = false;
    function close(result) {
      if (isClosed) {
        return;
      }
      isClosed = true;
      document.removeEventListener("keydown", onKeydown);
      overlay.remove();
      // Còn popup khác đang mở (hiếm) thì chưa mở khóa cuộn
      if (document.querySelector(".popup-overlay") === null) {
        document.body.classList.remove("popup-open");
      }
      if (previousFocus !== null && typeof previousFocus.focus === "function") {
        previousFocus.focus();
      }
      // Popup 1 nút: đóng kiểu nào cũng là "đã đọc"
      resolve(hasCancel ? result : true);
    }

    function onKeydown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        close(false);
        return;
      }
      // Giữ phím Tab chạy vòng trong popup, không nhảy ra trang phía sau
      if (event.key === "Tab") {
        const focusable = dialog.querySelectorAll("button");
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (event.shiftKey === false && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    confirmButton.addEventListener("click", function () { close(true); });
    if (cancelButton !== null) {
      cancelButton.addEventListener("click", function () { close(false); });
    }
    dialog.querySelector(".popup-close").addEventListener("click", function () { close(false); });
    // Bấm ra nền mờ (không phải bấm trong hộp) -> đóng
    overlay.addEventListener("mousedown", function (event) {
      if (event.target === overlay) {
        close(false);
      }
    });
    document.addEventListener("keydown", onKeydown);

    // Hành động nguy hiểm: đặt con trỏ ở nút phụ để lỡ bấm Enter không mất dữ liệu
    if (settings.danger === true && cancelButton !== null) {
      cancelButton.focus();
    } else {
      confirmButton.focus();
    }
  });
}

// Popup "Sắp ra mắt" dùng cho các chức năng chưa làm (đăng nhập mạng xã hội, link "#")
function showComingSoon() {
  return showPopup({
    type: "info",
    title: "Sắp ra mắt",
    message: "Chức năng này đang được phát triển!",
    confirmText: "Đóng"
  });
}


/* ---------- 1b. NÚT ĐANG XỬ LÝ ----------
   Bấm nút cần gọi máy chủ (đăng nhập, lưu hồ sơ...) -> nút hiện vòng xoay NGAY và tạm khóa,
   để người dùng biết trang đã nhận lệnh và không bấm 2 lần. Xong việc gọi lại với isBusy = false. */
function setButtonBusy(button, isBusy) {
  button.disabled = isBusy;
  button.classList.toggle("is-busy", isBusy);
}


/* ---------- 2. NÚT LÊN ĐẦU TRANG ----------
   Nút tròn nằm cố định ở góc dưới bên phải màn hình (hình dáng theo Figma).
   Vừa cuộn xuống là nút hiện ra ngay, về tới đầu trang thì ẩn đi; bấm 1 lần là cuộn về đầu trang. */
(function () {
  function setupScrollTop() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "scroll-top";
    button.id = "scroll-top";
    button.hidden = true;                    // đang ở đầu trang -> chưa cần nút
    button.setAttribute("aria-label", "Lên đầu trang");
    button.title = "Lên đầu trang";
    button.innerHTML = '<svg viewBox="0 0 16 18" width="16" height="18" aria-hidden="true"><path d="M8 17V2M2 8l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    button.addEventListener("click", function () {
      // Người dùng tắt hiệu ứng chuyển động trong hệ điều hành -> nhảy thẳng, không cuộn mượt
      const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });

    document.body.appendChild(button);

    // Đã cuộn xuống (dù chỉ 1 chút) -> hiện nút; đang ở đầu trang -> ẩn
    function updateVisibility() {
      button.hidden = window.scrollY <= 0;
    }
    updateVisibility();
    // passive: true -> báo trình duyệt hàm này không chặn thao tác cuộn, cuộn trang vẫn mượt
    window.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("resize", updateVisibility);
    // Tải lại trang khi đang ở giữa trang: trình duyệt tự cuộn về chỗ cũ sau khi tải xong
    window.addEventListener("load", updateVisibility);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupScrollTop);
  } else {
    setupScrollTop();
  }
})();
