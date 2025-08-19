// product-smoothie.js
import { db, auth } from "./firebase.js";
import {
  collection, query, where, onSnapshot, doc, getDoc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

/* ---------- helpers: ใช้ภาษา/เงิน จาก setLanguage() ---------- */
const currentLang = () => localStorage.getItem('language') || 'th';
const T = (key, params) => (window.t ? window.t(key, params) :
  key.replace(/\{(\w+)\}/g, (_, k) => params?.[k] ?? `{${k}}`));
const moneyTHB = (n) =>
  new Intl.NumberFormat(currentLang()==='en'?'en-US':'th-TH',
    { style:'currency', currency:'THB', currencyDisplay:'symbol' }
  ).format(Number(n||0));

/* 🔢 ให้ remaining มี “ตัวเลข” เสมอ */
const formatQty = (q) =>
  new Intl.NumberFormat(currentLang()==='en'?'en-US':'th-TH').format(Number(q ?? 0));
const remainingText = (q) => {
  const s = T('remaining', { qty: formatQty(q) });
  // ถ้า theme/ไฟล์แปลคืนเป็นคำเฉย ๆ แล้วไม่มีเลข ให้ fallback ใส่เลขเอง
  if (!/\d/.test(s)) {
    return currentLang()==='en' ? `In stock: ${formatQty(q)}` : `คงเหลือ: ${formatQty(q)}`;
  }
  return s;
};

/* ---------- ซ่อน/แสดงลิงก์ประวัติการสั่งซื้อ ตามสถานะล็อกอิน ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const orderLinks = document.querySelectorAll('a[href="OrderHistory.html"]');
  orderLinks.forEach(a => a.classList.add("hidden")); // กันวูบ
  onAuthStateChanged(auth, (user) => {
    const shouldHide = !user;
    orderLinks.forEach(a => a.classList.toggle("hidden", shouldHide));
  });
});

/* ---------- โหลดสินค้า Smoothie แบบเรียลไทม์ ---------- */
const productList = document.getElementById("product-list");
const q = query(collection(db, "products"), where("category", "==", "smoothie"));
let productsCache = [];

function renderProducts() {
  if (!productList) return;
  productList.innerHTML = "";
  productsCache.forEach(p => {
    const out = Number(p.quantity ?? 0) <= 0;
    const btnClasses = `add-to-cart mt-1 ${out ? 'opacity-50 cursor-not-allowed' : ''}`;
    const disabledAttr = out ? 'disabled' : '';
    const div = document.createElement("div");
    div.className = "product-card";
    div.innerHTML = `
      <img src="${p.imageUrl}" class="product-img" alt="${p.name}" />
      <h3 class="product-title">${p.name}</h3>
      <p class="product-price">${moneyTHB(p.price)}</p>
      <p class="text-sm ${out ? 'text-red-500' : 'text-gray-600'} stock-label">
        ${out ? `❌ ${T('sold_out')}` : remainingText(p.quantity)}
      </p>
      <button class="${btnClasses}" ${disabledAttr}
        data-id="${p.id}" data-name="${p.name}"
        data-price="${p.price}" data-stock="${p.quantity}">
         ${T('add_to_cart')}
      </button>
    `;
    productList.appendChild(div);
  });
}

// re-render เมื่อภาษาเปลี่ยน (มาจาก lang-switcher.js)
window.addEventListener('i18n:changed', renderProducts);

// subscribe Firestore
onSnapshot(q, (snapshot) => {
  productsCache = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  renderProducts();
});

/* ---------- กด “หยิบใส่ตะกร้า” + อัปเดตสต็อก ---------- */
document.addEventListener("click", async (e) => {
  const btn = e.target.closest?.(".add-to-cart");
  if (!btn) return;

  const productId = btn.dataset.id;
  const name = btn.dataset.name;
  const price = parseFloat(btn.dataset.price);

  const productRef = doc(db, "products", productId);
  const productSnap = await getDoc(productRef);

  if (!productSnap.exists()) return showToast(T('not_found', { name }));

  const product = productSnap.data();
  const qty = product.quantity ?? 0;
  if (qty <= 0) return showToast(T('out_of_stock_name', { name }));

  const newStock = qty - 1;

  // อัปเดต Firestore (แนะนำ runTransaction ในของจริงกัน oversell)
  await updateDoc(productRef, { quantity: newStock });

  // เก็บ revert สำหรับคืนสต็อกตอนออกจากหน้า
  const revert = JSON.parse(localStorage.getItem("revertStock")) || [];
  revert.push({ id: productId, revert: 1 });
  localStorage.setItem("revertStock", JSON.stringify(revert));

  // อัปเดตตะกร้า
  const cart = JSON.parse(localStorage.getItem("cart")) || [];
  const existing = cart.find((it) => it.id === productId);
  if (existing) {
    existing.quantity += 1;
    existing.stock = newStock;
  } else {
    cart.push({ id: productId, name, price, quantity: 1, stock: newStock });
  }
  localStorage.setItem("cart", JSON.stringify(cart));

  // ปรับ UI
  const card = btn.closest('.product-card');
  const stockLabel = card?.querySelector(".stock-label");
  if (newStock <= 0) {
    btn.disabled = true;
    btn.classList.add("opacity-50", "cursor-not-allowed");
    if (stockLabel) {
      stockLabel.textContent = `❌ ${T('sold_out')}`;
      stockLabel.classList.remove("text-gray-600");
      stockLabel.classList.add("text-red-500");
    }
  } else {
    btn.dataset.stock = newStock;
    if (stockLabel) stockLabel.textContent = remainingText(newStock);
  }

  showToast(`✅ ${T('add_to_cart')} - ${name}`);
});

/* ---------- Toast ---------- */
function showToast(message) {
  const toast = document.createElement("div");
  toast.className =
    "toast-message fixed bottom-5 left-1/2 -translate-x-1/2 bg-pink-600 text-white px-4 py-2 rounded shadow z-50 transition-opacity duration-300 opacity-0";
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("opacity-100"));
  setTimeout(() => toast.classList.remove("opacity-100"), 2500);
  setTimeout(() => toast.remove(), 3000);
}

/* ---------- คืนสต็อกเมื่อออกจากหน้า ---------- */
window.addEventListener("beforeunload", async () => {
  const reverted = JSON.parse(localStorage.getItem("revertStock")) || [];
  for (const item of reverted) {
    try {
      const productRef = doc(db, "products", item.id);
      const productSnap = await getDoc(productRef);
      if (!productSnap.exists()) continue;
      const current = productSnap.data().quantity ?? 0;
      await updateDoc(productRef, { quantity: current + (item.revert ?? 0) });
    } catch {}
  }
  localStorage.removeItem("revertStock");
});

/* ---------- ปุ่ม “ยกเลิกทั้งหมด” (ถ้ามี) ---------- */
const cancelAllBtn = document.getElementById("cancel-all");
cancelAllBtn?.addEventListener("click", async () => {
  const reverted = JSON.parse(localStorage.getItem("revertStock")) || [];
  for (const item of reverted) {
    try {
      const productRef = doc(db, "products", item.id);
      const productSnap = await getDoc(productRef);
      if (!productSnap.exists()) continue;
      const current = productSnap.data().quantity ?? 0;
      await updateDoc(productRef, { quantity: current + (item.revert ?? 0) });
    } catch {}
  }
  alert(T('restock_done', { count: reverted.length }));
  localStorage.removeItem("revertStock");
});

/* ---------- ล้าง revertStock อัตโนมัติหลัง 15 นาที ---------- */
setTimeout(() => {
  localStorage.removeItem("revertStock");
}, 900000);

/* ---------- “รอคืน” (ถ้ามี element) ---------- */
window.addEventListener("DOMContentLoaded", () => {
  const reverted = JSON.parse(localStorage.getItem("revertStock")) || [];
  const el = document.getElementById("revert-status");
  if (!el) return;
  if (reverted.length > 0) {
    el.textContent = T('revert_pending', { count: reverted.length });
    el.classList.remove("hidden");
  } else {
    el.classList.add("hidden");
  }
});

/* ---------- ไฮไลต์เมนูปัจจุบัน ---------- */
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
