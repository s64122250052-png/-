// cart.js (รวมครบ + ซ่อนลิงก์ OrderHistory ตามสถานะล็อกอิน + Idempotency กันออเดอร์ซ้ำ)
import { db, auth } from './firebase.js';
import {
  collection, addDoc, serverTimestamp, getDoc, doc,
  query, where, getDocs, updateDoc, limit
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", () => {
  // ---------- i18n ----------
  async function getTranslation(key) {
    const lang = localStorage.getItem("language") || "en";
    try {
      const res = await fetch(`lang/${lang}.json`);
      const translations = await res.json();
      return translations[key] || key;
    } catch {
      return key;
    }
  }

  // ---------- Element refs ----------
  const cartItems = document.getElementById("cart-items");
  const totalPriceElement = document.getElementById("total-price");
  const totalItemsElement = document.getElementById("total-items");
  const cartCount = document.getElementById("cart-count");
  const clearCart = document.getElementById("clear-cart");
  const checkoutBtn = document.getElementById("checkout");
  const paymentMethod = document.getElementById("payment-method");
  const slipUpload = document.getElementById("slip-upload-container");
  const qrPreview = document.getElementById("qr-preview");
  const slipInput = document.getElementById("payment-slip");
  const slipPreview = document.getElementById("slip-preview");
  const loginBtn = document.getElementById("login-btn");
  const logoutBtn = document.getElementById("logout-btn");
  const loginModal = document.getElementById("login-modal");
  const confirmModal = document.getElementById("confirm-modal");
  const confirmSubmit = document.getElementById("confirm-submit");
  const cancelSubmit = document.getElementById("cancel-submit");
  const couponInput = document.getElementById("coupon-input");
  const applyCouponBtn = document.getElementById("apply-coupon");
  const couponResult = document.getElementById("coupon-result");
  const discountValueElement = document.getElementById("discount-value");
  const subtotalElement = document.getElementById("subtotal-price");
  const discountAmountElement = document.getElementById("discount-amount");

  // 🔒 ลิงก์ประวัติการสั่งซื้อ — รองรับทั้งสองชื่อไฟล์ (ป้องกัน case ไม่ตรง)
  const orderHistoryLink =
    document.querySelector('a[href="OrderHistory.html"]') ||
    document.querySelector('a[href="orderhistory.html"]');
  if (orderHistoryLink) orderHistoryLink.style.display = 'none'; // ซ่อนตั้งแต่เฟรมแรกกันแว้บ

  // ---------- State ----------
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let currentDiscount = 0;
  let currentSlipUrl = "";
  let usedCouponDocId = null;
  let isSubmitting = false;

  // 🔑 Idempotency key — กันออเดอร์ซ้ำข้ามการรีเฟรช/กดย้ำ
  let orderKey = localStorage.getItem("orderKey")
    || (crypto?.randomUUID?.()
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);
  localStorage.setItem("orderKey", orderKey);

  // ---------- Auth UI ----------
  onAuthStateChanged(auth, (user) => {
    const loggedIn = !!user;
    loginBtn?.classList.toggle("hidden", loggedIn);
    logoutBtn?.classList.toggle("hidden", !loggedIn);

    // แสดง/ซ่อน “ประวัติการสั่งซื้อ” ตามสถานะล็อกอิน
    if (orderHistoryLink) {
      orderHistoryLink.style.display = loggedIn ? 'flex' : 'none';
    }
  });

  logoutBtn?.addEventListener("click", async () => {
    await auth.signOut();
    window.location.reload();
  });

  // ---------- Cart utils ----------
  function calculateTotalPrice() {
    const subtotal = cart.reduce((sum, item) => sum + parseFloat(item.price) * (item.quantity || 1), 0);
    const discountAmount = (subtotal * currentDiscount) / 100;
    const total = subtotal - discountAmount;
    subtotalElement.textContent = subtotal.toFixed(2);
    discountAmountElement.textContent = discountAmount.toFixed(2);
    totalPriceElement.textContent = total.toFixed(2);
    totalItemsElement.textContent = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

    // ปรับ badge ตะกร้าด้านข้างให้โชว์จำนวนรวมชิ้น
    if (cartCount) {
      const items = cart.reduce((s, it) => s + (it.quantity || 1), 0);
      cartCount.textContent = `(${items})`;
    }
  }

  async function renderCart() {
    cartItems.innerHTML = "";
    if (cart.length === 0) {
      const msg = await getTranslation("emptycartalert");
      cartItems.innerHTML = `<li class='text-center text-gray-500'>${msg}</li>`;
    } else {
      cart.forEach((item, index) => {
        const qty = item.quantity || 1;
        const li = document.createElement("li");
        li.className = "flex justify-between items-center p-2 border-b";
        li.innerHTML = `
          <span>${item.name} (x${qty}) - ฿${item.price}</span>
          <div class="flex items-center gap-2">
            <button class="decrease-qty" data-index="${index}" data-id="${item.id}">➖</button>
            <span>${qty}</span>
            <button class="increase-qty" data-index="${index}" data-id="${item.id}">➕</button>
            <button class="remove-item text-red-500" data-index="${index}" data-id="${item.id}">❌</button>
          </div>`;
        cartItems.appendChild(li);
      });
    }
    calculateTotalPrice();
    window.dispatchEvent(new Event('cart:updated'));
  }

  function safeQuantity(value) {
    const num = parseInt(value);
    return Number.isFinite(num) && num >= 0 ? num : 0;
    }

  // ---------- Cart actions ----------
  cartItems.addEventListener("click", async (event) => {
    const index = event.target.dataset.index;
    const item = cart[index];
    if (!item) return;

    if (event.target.classList.contains("increase-qty")) {
      const productId = event.target.dataset.id;
      if (!productId) return;

      try {
        const productSnap = await getDoc(doc(db, "products", productId));
        if (!productSnap.exists()) return;

        const product = productSnap.data();
        const currentQty = safeQuantity(item.quantity || 0);
        const stockQty = safeQuantity(product.quantity || 0);

        if (currentQty + 1 > stockQty) {
          alert(await getTranslation("stocknotenough"));
          return;
        }

        item.quantity = currentQty + 1;
      } catch (error) {
        console.error("⚠️ เกิดข้อผิดพลาดในการเช็คสต๊อก:", error);
        alert("ไม่สามารถตรวจสอบสต๊อกสินค้าได้");
        return;
      }
    } else if (event.target.classList.contains("decrease-qty")) {
      if (item.quantity > 1) {
        item.quantity--;
      } else {
        cart.splice(index, 1);
      }
    } else if (event.target.classList.contains("remove-item")) {
      cart.splice(index, 1);
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    renderCart();
  });

  clearCart?.addEventListener("click", () => {
    cart = [];
    localStorage.removeItem("cart");
    renderCart();
  });

  // ---------- Payment ----------
  slipInput?.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", "upload-slip");

    try {
      const res = await fetch("https://api.cloudinary.com/v1_1/dpgru06ox/image/upload", {
        method: "POST", body: formData
      });
      const data = await res.json();
      currentSlipUrl = data.secure_url;
      slipPreview.src = currentSlipUrl;
      slipPreview.classList.remove("hidden");
    } catch (err) {
      console.error("Slip upload failed:", err);
      alert("ไม่สามารถอัปโหลดสลิปได้ กรุณาลองใหม่");
    }
  });

  paymentMethod?.addEventListener("change", () => {
    const show = paymentMethod.value === 'transfer';
    slipUpload?.classList.toggle("hidden", !show);
    qrPreview?.classList.toggle("hidden", !show);
  });

  // ---------- Coupon ----------
  applyCouponBtn?.addEventListener("click", async () => {
    const code = couponInput.value.trim();
    if (!code) {
      alert(await getTranslation("enter_coupon"));
      return;
    }
    const q = query(collection(db, "coupons"), where("code", "==", code), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) {
      alert(await getTranslation("invalid_coupon"));
      return;
    }
    const docSnap = snap.docs[0];
    const coupon = docSnap.data();
    if (coupon.expired) {
      alert(await getTranslation("coupon_expired"));
      return;
    }
    if (coupon.discount < 0 || coupon.discount > 100) {
      alert("ส่วนลดไม่ถูกต้อง");
      return;
    }

    currentDiscount = coupon.discount || 0;
    usedCouponDocId = docSnap.id;
    couponResult.classList.remove("hidden");
    discountValueElement.textContent = currentDiscount;
    calculateTotalPrice();
  });

  // ---------- Checkout ----------
  checkoutBtn?.addEventListener("click", e => {
    e.preventDefault();
    confirmModal?.classList.remove("hidden");
  });

  cancelSubmit?.addEventListener("click", () => confirmModal?.classList.add("hidden"));

  confirmSubmit?.addEventListener("click", async () => {
    if (isSubmitting) return;
    isSubmitting = true;

    confirmSubmit.disabled = true;
    confirmSubmit.textContent = "⏳ กำลังส่ง...";

    confirmModal?.classList.add("hidden");
    await submitOrder();

    confirmSubmit.disabled = false;
    confirmSubmit.textContent = "ยืนยัน";
    isSubmitting = false;

    // สร้าง orderKey ใหม่สำหรับรอบถัดไปเสมอ
    orderKey = crypto?.randomUUID?.()
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    localStorage.setItem("orderKey", orderKey);
  });

  async function submitOrder() {
    const user = auth.currentUser;
    if (!user) {
      alert(await getTranslation("loginbeforeorder"));
      loginModal?.classList.remove("hidden");
      return;
    }

    if (cart.length === 0) {
      alert(await getTranslation("emptycartalert"));
      return;
    }

    const userSnap = await getDoc(doc(db, "users", user.uid));
    const userData = userSnap.exists() ? userSnap.data() : {};
    const { name = "", phone = "", address = "" } = userData;

    if (!address.trim()) {
      alert(await getTranslation("pleasefilladdress"));
      window.location.href = "Delivery.html";
      return;
    }

    const method = paymentMethod?.value || "cod";
    if (method === "transfer" && !currentSlipUrl) {
      alert(await getTranslation("uploadslip"));
      return;
    }

    // ⭐️⭐️ เช็คออเดอร์ซ้ำด้วย idempotencyKey ก่อนสร้าง
    const dupQ = query(
      collection(db, "orders"),
      where("uid", "==", user.uid),
      where("idempotencyKey", "==", orderKey),
      limit(1)
    );
    const dupSnap = await getDocs(dupQ);
    if (!dupSnap.empty) {
      // มีออเดอร์นี้แล้ว → ไม่สร้างซ้ำ
      alert(await getTranslation("ordersuccess"));
      localStorage.removeItem("cart");
      localStorage.removeItem("orderKey");
      window.location.href = (orderHistoryLink?.getAttribute('href')) || "orderhistory.html";
      return;
    }

    // เช็คสต๊อกก่อนตัด
    for (const item of cart) {
      const snap = await getDoc(doc(db, "products", item.id));
      if (!snap.exists()) {
        alert(`"${item.name}" ไม่มีอยู่แล้ว`);
        return;
      }
      const prod = snap.data();
      if ((item.quantity || 1) > (prod.quantity || 0)) {
        alert(`"${item.name}" มีแค่ ${prod.quantity} ชิ้น`);
        return;
      }
    }

    // สร้างออเดอร์
    await addDoc(collection(db, "orders"), {
      uid: user.uid,
      name, phone, address,
      cart,
      paymentMethod: method,
      slipUrl: currentSlipUrl || null,
      couponCode: couponInput.value.trim() || null,
      discountPercent: currentDiscount,
      totalAmount: parseFloat(totalPriceElement.textContent) || 0,
      status: "pending",
      createdAt: serverTimestamp(),
      idempotencyKey: orderKey,            // <<— บันทึกคีย์กันซ้ำ
    });

    // หักสต๊อก
    for (const item of cart) {
      const ref = doc(db, "products", item.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      const currentStock = snap.data().quantity || 0;
      const newStock = currentStock - (item.quantity || 1);
      await updateDoc(ref, { quantity: newStock < 0 ? 0 : newStock });
    }

    // ปิดคูปองถ้าใช้แล้ว
    if (usedCouponDocId) {
      await updateDoc(doc(db, "coupons", usedCouponDocId), { expired: true });
    }

    alert(await getTranslation("ordersuccess"));
    localStorage.removeItem("cart");
    localStorage.removeItem("orderKey"); // ล้างคีย์เมื่อสำเร็จ
    window.location.href = (orderHistoryLink?.getAttribute('href')) || "orderhistory.html";
  }

  // ---------- คืน stock ถ้ายกเลิก/รีโหลด (เดโม่ตามโค้ดเดิม) ----------
  window.addEventListener("beforeunload", async () => {
    for (const item of cart) {
      const ref = doc(db, "products", item.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      const currentStock = snap.data().quantity || 0;
      const updatedStock = currentStock + (item.quantity || 1);
      await updateDoc(ref, { quantity: updatedStock });
    }
    localStorage.removeItem("cart");
  });

  // ---------- Initial render ----------
  renderCart();
});
