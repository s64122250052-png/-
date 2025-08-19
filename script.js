// ✅ ใช้แค่ onAuthStateChanged จาก Firebase ในไฟล์นี้
import { auth } from './firebase.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", () => {
  // ===== Sidebar Toggle =====
  const menuBtn = document.getElementById("menu-btn");
  const closeBtn = document.getElementById("close-btn");
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("overlay");

  function toggleSidebar(show) {
    sidebar?.classList.toggle("show", show);
    overlay?.classList.toggle("show", show);
    document.body.classList.toggle("menu-open", show);
  }
  menuBtn?.addEventListener("click", () => toggleSidebar(true));
  closeBtn?.addEventListener("click", () => toggleSidebar(false));
  overlay?.addEventListener("click", () => toggleSidebar(false));

  // ===== Dropdown (รองรับทั้ง .arrow และ .caret) =====
  document.querySelectorAll(".dropdown-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const dropdownContent = btn.nextElementSibling;
      const arrow = btn.querySelector(".arrow, .caret");
      dropdownContent?.classList.toggle("show");
      arrow?.classList.toggle("rotate");
    });
  });

  // ===== Cart =====
  const cartMenu  = document.getElementById("cart-menu");
  const cartCount = document.getElementById("cart-count");
  const cartModal = document.getElementById("cart-modal");
  const closeCart = document.getElementById("close-cart");
  const cartItems = document.getElementById("cart-items");
  const clearCart = document.getElementById("clear-cart");
  const totalPriceElement = document.getElementById("total-price");

  let cart = JSON.parse(localStorage.getItem("cart")) || [];

  function updateCartCount() {
    const totalItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
    if (cartCount) cartCount.textContent = `(${totalItems})`;
  }
  function calculateTotalPrice() {
    const total = cart.reduce((sum, item) => sum + parseFloat(item.price), 0);
    if (totalPriceElement) totalPriceElement.textContent = total.toFixed(2);
  }
  function renderCart() {
    if (!cartItems) return;
    cartItems.innerHTML = "";
    if (cart.length === 0) {
      cartItems.innerHTML = "<li class='empty-cart'>ไม่มีสินค้าในตะกร้า</li>";
      if (totalPriceElement) totalPriceElement.textContent = "0";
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

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (target && target.classList?.contains("add-to-cart")) {
      const name = target.dataset.name;
      const price = target.dataset.price;
      cart.push({ name, price });
      localStorage.setItem("cart", JSON.stringify(cart));
      updateCartCount(); renderCart();
    }
  });

  cartMenu?.addEventListener("click", () => { cartModal?.classList.remove("hidden"); renderCart(); });
  closeCart?.addEventListener("click", () => cartModal?.classList.add("hidden"));
  clearCart?.addEventListener("click", () => {
    cart = [];
    localStorage.setItem("cart", JSON.stringify(cart));
    renderCart(); updateCartCount(); calculateTotalPrice();
  });

  updateCartCount(); calculateTotalPrice();

  // ===== Slide Show (ถ้ามี element) =====
  const slidesContainer = document.getElementById('slides');
  const dots = document.querySelectorAll('.dot');
  if (slidesContainer && dots.length > 0) {
    let currentIndex = 0;
    const totalSlides = dots.length;

    function updateSlide() {
      slidesContainer.style.transform = `translateX(-${currentIndex * 100}%)`;
      dots.forEach((dot, i) => {
        dot.classList.remove('opacity-70'); dot.classList.add('opacity-50');
        if (i === currentIndex) { dot.classList.add('opacity-70'); dot.classList.remove('opacity-50'); }
      });
    }
    function nextSlide() { currentIndex = (currentIndex + 1) % totalSlides; updateSlide(); }
    setInterval(nextSlide, 5000);
    updateSlide();
  }

  // ===== แสดงลิงก์ "ประวัติการสั่งซื้อ" ตามสถานะ Firebase =====
  const orderHistoryLink = document.querySelector('a[href="OrderHistory.html"]');
  if (orderHistoryLink) {
    orderHistoryLink.style.display = "none";
    onAuthStateChanged(auth, (user) => {
      orderHistoryLink.style.display = user ? "flex" : "none";
    });
  }
});

// ===== Sync ตะกร้าข้ามแท็บ =====
window.addEventListener("storage", () => {
  const cart = JSON.parse(localStorage.getItem("cart")) || [];
  const totalItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const cartCountEl = document.getElementById("cart-count");
  if (cartCountEl) cartCountEl.textContent = `(${totalItems})`;
});

// ===== ไฮไลต์เมนูปัจจุบันใน Sidebar/Dropdown =====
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

// ===== helper modal (เผื่อไฟล์ auth เรียกใช้) =====
function openModal(modal){
  if (!modal) return;
  modal.classList.remove('hidden', 'closing');
  requestAnimationFrame(() => modal.classList.add('show'));
}
function closeModal(modal){
  if (!modal) return;
  modal.classList.add('closing');
  modal.classList.remove('show');
  const panel = modal.querySelector('.modal-content') || modal;
  const done = () => {
    modal.classList.add('hidden');
    modal.classList.remove('closing');
    panel.removeEventListener('animationend', done);
  };
  panel.addEventListener('animationend', done, { once: true });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) done();
}
