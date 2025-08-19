import { auth, db } from './firebase.js';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

// ✅ รับผลลัพธ์ตอนผู้ใช้ถูกพาไป Google แล้ว redirect กลับมา
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const rr = await getRedirectResult(auth);
    if (rr?.user) {
      const user = rr.user;
      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          name: user.displayName || "",
          email: user.email || "",
          role: "user",
          createdAt: serverTimestamp(),
        });
      }
      // ไปหน้าหลักหรือปิด modal ตามต้องการ
      window.location.href = "Home.html";
    }
  } catch (e) {
    console.error('getRedirectResult:', e?.code, e?.message);
    alert('Google Sign-in failed: ' + (e?.message || e));
  }
});

// 🔘 ผูกปุ่ม Google
document.getElementById("google-login-btn")?.addEventListener("click", async () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    // ให้เซสชันอยู่ต่อหลังรีเฟรช
    await setPersistence(auth, browserLocalPersistence);

    // ลอง popup ก่อน
    const result = await signInWithPopup(auth, provider);
    const user = result?.user;
    if (user) {
      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          name: user.displayName || "",
          email: user.email || "",
          role: "user",
          createdAt: serverTimestamp(),
        });
      }
      window.location.href = "Home.html";
      return;
    }
  } catch (error) {
    console.warn("signInWithPopup:", error?.code, error?.message);

    // 🔁 ถ้า popup ถูกบล็อก/ไม่รองรับ ให้สลับไป redirect
    if (
      error?.code === "auth/popup-blocked" ||
      error?.code === "auth/popup-closed-by-user" ||
      error?.code === "auth/operation-not-supported-in-this-environment"
    ) {
      try {
        await signInWithRedirect(auth, provider); // กลับมาแล้ว getRedirectResult จะจัดการให้
        return;
      } catch (e2) {
        console.error("signInWithRedirect:", e2?.code, e2?.message);
        alert('Google Sign-in failed: ' + (e2?.message || e2));
        return;
      }
    }

    // อื่น ๆ
    alert('Google Sign-in failed: ' + (error?.message || error));
  }
});
