import { db, auth } from "./firebase.js";
import {
  collection, query, where, onSnapshot, doc, getDoc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

/* ======================================================
   🌐 i18n: ใช้ร่วมกับ setLanguage(lang)
   - แหล่งความจริงของภาษา: localStorage('language') จาก lang-switcher.js
   - ใช้ window.t(key, params) ที่ถูกประกาศใน lang-switcher.js
   - มี fallback คำแปลในไฟล์ เผื่อ JSON ยังไม่โหลด
====================================================== */
const FALLBACK = {
  th: {
    add_to_cart: "หยิบใส่ตะกร้า",
    sold_out: "สินค้าหมด",
    remaining: "คงเหลือ: {qty}",
    not_found: "❌ ไม่พบสินค้า {name}",
    out_of_stock_name: "❌ {name} สินค้าหมด",
    restock_done: "✅ คืนสินค้า {count} รายการเรียบร้อย",
    revert_pending: "📦 มีสินค้า {count} รายการที่รอคืน"
  },
  en: {
    add_to_cart: "Add to cart",
    sold_out: "Sold out",
    remaining: "In stock: {qty}",
    not_found: "❌ Product not found {name}",
    out_of_stock_name: "❌ {name} is out of stock",
    restock_done: "✅ Returned {count} item(s)",
    revert_pending: "📦 {count} item(s) pending return"
  }
};

const currentLang = () =>
  localStorage.getItem("language") ||
  ((navigator.language || "").toLowerCase().startsWith("th") ? "th" : "en");

function T(key, params){
  if (typeof window.t === 'function') return window.t(key, params);
  let raw = (FALLBACK[currentLang()] && FALLBACK[currentLang()][key]) || key;
  if (params) raw = raw.replace(/\{(\w+)\}/g, (_, k) => params?.[k] ?? `{${k}}`);
  return raw;
}

function moneyTHB(n){
  return new Intl.NumberFormat(
    currentLang()==='en' ? 'en-US' : 'th-TH',
    { style:'currency', currency:'THB', currencyDisplay:'symbol' }
  ).format(Number(n||0));
}

/* ===== 🔢 helpers เพื่อให้ remaining มี “ตัวเลข” เสมอ ===== */
function formatQty(q){
  return new Intl.NumberFormat(
    currentLang()==='en' ? 'en-US' : 'th-TH'
  ).format(Number(q ?? 0));
}
function remainingText(q){
  const fromDict = T('remaining', { qty: formatQty(q) });
  // ถ้าไฟล์แปลคืนมาเป็นคำว่า 'remaining' เฉย ๆ (ไม่มีเลข) → ใช้ fallback มาตรฐาน
  if (!/\d/.test(fromDict)) {
    return currentLang()==='en'
      ? `In stock: ${formatQty(q)}`
      : `คงเหลือ: ${formatQty(q)}`;
  }
  return fromDict;
}

/* ======================================================
   👁️ แสดงลิงก์ OrderHistory เมื่อผู้ใช้ล็อกอิน
====================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const orderLinks = document.querySelectorAll('a[href="OrderHistory.html"]');
  orderLinks.forEach(a => a.classList.add("hidden")); // กันวูบ
  onAuthStateChanged(auth, (user) => {
    orderLinks.forEach(a => a.classList.toggle("hidden", !user));
  });
});

/* ======================================================
   🛒 ดึงและแสดงสินค้า (category = bakery)
   * ถ้าเป็นหน้า Smoothie ให้เปลี่ยน 'bakery' -> 'smoothie'
====================================================== */
const productList = document.getElementById("product-list");
const q = query(collection(db, "products"), where("category", "==", "bakery"));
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
        data-id="${p.id}"
        data-name="${p.name}"
        data-price="${p.price}"
        data-stock="${p.quantity}">
         ${T('add_to_cart')}
      </button>
    `;
    productList.appendChild(div);
  });
}

// re-render เมื่อภาษาเปลี่ยน (มาจาก lang-switcher.js → setLanguage())
window.addEventListener('i18n:changed', renderProducts);

// subscribe Firestore: อัปเดต cache + render
onSnapshot(q, (snapshot) => {
  productsCache = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  renderProducts();
});

/* ======================================================
   ➕ Add to cart + อัปเดตสต็อก/ตะกร้า
====================================================== */
document.addEventListener("click", async (e) => {
  const button = e.target.closest?.(".add-to-cart");
  if (!button) return;

  const productId = button.dataset.id;
  const name = button.dataset.name;
  const price = parseFloat(button.dataset.price);

  const productRef = doc(db, "products", productId);
  const productSnap = await getDoc(productRef);

  if (!productSnap.exists()) {
    showToast(T('not_found', { name }));
    return;
  }

  const product = productSnap.data();
  const qty = product.quantity ?? 0;
  if (qty <= 0) {
    showToast(T('out_of_stock_name', { name }));
    return;
  }

  const newStock = qty - 1;
  await updateDoc(productRef, { quantity: newStock });

  // เก็บ revert ไว้คืนถ้าปิดหน้า
  const revert = JSON.parse(localStorage.getItem("revertStock")) || [];
  revert.push({ id: productId, revert: 1 });
  localStorage.setItem("revertStock", JSON.stringify(revert));

  // อัปเดตตะกร้า (localStorage)
  const cart = JSON.parse(localStorage.getItem("cart")) || [];
  const existing = cart.find(item => item.id === productId);
  if (existing) {
    existing.quantity += 1;
    existing.stock = newStock;
  } else {
    cart.push({ id: productId, name, price, quantity: 1, stock: newStock });
  }
  localStorage.setItem("cart", JSON.stringify(cart));

  // อัปเดต UI (ป้าย remaining แสดงตัวเลขเสมอ)
  const stockP = button.closest('.product-card')?.querySelector('.stock-label');
  if (newStock <= 0) {
    button.disabled = true;
    button.classList.add("opacity-50", "cursor-not-allowed");
    if (stockP) {
      stockP.textContent = `❌ ${T('sold_out')}`;
      stockP.classList.remove("text-gray-600");
      stockP.classList.add("text-red-500");
    }
  } else {
    button.dataset.stock = newStock;
    if (stockP) stockP.textContent = remainingText(newStock);
  }
});

/* ======================================================
   🔔 Toast
====================================================== */
function showToast(message) {
  const toast = document.createElement("div");
  toast.className =
    "toast-message fixed bottom-5 left-1/2 transform -translate-x-1/2 bg-pink-600 text-white px-4 py-2 rounded shadow z-50 transition-opacity duration-300 opacity-0";
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("opacity-100"));
  setTimeout(() => toast.classList.remove("opacity-100"), 2500);
  setTimeout(() => toast.remove(), 3000);
}

/* ======================================================
   🔁 คืนสต็อกอัตโนมัติ & ปุ่มยกเลิกทั้งหมด
====================================================== */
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

// ล้าง revertStock อัตโนมัติหลัง 15 นาที
setTimeout(() => { localStorage.removeItem("revertStock"); }, 900000);

/* ======================================================
   ℹ️ “รอคืน” (ถ้ามี element)
====================================================== */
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

/* ======================================================
   🧭 ไฮไลต์เมนูปัจจุบัน
====================================================== */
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
