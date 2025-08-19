document.addEventListener("DOMContentLoaded", () => {
  /* =============== Helpers =============== */
  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const sidebar = $("#sidebar");
  const overlay = $("#overlay");
  const openBtn  = $("#menu-btn");
  const closeBtn = $("#close-btn") || sidebar?.querySelector(".close-button");

  function toggleSidebar(show) {
    if (!sidebar || !overlay) return;
    sidebar.classList.toggle("show", show);
    overlay.classList.toggle("show", show);
    document.body.classList.toggle("menu-open", show);
    sidebar.setAttribute("aria-hidden", show ? "false" : "true");
    if (show) {
      // โฟกัสรายการแรกในเมนู
      (sidebar.querySelector("a,button") || sidebar).focus?.();
    }
  }

  /* =============== Sidebar =============== */
  openBtn?.addEventListener("click", () => toggleSidebar(true));
  closeBtn?.addEventListener("click", () => toggleSidebar(false));
  overlay?.addEventListener("click", () => toggleSidebar(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sidebar?.classList.contains("show")) toggleSidebar(false);
  });

  // Active link highlight
  const current = (location.pathname.split("/").pop() || "Home.html").toLowerCase();
  $$(".sidebar-nav .nav-link").forEach(a => {
    const href = (a.getAttribute("href") || "").toLowerCase();
    if (href && current === href) a.classList.add("is-active");
  });

  /* =============== Dropdown (.arrow / .caret) =============== */
  $$(".dropdown").forEach(dd => {
    const btn = dd.querySelector(".dropdown-btn");
    btn?.addEventListener("click", (e) => {
      e.stopPropagation();
      dd.classList.toggle("open");
      const arrow = btn.querySelector(".arrow, .caret");
      arrow?.classList.toggle("rotate", dd.classList.contains("open"));
    });
  });
  document.addEventListener("click", () => {
    $$(".dropdown.open").forEach(d => d.classList.remove("open"));
    $$(".dropdown-btn .arrow.rotate, .dropdown-btn .caret.rotate").forEach(el => el.classList.remove("rotate"));
  });

  /* =============== Auth (mock) =============== */
  const loginBtn   = $("#login-btn");
  const logoutBtn  = $("#logout-btn");
  const loginModal = $("#login-modal");
  const closeLogin = $("#close-login-modal") || $("#close-modal"); // รองรับทั้ง id เดิม/ใหม่
  const submitLogin = $("#submit-login");

  const registerModal = $("#register-modal");
  const submitRegister = $("#submit-register");
  const closeRegister  = $("#close-register-modal");
  const openRegister   = $("#openRegister");
  const backToLogin    = $("#backToLogin");

  // ป้องกัน FOUC: ซ่อนลิงก์ประวัติการสั่งซื้อไว้ก่อน
  const orderHistoryLink = document.querySelector('a[href="OrderHistory.html"]');
  if (orderHistoryLink) orderHistoryLink.style.display = "none";

  // ปุ่มเปิด/ปิดโมดัล
  loginBtn?.addEventListener("click", () => loginModal?.classList.remove("hidden"));
  closeLogin?.addEventListener("click", () => loginModal?.classList.add("hidden"));

  openRegister?.addEventListener("click", () => {
    loginModal?.classList.add("hidden");
    registerModal?.classList.remove("hidden");
  });
  backToLogin?.addEventListener("click", () => {
    registerModal?.classList.add("hidden");
    loginModal?.classList.remove("hidden");
  });
  closeRegister?.addEventListener("click", () => registerModal?.classList.add("hidden"));

  submitLogin?.addEventListener("click", () => {
    localStorage.setItem("isLoggedIn", "true");
    updateAuthUI();
    loginModal?.classList.add("hidden");
  });
  submitRegister?.addEventListener("click", () => {
    const email = $("#register-email")?.value;
    const password = $("#register-password")?.value;
    if (email && password) {
      alert("✅ สมัครสมาชิกสำเร็จ (ตัวอย่าง)");
      registerModal?.classList.add("hidden");
    } else {
      alert("⚠️ กรุณากรอกอีเมลและรหัสผ่าน");
    }
  });
  logoutBtn?.addEventListener("click", () => {
    localStorage.setItem("isLoggedIn", "false");
    updateAuthUI();
  });

  function updateAuthUI() {
    const loggedIn = localStorage.getItem("isLoggedIn") === "true";
    loginBtn?.classList.toggle("hidden", loggedIn);
    logoutBtn?.classList.toggle("hidden", !loggedIn);
    // ซ่อน/แสดงลิงก์ประวัติการสั่งซื้อ
    if (orderHistoryLink) orderHistoryLink.style.display = loggedIn ? "flex" : "none";
    // เผื่ออยากคุมหลายชิ้นในอนาคต ให้ใส่ data-auth-only กับ element นั้น ๆ
    $("[data-auth-only]")?.classList.toggle("hidden", !loggedIn);
  }
  updateAuthUI();

  /* =============== Cart =============== */
  const cartMenu  = $("#cart-menu");
  const cartCount = $("#cart-count");
  const cartModal = $("#cart-modal");
  const closeCart = $("#close-cart");
  const cartItems = $("#cart-items");
  const clearCart = $("#clear-cart");
  const totalPriceElement = $("#total-price");

  function getCart() {
    try { return JSON.parse(localStorage.getItem("cart") || "[]"); }
    catch { return []; }
  }
  function saveCart(c) {
    localStorage.setItem("cart", JSON.stringify(c));
    window.dispatchEvent(new Event("cart:updated"));
  }

  function updateCartCount() {
    const c = getCart();
    const totalItems = c.reduce((sum, it) => sum + (parseInt(it.quantity) || 1), 0);
    if (cartCount) cartCount.textContent = `(${totalItems})`;
  }

  function calculateTotalPrice() {
    const c = getCart();
    const total = c.reduce((sum, it) => {
      const q = parseInt(it.quantity) || 1;
      const p = parseFloat(it.price) || 0;
      return sum + q * p;
    }, 0);
    if (totalPriceElement) totalPriceElement.textContent = total.toFixed(2);
  }

  function renderCart() {
    if (!cartItems) return;
    const c = getCart();
    cartItems.innerHTML = "";
    if (c.length === 0) {
      cartItems.innerHTML = "<li class='empty-cart'>ไม่มีสินค้าในตะกร้า</li>";
      if (totalPriceElement) totalPriceElement.textContent = "0";
    } else {
      c.forEach((item, idx) => {
        const q = item.quantity || 1;
        const li = document.createElement("li");
        li.innerHTML = `
          ${item.name} × ${q} — ฿${(parseFloat(item.price) * q).toFixed(2)}
          <button class="remove-item" data-index="${idx}">❌</button>`;
        cartItems.appendChild(li);
      });
      $$(".remove-item").forEach(btn => {
        btn.addEventListener("click", (e) => {
          const index = parseInt(e.currentTarget.dataset.index, 10);
          const c2 = getCart();
          c2.splice(index, 1);
          saveCart(c2);
          renderCart(); updateCartCount(); calculateTotalPrice();
        });
      });
    }
    calculateTotalPrice();
  }

  // เพิ่มสินค้าจากปุ่ม dynamic .add-to-cart
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".add-to-cart");
    if (!btn) return;
    const name  = btn.dataset.name;
    const price = btn.dataset.price;
    const id    = btn.dataset.id || name; // ถ้ามี id ให้ใช้เป็น key

    const c = getCart();
    const found = c.find(it => (it.id || it.name) === id);
    if (found) {
      found.quantity = (found.quantity || 1) + 1;
    } else {
      c.push({ id, name, price, quantity: 1 });
    }
    saveCart(c);
    updateCartCount();
    renderCart();
  });

  cartMenu?.addEventListener("click", () => { cartModal?.classList.remove("hidden"); renderCart(); });
  closeCart?.addEventListener("click", () => cartModal?.classList.add("hidden"));
  clearCart?.addEventListener("click", () => { saveCart([]); renderCart(); updateCartCount(); calculateTotalPrice(); });

  updateCartCount();
  calculateTotalPrice();

  // Sync ตะกร้าข้ามแท็บ
  window.addEventListener("storage", (e) => { if (e.key === "cart") updateCartCount(); });
  window.addEventListener("cart:updated", updateCartCount);
});
