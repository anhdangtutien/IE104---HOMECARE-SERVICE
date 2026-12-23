/* =========================================================
   LAYOUT.JS - CHÈN HEADER / FOOTER VÀO CÁC TRANG
   Người phụ trách: THÀNH VIÊN 1

   Chức năng:
   1. Khai báo dữ liệu menu (mảng object)
   2. Tạo HTML header, footer đầy đủ, footer rút gọn
   3. Thay thẻ giữ chỗ bằng outerHTML:
        #site-header        -> topbar + header
        #site-footer        -> footer đầy đủ
        #site-footer-simple -> footer rút gọn (trang đăng ký)
   4. Đọc data-page ở <body> để tô sáng (active) đúng mục menu
   5. Nút ☰ trên điện thoại: classList.toggle để đóng/mở menu
   6. Tài khoản BÁC SĨ có khu làm việc riêng (theo Figma): header chỉ gồm
      Lịch hẹn bệnh nhân / Lịch làm việc / Hồ sơ hành nghề, footer rút gọn,
      và không vào các trang dành cho khách hàng (tự chuyển về khu làm việc)
   7. Dòng chữ ở thanh trên cùng: các câu tự luân phiên, cứ 3 giây câu sau
      trượt ngang sang trái thay câu trước (setInterval + classList)
   ========================================================= */


/* Bọc TOÀN BỘ code trong một hàm tự chạy (IIFE).
   Lý do: các file JS (home.js, dang-ky.js, dat-kham.js...) dùng chung
   một phạm vi, nếu trùng tên biến const thì báo lỗi "already been declared".
   Biến khai báo bên trong hàm này không "rò ra ngoài" nên không đụng ai. */
(function () {

  // Tài khoản đang đăng nhập (js/dang-nhap.js lưu vào localStorage), chưa đăng nhập -> null.
  // try...catch: trình duyệt chặn localStorage (ẩn danh) thì coi như chưa đăng nhập
  let loggedInUser = null;
  try {
    loggedInUser = JSON.parse(localStorage.getItem("homecare_user"));
  } catch (error) {
    loggedInUser = null;
  }
  const isDoctorUser = loggedInUser !== null && loggedInUser.role === "bac-si";

  /* ---------- 0. KHU LÀM VIỆC CỦA BÁC SĨ ----------
     Theo Figma, tài khoản bác sĩ chỉ làm việc với bệnh nhân của mình:
     không đặt lịch, không đăng ký làm bác sĩ lần nữa. Vì vậy bác sĩ chỉ mở được
     trang hồ sơ (khu làm việc) và trang xem trước hồ sơ công khai;
     mở trang khác thì chuyển về "Lịch hẹn bệnh nhân".
     Tên trang lấy từ đường dẫn: "/dat-kham.html" -> "dat-kham", "/" -> "index". */
  const currentFile = (window.location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
  const DOCTOR_PAGES = ["ho-so", "chi-tiet-bac-si", "dang-nhap"];
  if (isDoctorUser && DOCTOR_PAGES.includes(currentFile) === false) {
    window.location.replace("ho-so.html#lich-kham");
    return;                       // dừng, không vẽ header/footer của trang sắp rời đi
  }

  /* ---------- 1. DỮ LIỆU MENU ----------
     page     : khớp với data-page ở <body> (trang nào có data-page này
                thì mục menu tương ứng sẽ được tô sáng)
     text     : chữ hiển thị
     link     : đường dẫn ("#" = trang chưa làm)
     children : (không bắt buộc) danh sách menu con
     extraPages : (không bắt buộc) các data-page khác cũng tô sáng mục này */
  /* Theo Figma: menu KHÔNG có "Trang chủ" (bấm logo để về trang chủ),
     nên trang chủ (data-page="home") không có mục nào được tô sáng. */
  const menuItems = [
    {
      page: "dat-kham",
      extraPages: ["dich-vu"],
      text: "Dịch vụ",
      link: "dich-vu.html",
      children: [
        { text: "Đặt khám tại nhà", link: "dat-kham.html" },
        { text: "Tư vấn online", link: "dich-vu.html#goi-video" },
        { text: "Đặt lịch xét nghiệm", link: "dich-vu.html#xet-nghiem" },
        { text: "Gói chăm sóc định kỳ", link: "goi-cham-soc.html" }
      ]
    },
    { page: "bac-si", text: "Bác sĩ", link: "dat-kham.html" },
    { page: "goi-cham-soc", text: "Gói chăm sóc", link: "goi-cham-soc.html" },
    // AI prompt: "Header và điều hướng: bỏ trang Tin tức" – đã xóa mục "Tin tức"
    // cùng các file tin-tuc.html, css/tin-tuc.css, js/tin-tuc.js
    {
      page: "huong-dan",
      text: "Hướng dẫn",
      link: "huong-dan.html",
      children: [
        { text: "Cách đặt lịch khám", link: "huong-dan.html#dat-lich" },
        { text: "Câu hỏi thường gặp", link: "huong-dan.html#cau-hoi" },
        { text: "Chính sách hoàn tiền", link: "huong-dan.html#hoan-tien" }
      ]
    },
    {
      page: "lien-he",
      text: "Liên hệ hợp tác",
      link: "contact.html",
      children: [
        { text: "Giới thiệu HomeCare", link: "about.html" },
        { text: "Hợp tác cùng HomeCare", link: "contact.html#hop-tac" },
        { text: "Liên hệ", link: "contact.html" }
      ]
    }
  ];

  // Menu của bác sĩ: mỗi mục mở 1 khung trong trang hồ sơ (ho-so.html#ten-khung).
  // panel = id của khung -> js/ho-so.js dùng để tô sáng mục đang mở
  const doctorMenuItems = [
    { panel: "lich-kham", text: "Lịch hẹn bệnh nhân", link: "ho-so.html#lich-kham" },
    { panel: "lich-lam-viec", text: "Lịch làm việc", link: "ho-so.html#lich-lam-viec" },
    { panel: "ho-so-hanh-nghe", text: "Hồ sơ hành nghề", link: "ho-so.html#ho-so-hanh-nghe" }
  ];

  // Khách hàng đã đăng nhập: thêm mục "Lịch hẹn của tôi" vào cuối menu để mở nhanh danh sách lịch đã đặt.
  // panel = id của khung trong trang hồ sơ -> js/ho-so.js tô sáng mục này khi khung đó đang mở
  if (loggedInUser !== null && isDoctorUser === false) {
    menuItems.push({ panel: "lich-hen", text: "Lịch hẹn của tôi", link: "ho-so.html#lich-hen" });
  }

  // data-page="..." ở thẻ <body> -> lấy bằng dataset.page
  // (trang không có data-page, VD trang đăng ký, thì kết quả là undefined)
  const currentPage = document.body.dataset.page;

  // Năm hiện tại, dùng cho dòng bản quyền
  const currentYear = new Date().getFullYear();

  // Nút ở thanh trên cùng (theo Figma):
  // - Chưa đăng nhập: "Tài khoản" -> trang đăng nhập
  // - Đã đăng nhập  : nút bánh răng (cài đặt tài khoản) + nút "Hồ sơ cá nhân"
  //   Khách hàng -> khung Lịch hẹn của tôi (việc hay xem nhất), Bác sĩ -> khung Hồ sơ hành nghề
  let accountButtonHTML = `
    <a href="dang-nhap.html" class="btn btn-outline btn-pill btn-small">
      <i class="fa-regular fa-user"></i> Tài khoản
    </a>`;
  if (loggedInUser !== null) {
    const profileLink = isDoctorUser ? "ho-so.html#ho-so-hanh-nghe" : "ho-so.html#lich-hen";
    accountButtonHTML = `
      <div class="topbar-actions">
        <a href="ho-so.html#cai-dat" class="btn-settings" id="settings-link" title="Cài đặt tài khoản" aria-label="Cài đặt tài khoản">
          <i class="fa-solid fa-gear"></i>
        </a>
        <a href="${profileLink}" class="btn btn-outline btn-pill btn-small" id="account-link">
          <i class="fa-regular fa-circle-user"></i> <span>Hồ sơ cá nhân</span>
        </a>
      </div>`;
  }

  // Nút hành động nổi bật (CTA) ở menu của khách hàng. Header bác sĩ không có nút này
  const ctaButtonHTML = isDoctorUser
    ? ""
    : `
      <a href="dat-kham.html" class="btn btn-primary header-cta">
        <i class="fa-regular fa-calendar-check"></i> Đặt lịch khám
      </a>`;


  /* ---------- 2. TẠO HTML ---------- */

  // Tạo các thẻ <li> của menu từ mảng menuItems
  function createMenuHTML() {
    let html = "";

    // Bác sĩ: 3 mục của khu làm việc. Trang xem trước hồ sơ thuộc mục "Hồ sơ hành nghề"
    if (isDoctorUser) {
      for (const item of doctorMenuItems) {
        const isPreviewPage = currentFile === "chi-tiet-bac-si" && item.panel === "ho-so-hanh-nghe";
        html += `
          <li class="nav-item">
            <a href="${item.link}" class="nav-link${isPreviewPage ? " active" : ""}" data-panel="${item.panel}">${item.text}</a>
          </li>`;
      }
      return html;
    }

    for (const item of menuItems) {
      // Mục nào có page trùng với data-page của trang hiện tại -> thêm class "active"
      let activeClass = "";
      const isExtraPage = item.extraPages !== undefined && item.extraPages.includes(currentPage);
      if (item.page === currentPage || isExtraPage) {
        activeClass = " active";
      }

      if (item.children === undefined) {
        // Mục thường (không có menu con). Mục mở 1 khung của trang hồ sơ thì có thêm data-panel
        const panelAttr = item.panel !== undefined ? ` data-panel="${item.panel}"` : "";
        html += `
          <li class="nav-item">
            <a href="${item.link}" class="nav-link${activeClass}"${panelAttr}>${item.text}</a>
          </li>`;
      } else {
        // Mục có menu con: ghép các link con lại trước
        let subHTML = "";
        for (const child of item.children) {
          subHTML += `<li><a href="${child.link}">${child.text}</a></li>`;
        }

        html += `
          <li class="nav-item">
            <a href="${item.link}" class="nav-link${activeClass}">
              ${item.text} <i class="fa-solid fa-chevron-down"></i>
            </a>
            <ul class="submenu">${subHTML}</ul>
          </li>`;
      }
    }

    return html;
  }

  // --- Dòng chữ ở thanh trên cùng: các câu tự luân phiên (câu 1 -> câu 2 -> câu 3 -> quay lại câu 1),
  // câu sau trượt ngang từ phải sang trái thay câu trước. Muốn đổi nội dung, thêm hay bớt câu
  // thì chỉ cần sửa mảng này. Phần đổi câu nằm ở mục 6 cuối file, hiệu ứng trượt ở css/layout.css.
  const topbarMessages = [
    "Chào mừng bạn đến với HomeCare – Chăm sóc sức khỏe tại nhà",
    "Bác sĩ, điều dưỡng đến tận nhà – Đúng giờ hẹn, minh bạch chi phí",
    "Hotline 1900 1234 hỗ trợ 24/7 – Phục vụ toàn TP. Thủ Đức"
  ];
  let topbarMessagesHTML = "";
  for (let i = 0; i < topbarMessages.length; i++) {
    // Câu đầu tiên có sẵn class is-current để hiện ngay khi vừa mở trang
    const currentClass = i === 0 ? " is-current" : "";
    topbarMessagesHTML += `<span class="topbar-message${currentClass}">${topbarMessages[i]}</span>`;
  }

  // --- Header: gồm 2 phần liền nhau là topbar (cuộn đi) và header (dính đầu trang) ---
  const headerHTML = `
    <div class="topbar">
      <div class="container topbar-inner">
        <p class="topbar-welcome">${topbarMessagesHTML}</p>
        ${accountButtonHTML}
      </div>
    </div>

    <header class="main-header">
      <div class="container header-inner">

        <a href="${isDoctorUser ? "ho-so.html#lich-kham" : "index.html"}" class="site-logo">
          <span class="site-logo-icon"><i class="fa-solid fa-house-medical"></i></span>
          HomeCare
        </a>

        <a href="tel:19001234" class="header-hotline">
          <span class="header-hotline-icon"><i class="fa-solid fa-phone"></i></span>
          <span>
            <small>${isDoctorUser ? "Hỗ trợ bác sĩ" : "Tư vấn/Đặt lịch"}</small>
            <strong>1900 1234</strong>
          </span>
        </a>

        <!-- Nút ☰: chỉ hiện trên màn hình nhỏ (xem layout.css) -->
        <button type="button" class="menu-toggle" id="menu-toggle" aria-label="Mở menu" aria-expanded="false">
          <i class="fa-solid fa-bars" id="menu-icon"></i>
        </button>

        <nav class="main-nav" id="main-nav">
          <ul class="nav-list">${createMenuHTML()}</ul>
          ${ctaButtonHTML}
        </nav>

      </div>
    </header>`;

  // --- Các cột link của footer: khách hàng có "Dịch vụ" + "Hỗ trợ", bác sĩ có "Khu làm việc" ---
  let footerColumnsHTML = `
        <div>
          <h4 class="footer-title">Dịch vụ</h4>
          <ul class="footer-links">
            <li><a href="dat-kham.html">Khám tại nhà</a></li>
            <li><a href="dich-vu.html#goi-video">Tư vấn online</a></li>
            <li><a href="dich-vu.html#xet-nghiem">Xét nghiệm tại nhà</a></li>
            <li><a href="goi-cham-soc.html">Gói chăm sóc định kỳ</a></li>
          </ul>
        </div>

        <div>
          <h4 class="footer-title">Hỗ trợ</h4>
          <ul class="footer-links">
            <li><a href="huong-dan.html#dat-lich">Hướng dẫn đặt lịch</a></li>
            <li><a href="huong-dan.html#cau-hoi">Câu hỏi thường gặp</a></li>
            <li><a href="huong-dan.html#hoan-tien">Chính sách hoàn tiền</a></li>
            <li><a href="huong-dan.html#dieu-khoan">Điều khoản sử dụng</a></li>
          </ul>
        </div>`;
  if (isDoctorUser) {
    let workspaceLinks = "";
    for (const item of doctorMenuItems) {
      workspaceLinks += `<li><a href="${item.link}">${item.text}</a></li>`;
    }
    footerColumnsHTML = `
        <div>
          <h4 class="footer-title">Khu làm việc</h4>
          <ul class="footer-links">${workspaceLinks}</ul>
        </div>`;
  }

  // --- Footer đầy đủ (trang chủ, trang đặt khám) ---
  const footerHTML = `
    <footer class="site-footer${isDoctorUser ? " site-footer-doctor" : ""}">
      <div class="container footer-top">

        <div class="footer-brand">
          <a href="${isDoctorUser ? "ho-so.html#lich-kham" : "index.html"}" class="footer-logo">
            <span class="footer-logo-icon"><i class="fa-solid fa-house-medical"></i></span>
            HomeCare
          </a>
          <p>
            Nền tảng đặt lịch chăm sóc sức khỏe tại nhà – kết nối gia đình bạn
            với đội ngũ bác sĩ và điều dưỡng chuyên nghiệp.
          </p>
        </div>

        ${footerColumnsHTML}

        <div>
          <h4 class="footer-title">Liên hệ</h4>
          <ul class="footer-contact">
            <li><strong>Hotline:</strong> 1900 1234</li>
            <li><strong>Email:</strong> support@homecare.vn</li>
            <li><strong>Địa chỉ:</strong> Khu phố 6, P. Linh Trung, TP. Thủ Đức</li>
          </ul>
        </div>

      </div>

      <div class="footer-bottom">
        <div class="container">
          <p>© ${currentYear} HomeCare – Đồ án IE106, Nhóm 9, Trường ĐH Công nghệ Thông tin – ĐHQG TP.HCM</p>
        </div>
      </div>
    </footer>`;

  // --- Footer rút gọn (2 trang đăng ký) ---
  const footerSimpleHTML = `
    <footer class="footer-simple">
      <div class="container footer-simple-inner">
        <div>
          <a href="index.html" class="footer-simple-logo">HomeCare</a>
          <p>© ${currentYear} HomeCare. Đồ án Thiết kế giao diện (IE106)</p>
        </div>
        <ul class="footer-simple-links">
          <li><a href="huong-dan.html#bao-mat">Chính sách bảo mật</a></li>
          <li><a href="huong-dan.html#dieu-khoan">Điều khoản</a></li>
          <li><a href="contact.html">Hỗ trợ</a></li>
        </ul>
      </div>
    </footer>`;


  /* ---------- 3. THAY THẺ GIỮ CHỖ BẰNG HTML THẬT ----------
     outerHTML = "toàn bộ thẻ, tính cả chính nó".
     Gán outerHTML nghĩa là THAY LUÔN thẻ giữ chỗ (<div id="site-header">)
     bằng HTML mới. Khác với innerHTML (chỉ đổi phần BÊN TRONG thẻ):
     nếu dùng innerHTML thì header sẽ nằm lọt trong thẻ div bọc ngoài,
     khiến position: sticky chỉ chạy được trong phạm vi cái div đó.     */
  function insertLayout(placeholderId, html) {
    const placeholder = document.getElementById(placeholderId);

    // Trang không có thẻ giữ chỗ này (VD: trang đăng ký không có header) -> bỏ qua
    if (placeholder === null) {
      return;
    }

    placeholder.outerHTML = html;
  }

  insertLayout("site-header", headerHTML);
  insertLayout("site-footer", footerHTML);
  insertLayout("site-footer-simple", footerSimpleHTML);

  // Tên tài khoản hiện khi rê chuột vào nút "Hồ sơ cá nhân". Gán bằng thuộc tính title
  // (không chèn vào HTML) vì tên do người dùng tự gõ có thể chứa ký tự < >
  const accountLink = document.getElementById("account-link");
  if (accountLink !== null) {
    accountLink.title = loggedInUser.name || loggedInUser.username || "Hồ sơ cá nhân";
  }

  // Đang ở trang hồ sơ mà bấm nút bánh răng / "Hồ sơ cá nhân": trình duyệt chỉ đổi #... trên
  // thanh địa chỉ chứ không tải lại trang -> js/ho-so.js nghe sự kiện hashchange để mở đúng khung


  /* ---------- 4. NÚT ☰ ĐÓNG / MỞ MENU TRÊN ĐIỆN THOẠI ----------
     Phải lấy các phần tử SAU khi đã chèn header ở bước 3,
     vì trước đó nút ☰ chưa tồn tại trong trang.                    */
  const menuToggle = document.getElementById("menu-toggle");
  const mainNav = document.getElementById("main-nav");
  const menuIcon = document.getElementById("menu-icon");

  // Trang không có header thì menuToggle là null -> không làm gì
  if (menuToggle !== null) {
    menuToggle.addEventListener("click", function () {
      // classList.toggle("open"): chưa có class "open" thì THÊM, có rồi thì GỠ.
      // Hàm trả về true nếu sau khi toggle menu đang mở.
      const isOpen = mainNav.classList.toggle("open");

      // Đổi icon: đang mở -> dấu X, đang đóng -> 3 gạch
      if (isOpen) {
        menuIcon.className = "fa-solid fa-xmark";
      } else {
        menuIcon.className = "fa-solid fa-bars";
      }

      // Báo cho trình đọc màn hình biết menu đang mở hay đóng
      menuToggle.setAttribute("aria-expanded", isOpen);
    });
  }


  /* ---------- 5. LINK CHƯA LÀM (href="#") ----------
     Giống trang đăng nhập: bấm vào thì báo "đang phát triển"
     thay vì nhảy lên đầu trang. Chỉ áp dụng cho link trong
     header/footer, không đụng link "#" của form đăng ký.            */
  const unfinishedLinks = document.querySelectorAll(
    '.main-header a[href="#"], .site-footer a[href="#"], .footer-simple a[href="#"]'
  );

  for (const link of unfinishedLinks) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      // Popup "Sắp ra mắt" (js/tien-ich.js); trang chưa nạp file đó thì dùng alert
      if (typeof showComingSoon === "function") {
        showComingSoon();
      } else {
        alert("Chức năng này đang được phát triển!");
      }
    });
  }


  /* ---------- 6. DÒNG CHỮ LUÂN PHIÊN Ở THANH TRÊN CÙNG ----------
     Cứ 3 giây đổi sang câu kế tiếp bằng cách đổi class, hết câu cuối
     thì quay lại câu đầu (hiệu ứng trượt viết ở css/layout.css):
       is-current   : câu đang hiện
       is-leaving   : câu vừa hết lượt, đang trượt ra bên trái
       (không class): câu đứng chờ ngoài khung, bên phải               */
  const topbarWelcome = document.querySelector(".topbar-welcome");
  const topbarMessageItems = document.querySelectorAll(".topbar-message");
  const TOPBAR_MESSAGE_TIME = 3000;     // mỗi câu hiện 3 giây (gồm cả 0.6 giây trượt vào)
  let topbarMessageIndex = 0;           // vị trí của câu đang hiện trong danh sách

  function showNextTopbarMessage() {
    // Đang rê chuột vào dòng chữ (người dùng đang đọc) hoặc đang ở tab khác -> giữ nguyên câu hiện tại
    if (topbarWelcome.matches(":hover") || document.hidden) {
      return;
    }

    const currentMessage = topbarMessageItems[topbarMessageIndex];
    topbarMessageIndex = (topbarMessageIndex + 1) % topbarMessageItems.length;     // hết câu cuối -> về câu đầu
    const nextMessage = topbarMessageItems[topbarMessageIndex];

    // Câu sắp hiện có thể còn nằm bên trái (đã trượt ra ở vòng trước): gỡ is-leaving để nó về chỗ chờ bên phải.
    // Đọc offsetWidth để trình duyệt áp dụng vị trí chờ ngay lúc này; thiếu dòng đó câu sẽ trượt vào từ bên trái.
    nextMessage.classList.remove("is-leaving");
    void nextMessage.offsetWidth;

    currentMessage.classList.remove("is-current");
    currentMessage.classList.add("is-leaving");
    nextMessage.classList.add("is-current");
  }

  // Trang không có header (đăng nhập, đăng ký) hoặc chỉ có 1 câu thì không có gì để đổi
  if (topbarMessageItems.length > 1) {
    setInterval(showNextTopbarMessage, TOPBAR_MESSAGE_TIME);
  }

})();
