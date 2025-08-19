import { db, auth } from './firebase.js';
import { collection, addDoc, serverTimestamp, setDoc, doc } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", () => {
  // 📌 เปิด/ปิด Sidebar
  const menuBtn   = document.getElementById("menu-btn");
  const closeBtn  = document.getElementById("close-btn");
  const sidebar   = document.getElementById("sidebar");
  const overlay   = document.getElementById("overlay");

  // 🔒 ลิงก์ 'ประวัติการสั่งซื้อ'
  const orderHistoryLink = document.querySelector('a.nav-link[href="OrderHistory.html"]');

  function toggleSidebar(show) {
    sidebar?.classList.toggle("show", show);
    overlay?.classList.toggle("show", show);
    document.body.classList.toggle("menu-open", show);
  }
  menuBtn?.addEventListener("click", () => toggleSidebar(true));
  closeBtn?.addEventListener("click", () => toggleSidebar(false));
  overlay?.addEventListener("click", () => toggleSidebar(false));

  // 📌 Dropdown Menu
  document.querySelectorAll(".dropdown-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const dropdownContent = btn.nextElementSibling;
      const arrow = btn.querySelector(".arrow, .caret");
      dropdownContent?.classList.toggle("show");
      arrow?.classList.toggle("rotate");
    });
  });

  // 📌 Login / Register Modal (mock ปุ่ม)
  const loginBtn            = document.getElementById("login-btn");
  const logoutBtn           = document.getElementById("logout-btn");
  const loginModal          = document.getElementById("login-modal");
  const registerModal       = document.getElementById("register-modal");
  const closeModal          = document.getElementById("close-modal");
  const openRegister        = document.getElementById("openRegister");
  const backToLogin         = document.getElementById("backToLogin");
  const closeRegisterModal  = document.getElementById("close-register-modal");
  const submitLogin         = document.getElementById("submit-login");
  const submitRegister      = document.getElementById("submit-register");

  // 🔧 ฟังก์ชันรวม: อัปเดต UI ตามสถานะล็อกอิน + ซ่อน/โชว์ 'ประวัติการสั่งซื้อ'
  function updateAuthUIFromFlag(flag){
    const isLoggedIn = !!flag;
    loginBtn?.classList.toggle("hidden",  isLoggedIn);
    logoutBtn?.classList.toggle("hidden", !isLoggedIn);
    // ✅ ซ่อนลิงก์ OrderHistory เมื่อยังไม่ล็อกอิน
    orderHistoryLink?.classList.toggle("hidden", !isLoggedIn);
  }

  // Modal open/close
  loginBtn?.addEventListener("click", () => loginModal?.classList.remove("hidden"));
  closeModal?.addEventListener("click", () => loginModal?.classList.add("hidden"));
  openRegister?.addEventListener("click", () => { loginModal?.classList.add("hidden"); registerModal?.classList.remove("hidden"); });
  backToLogin?.addEventListener("click", () => { registerModal?.classList.add("hidden"); loginModal?.classList.remove("hidden"); });
  closeRegisterModal?.addEventListener("click", () => registerModal?.classList.add("hidden"));

  // mock login/register ปุ่ม (เก็บ flag ไว้เฉย ๆ — ของจริงใช้ Firebase ด้านล่าง)
  submitLogin?.addEventListener("click", () => {
    localStorage.setItem("isLoggedIn", "true");
    updateAuthUIFromFlag(true);
    loginModal?.classList.add("hidden");
  });
  submitRegister?.addEventListener("click", () => {
    const email = document.getElementById("register-email")?.value;
    const password = document.getElementById("register-password")?.value;
    if (email && password) {
      alert("✅ สมัครสมาชิกสำเร็จ (Mock)");
      registerModal?.classList.add("hidden");
    } else {
      alert("❗ กรุณากรอกอีเมลและรหัสผ่านให้ครบ");
    }
  });
  logoutBtn?.addEventListener("click", () => {
    localStorage.setItem("isLoggedIn", "false");
    updateAuthUIFromFlag(false);
  });

  // เริ่มต้นจาก localStorage (ถ้าใช้ mock ชั่วคราว)
  updateAuthUIFromFlag(localStorage.getItem("isLoggedIn") === "true");

  // 📦 Cart
  const cartMenu          = document.getElementById("cart-menu");
  const cartCount         = document.getElementById("cart-count");
  const cartModal         = document.getElementById("cart-modal");
  const closeCart         = document.getElementById("close-cart");
  const cartItems         = document.getElementById("cart-items");
  const clearCart         = document.getElementById("clear-cart");
  const totalPriceElement = document.getElementById("total-price");
  const addToCartButtons  = document.querySelectorAll(".add-to-cart");

  let cart = JSON.parse(localStorage.getItem("cart")) || [];

  function updateCartCount() {
    const totalItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
    cartCount && (cartCount.textContent = `(${totalItems})`);
  }
  function calculateTotalPrice() {
    let total = cart.reduce((sum, item) => sum + parseFloat(item.price), 0);
    totalPriceElement && (totalPriceElement.textContent = total.toFixed(2));
  }
  function renderCart() {
    if (!cartItems) return;
    cartItems.innerHTML = "";
    if (cart.length === 0) {
      cartItems.innerHTML = "<li class='empty-cart'>ไม่มีสินค้าในตะกร้า</li>";
      totalPriceElement && (totalPriceElement.textContent = "0");
    } else {
      cart.forEach((item, index) => {
        const li = document.createElement("li");
        li.innerHTML = `${item.name} - ฿${item.price} <button class="remove-item" data-index="${index}">❌</button>`;
        cartItems.appendChild(li);
      });
      document.querySelectorAll(".remove-item").forEach(button => {
        button.addEventListener("click", function () {
          const index = this.dataset.index;
          cart.splice(index, 1);
          localStorage.setItem("cart", JSON.stringify(cart));
          renderCart(); updateCartCount(); calculateTotalPrice();
        });
      });
    }
    calculateTotalPrice();
  }

  addToCartButtons.forEach(button => {
    button.addEventListener("click", function () {
      const name = this.dataset.name;
      const price = this.dataset.price;
      cart.push({ name, price });
      localStorage.setItem("cart", JSON.stringify(cart));
      updateCartCount(); renderCart();
    });
  });

  cartMenu?.addEventListener("click", () => { cartModal?.classList.remove("hidden"); renderCart(); });
  closeCart?.addEventListener("click", () => cartModal?.classList.add("hidden"));
  clearCart?.addEventListener("click", () => { cart = []; localStorage.setItem("cart", JSON.stringify(cart)); renderCart(); updateCartCount(); calculateTotalPrice(); });

  updateCartCount(); calculateTotalPrice();
  window.addEventListener("storage", updateCartCount);
});

// ✅ ใช้สถานะจริงจาก Firebase Auth เพื่อควบคุมการแสดงผล (ทับ mock โดยอัตโนมัติ)
onAuthStateChanged(auth, async (user) => {
  const loginBtn         = document.getElementById("login-btn");
  const logoutBtn        = document.getElementById("logout-btn");
  const orderHistoryLink = document.querySelector('a.nav-link[href="OrderHistory.html"]');

  const authed = !!user;
  // อัปเดต UI ตามสถานะจริง
  loginBtn?.classList.toggle("hidden",  authed);
  logoutBtn?.classList.toggle("hidden", !authed);
  // ⛔ ซ่อน “ประวัติการสั่งซื้อ” เมื่อยังไม่ล็อกอิน
  orderHistoryLink?.classList.toggle("hidden", !authed);

  // (ออปชัน) ซิงค์ flag mock ให้ตรงกับสถานะจริง
  localStorage.setItem("isLoggedIn", authed ? "true" : "false");

  if (!authed) return; // ❗ หยุดที่นี่ถ้าไม่ได้ล็อกอิน เพื่อไม่ให้อ้าง user.uid ตอนเป็น null

  // ====== จากนี่ลงไป: โค้ดที่ต้องใช้ user.uid ======
  const confirmBtn = document.getElementById("confirm-order-btn");
  confirmBtn?.addEventListener("click", async (e) => {
    e.preventDefault();
    const name           = document.getElementById("name")?.value;
    const phone          = document.getElementById("phone")?.value;
    const address        = document.getElementById("address")?.value;
    const deliveryOption = document.getElementById("delivery-option")?.value;

    if (!name || !phone || !address) {
      alert("❗ กรุณากรอกข้อมูลให้ครบ");
      return;
    }

    try {
      const deliveryRef = doc(db, "users", user.uid);
      await setDoc(deliveryRef, {
        name, phone, address, deliveryOption,
        deliverySavedAt: serverTimestamp()
      }, { merge: true });

      alert("✅ บันทึกข้อมูลจัดส่งเรียบร้อยแล้ว");

      // ล้างฟอร์ม
      const reset = id => { const el = document.getElementById(id); if (el) el.value = ""; };
      reset("name"); reset("phone"); reset("address");
      const sel = document.getElementById("delivery-option");
      if (sel) sel.value = "grab";
    } catch (err) {
      console.error("❌ บันทึกข้อมูลล้มเหลว:", err);
      alert("❌ เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    }
  });

  // ✅ บันทึกอัตโนมัติเมื่อกรอกข้อมูล (autosave)
  const userRef = doc(db, "users", user.uid);
  function autoSaveInput(id, key) {
    const input = document.getElementById(id);
    input?.addEventListener("blur", async () => {
      const value = input.value.trim();
      if (value) {
        await setDoc(userRef, { [key]: value }, { merge: true });
        console.log(`📥 บันทึก ${key} แล้ว`);
      }
    });
  }
  autoSaveInput("name", "name");
  autoSaveInput("phone", "phone");
  autoSaveInput("address", "address");
});

document.addEventListener('DOMContentLoaded', () => {
  const getFile = (url = '') => {
    const u = url.split('#')[0].split('?')[0];
    const last = u.split('/').pop() || '';
    return last.toLowerCase();
  };

  let current = getFile(location.pathname);
  if (!current) current = 'home.html';
  if (current === 'index.htm') current = 'index.html';

  const links = document.querySelectorAll('.sidebar-nav .nav-link, .dropdown-content .dropdown-link');
  links.forEach(a => {
    const href = getFile(a.getAttribute('href') || '');
    if (!href) return;
    if (href === current) {
      a.classList.add('is-active');
      a.setAttribute('aria-current', 'page');
      const dd = a.closest('.dropdown');
      if (dd) dd.classList.add('open');
    }
  });
});
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.dropdown-btn');

  // ปิดเมนูอื่นที่เปิดอยู่ ถ้าคลิกนอก dropdown
  document.querySelectorAll('.dropdown.open').forEach(d => {
    if (!d.contains(e.target)) d.classList.remove('open');
  });

  // คลิกปุ่ม -> toggle .open ที่ .dropdown
  if (btn) {
    e.preventDefault();
    e.stopPropagation();
    const dd = btn.closest('.dropdown');
    const isOpen = dd.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(isOpen)); // optional a11y
  }
});



