// 🧩 Firebase instances
import { auth, db } from './firebase.js';

// 🔐 Auth APIs
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,      // ✅ เพิ่ม
  getRedirectResult,       // ✅ เพิ่ม
  setPersistence,          // ✅ เพิ่ม
  browserLocalPersistence, // ✅ เพิ่ม
  sendPasswordResetEmail,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

// 🗃️ Firestore APIs
import {
  doc, setDoc, getDoc, serverTimestamp,
  collection, getDocs
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

/* ======================================================
   ✨ Nice Alert v2 (single block) — success/error/info/warning
   ใช้: await niceSuccess("ข้อความ", "รายละเอียด", 1200)
        await niceWarn("กรุณากรอก...", "", { lock:true })
====================================================== */
(() => {
  const STYLE_ID = 'nice-alert-style-v2';
  const CSS = `
  :root{--surface:rgba(255,255,255,.92);--border:rgba(0,0,0,.08);--text:#111827;--muted:#6b7280;
        --ok:#10b981;--err:#ef4444;--info:#3b82f6;--warn:#f59e0b}
  @media (prefers-color-scheme: dark){
    :root{--surface:rgba(17,24,39,.92);--border:rgba(255,255,255,.08);--text:#e5e7eb;--muted:#9ca3af}
  }
  .na-ov{position:fixed;inset:0;display:grid;place-items:center;background:rgba(15,23,42,.45);
         backdrop-filter:blur(6px);z-index:9999;animation:fade .15s ease-out}
  .na-card{width:min(92vw,440px);border-radius:20px;border:1px solid var(--border);background:var(--surface);
           box-shadow:0 20px 60px rgba(0,0,0,.25);padding:22px 20px;animation:pop .18s ease-out}
  .na-head{display:flex;gap:12px;align-items:center;margin-bottom:8px}
  .na-ttl{font-weight:800;font-size:1.05rem;color:var(--text)}
  .na-msg{color:var(--muted);margin:.25rem 0 .75rem;word-break:break-word}
  .na-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}
  .na-btn{appearance:none;border:none;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer}
  .na-ok{color:#fff;background:linear-gradient(135deg,#ec4899,#a78bfa);box-shadow:0 8px 20px rgba(236,72,153,.35)}
  .na-ok:active{transform:translateY(1px)}
  .na-ico{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;flex:0 0 42px}
  .na-ico svg{width:22px;height:22px}
  .na-ico.ok{background:rgba(16,185,129,.12);color:var(--ok)}
  .na-ico.err{background:rgba(239,68,68,.12);color:var(--err)}
  .na-ico.info{background:rgba(59,130,246,.12);color:var(--info)}
  .na-ico.warn{background:rgba(245,158,11,.14);color:var(--warn)}
  @keyframes pop{from{transform:translateY(10px) scale(.98);opacity:0}to{transform:none;opacity:1}}
  @keyframes fade{from{opacity:0}to{opacity:1}}
  `;
  const ICON = {
    success:`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>`,
    error:`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 1 21h22L12 2zm1 14h-2v2h2v-2zm0-8h-2v6h2V8z"/></svg>`,
    info:`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 7h2v2h-2V7zm0 4h2v6h-2v-6zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/></svg>`,
    warning:`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M1 21h22L12 2 1 21zm12-3h-2v2h2v-2zm0-8h-2v6h2V10z"/></svg>`
  };
  function ensureStyle(){
    if(document.getElementById(STYLE_ID)) return;
    const s=document.createElement('style'); s.id=STYLE_ID; s.textContent=CSS; document.head.appendChild(s);
  }
  window.niceAlert = function({type='info', title='แจ้งเตือน', message='', okText='ตกลง', autoCloseMs=0, lock=false} = {}){
    ensureStyle();
    return new Promise(resolve=>{
      const ov=document.createElement('div'); ov.className='na-ov'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true');
      const card=document.createElement('div'); card.className='na-card';
      const cls = (type==='success'?'ok':type==='error'?'err':type==='warning'?'warn':'info');
      card.innerHTML = `
        <div class="na-head">
          <div class="na-ico ${cls}">${ICON[type]||ICON.info}</div>
          <div class="na-ttl">${title}</div>
        </div>
        ${message?`<div class="na-msg">${message}</div>`:''}
        <div class="na-actions"><button class="na-btn na-ok">${okText}</button></div>`;
      ov.appendChild(card); document.body.appendChild(ov);
      const okBtn = card.querySelector('.na-ok');
      const finish=()=>{ ov.remove(); if(!lock) document.removeEventListener('keydown', onEsc); resolve(); };
      const onEsc=(e)=>{ if(e.key==='Escape') finish(); };
      if(!lock){
        document.addEventListener('keydown', onEsc);
        ov.addEventListener('mousedown',(e)=>{ if(!card.contains(e.target)) finish(); });
        if(autoCloseMs>0){ setTimeout(()=>{ if(document.body.contains(ov)) finish(); }, autoCloseMs); }
      }
      okBtn.addEventListener('click', finish);
      setTimeout(()=> okBtn.focus(), 0);
    });
  };
  const wrap = (t)=> (title, msg='', opts=0)=>{
    const p = (typeof opts==='number')?{autoCloseMs:opts}:(opts||{});
    return window.niceAlert({type:t, title, message:msg, ...p});
  };
  window.niceSuccess = wrap('success');
  window.niceError   = wrap('error');
  window.niceInfo    = wrap('info');
  window.niceWarn    = wrap('warning'); // ⚠️
})();

/* ======================================================
   ⏳ withLoading — ปุ่มมีสถานะ "กำลังทำงาน..." กันคลิกซ้ำ
====================================================== */
function withLoading(btn, task, loadingText='กำลังดำเนินการ...'){
  if(!btn) return task(()=>{});
  const originalHTML = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="na-spin" style="
    width:16px;height:16px;border:2px solid currentColor;border-right-color:transparent;
    border-radius:50%;display:inline-block;vertical-align:-2px;margin-right:8px;
    animation:na-spin .8s linear infinite"></span>${loadingText}`;
  const restore = () => { btn.disabled = false; btn.innerHTML = originalHTML; };
  if(!document.getElementById('na-spin-style')){
    const s=document.createElement('style'); s.id='na-spin-style';
    s.textContent='@keyframes na-spin{to{transform:rotate(360deg)}}'; document.head.appendChild(s);
  }
  return Promise.resolve(task(restore)).finally(restore);
}

/* ======================================================
   🔤 แปลง Error Code Firebase เป็นข้อความไทย
====================================================== */
function mapAuthErrorThai(err){
  const c = err?.code || '';
  switch(c){
    case 'auth/invalid-credential': return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    case 'auth/invalid-email': return 'อีเมลไม่ถูกต้อง';
    case 'auth/user-not-found': return 'ไม่พบบัญชีอีเมลนี้ในระบบ';
    case 'auth/missing-email': return 'กรุณากรอกอีเมล';
    case 'auth/too-many-requests': return 'พยายามหลายครั้งเกินไป โปรดลองใหม่ภายหลัง';
    case 'auth/network-request-failed': return 'เครือข่ายมีปัญหา กรุณาตรวจสอบอินเทอร์เน็ต';
    case 'auth/unauthorized-domain': return 'โดเมนนี้ยังไม่ถูกอนุญาตใน Firebase Console (Authorized domains)';
    default: return err?.message || 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ';
  }
}

/* ======================================================
   🔔 Modal รีเซ็ตรหัสผ่าน (JS ล้วน)
====================================================== */
(() => {
  const SID = 'rp-style';
  const CSS = `
  :root{--bg:rgba(255,255,255,.92);--border:rgba(0,0,0,.08);--text:#111827;--muted:#6b7280;
        --brand1:#ec4899;--brand2:#a78bfa;--ok:#10b981;--info:#3b82f6}
  @media (prefers-color-scheme: dark){
    :root{--bg:rgba(17,24,39,.92);--border:rgba(255,255,255,.08);--text:#e5e7eb;--muted:#9ca3af}
  }
  .rp-ov{position:fixed;inset:0;display:grid;place-items:center;background:rgba(15,23,42,.45);
         backdrop-filter:blur(6px);z-index:9999;animation:fade .15s ease-out}
  .rp-card{width:min(92vw,480px);background:var(--bg);border:1px solid var(--border);
           border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.25);padding:22px 20px;animation:pop .18s ease-out}
  .rp-head{display:flex;gap:12px;align-items:center;margin-bottom:8px}
  .rp-ttl{font-weight:800;font-size:1.06rem;color:var(--text)}
  .rp-ico{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:var(--info);
          background:rgba(59,130,246,.12)}
  .rp-ico svg{width:22px;height:22px}
  .rp-msg{color:var(--muted);margin:.3rem 0 1rem}
  .rp-field{display:flex;flex-direction:column;gap:8px}
  .rp-label{font-size:.9rem;color:var(--muted)}
  .rp-inp{width:100%;padding:13px 14px;border-radius:14px;border:1px solid var(--border);
          background:rgba(255,255,255,.75);color:var(--text);outline:none;transition:.15s}
  .rp-inp:hover{border-color:rgba(236,72,153,.35)}
  .rp-inp:focus{border-color:rgba(236,72,153,.75);box-shadow:0 0 0 4px rgba(236,72,153,.15);
                background:rgba(255,255,255,.9)}
  .rp-err{min-height:18px;color:#ef4444;font-size:.85rem;margin-top:6px}
  .rp-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
  .rp-btn{appearance:none;border:none;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer}
  .rp-btn:disabled{opacity:.6;cursor:not-allowed}
  .rp-ghost{background:transparent;border:1px solid var(--border);color:var(--text)}
  .rp-ok{color:#fff;background:linear-gradient(135deg,var(--brand1),var(--brand2));box-shadow:0 8px 20px rgba(236,72,153,.35)}
  .rp-ok .spin{width:16px;height:16px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;
               display:inline-block;vertical-align:-2px;margin-right:8px;animation:spin .8s linear infinite}
  .rp-success .rp-ico{background:rgba(16,185,129,.12);color:#10b981}
  @keyframes pop{from{transform:translateY(10px) scale(.98);opacity:0}to{transform:none;opacity:1}}
  @keyframes fade{from{opacity:0}to{opacity:1}}
  @keyframes spin{to{transform:rotate(360deg)}}
  `;
  function ensureStyle(){
    if(document.getElementById(SID)) return;
    const s=document.createElement('style'); s.id=SID; s.textContent=CSS; document.head.appendChild(s);
  }
  const EMAIL_RX=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

  window.openResetPasswordFlow = async function(auth){
    ensureStyle();
    const ov=document.createElement('div'); ov.className='rp-ov'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true');
    const card=document.createElement('div'); card.className='rp-card';
    card.innerHTML = `
      <div class="rp-head">
        <div class="rp-ico"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 7h2v2h-2V7zm0 4h2v6h-2v-6zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10
        10-4.48 10-10S17.52 2 12 2z"/></svg></div>
        <div class="rp-ttl">รีเซ็ตรหัสผ่าน</div>
      </div>
      <div class="rp-msg">กรอกอีเมลที่ใช้สมัครสมาชิก แล้วกด “ส่งลิงก์รีเซ็ต”</div>
      <div class="rp-field">
        <label class="rp-label" for="rp-email">อีเมล</label>
        <input id="rp-email" class="rp-inp" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com">
        <div class="rp-err"></div>
      </div>
      <div class="rp-actions">
        <button class="rp-btn rp-ghost">ยกเลิก</button>
        <button class="rp-btn rp-ok" disabled>ส่งลิงก์รีเซ็ต</button>
      </div>`;
    ov.appendChild(card); document.body.appendChild(ov);

    const emailInput = card.querySelector('#rp-email');
    emailInput.value = (auth?.currentUser?.email) || '';
    const errEl = card.querySelector('.rp-err');
    const okBtn = card.querySelector('.rp-ok');
    const cancelBtn = card.querySelector('.rp-ghost');

    const validate = () => {
      const v = emailInput.value.trim();
      const ok = EMAIL_RX.test(v);
      okBtn.disabled = !ok;
      errEl.textContent = ok ? '' : (v ? 'รูปแบบอีเมลไม่ถูกต้อง' : '');
      return ok;
    };
    validate();

    const onKey = (e) => { if(e.key==='Enter' && validate()) submit(); };
    document.addEventListener('keydown', onKey);
    emailInput.addEventListener('input', validate);
    setTimeout(()=> emailInput.focus(), 0);

    const close = () => { document.removeEventListener('keydown', onKey); ov.remove(); };
    cancelBtn.addEventListener('click', close);

    async function submit(){
      if(!validate()) return;
      okBtn.disabled = true; cancelBtn.disabled = true;
      okBtn.innerHTML = `<span class="spin"></span>กำลังส่ง...`;
      try{
        const email = emailInput.value.trim();
        await sendPasswordResetEmail(auth, email);
        card.classList.add('rp-success');
        card.innerHTML = `
          <div class="rp-head">
            <div class="rp-ico"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg></div>
            <div class="rp-ttl">ส่งลิงก์รีเซ็ตแล้ว</div>
          </div>
          <div class="rp-msg">เราได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยัง <b>${email}</b><br>กรุณาตรวจสอบกล่องจดหมายของคุณ</div>
          <div class="rp-actions"><button class="rp-btn rp-ok">ตกลง</button></div>`;
        card.querySelector('.rp-ok').addEventListener('click', close);
      }catch(err){
        errEl.textContent = mapAuthErrorThai(err);
        okBtn.textContent = 'ส่งลิงก์รีเซ็ต';
        okBtn.disabled = false; cancelBtn.disabled = false;
      }
    }
    okBtn.addEventListener('click', submit);
  };
})();

/* ======================================================
   🌐 App logic
====================================================== */
document.addEventListener("DOMContentLoaded", async () => {
  const loginBtn     = document.getElementById("submit-login");
  const registerBtn  = document.getElementById("submit-register");
  const loginNavBtn  = document.getElementById("login-btn");
  const logoutBtn    = document.getElementById("logout-btn");
  const orderLink    = document.getElementById("order-history-link");

  // ✅ รองรับกรณีเพิ่งกลับมาจาก signInWithRedirect
  try {
    const rr = await getRedirectResult(auth);
    if (rr?.user) {
      await niceSuccess("เข้าสู่ระบบด้วย Google สำเร็จ!", "", 1000);
      window.location.href = "Home.html";
      return; // ไม่ต้องรันส่วนล่างต่อแล้ว
    }
  } catch (e) {
    console.error("getRedirectResult error:", e?.code, e?.message);
    await niceError("เข้าสู่ระบบไม่สำเร็จ", mapAuthErrorThai(e));
  }

  // 🔐 Login
  loginBtn?.addEventListener("click", async () => {
    const emailEl = document.getElementById("login-email");
    const passEl  = document.getElementById("login-password");
    const email = (emailEl?.value || '').trim();
    const password = (passEl?.value || '').trim();

    if (!email || !password) {
      await niceWarn("กรุณากรอกอีเมลและรหัสผ่าน", "", { lock: true });
      (!email ? emailEl : passEl)?.focus();
      return;
    }

    await withLoading(loginBtn, async () => {
      try {
        await signInWithEmailAndPassword(auth, email, password);
        await niceSuccess("เข้าสู่ระบบสำเร็จ!", "", 1000);
        document.getElementById("login-modal")?.classList.add("hidden");
        window.location.href = "Home.html";
      } catch (error) {
        await niceError("เข้าสู่ระบบล้มเหลว", mapAuthErrorThai(error));
      }
    }, 'กำลังเข้าสู่ระบบ...');
  });

  // 📝 Register
  registerBtn?.addEventListener("click", async () => {
    const email = document.getElementById("register-email").value.trim();
    const password = document.getElementById("register-password").value.trim();
    const name = (document.getElementById("register-name")?.value
               || document.getElementById("register-firstname")?.value || '').trim();
    const surname = (document.getElementById("register-surname")?.value
                  || document.getElementById("register-lastname")?.value || '').trim();
    const username = document.getElementById("register-username").value.trim();
    const phone = document.getElementById("register-phone").value.trim();

    const emailOK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email);
    if (!email || !password || !username) {
      await niceWarn("กรุณากรอกข้อมูลให้ครบ", "อีเมล, รหัสผ่าน, และชื่อผู้ใช้ จำเป็น", { lock:true });
      return;
    }
    if (!emailOK) { await niceWarn("รูปแบบอีเมลไม่ถูกต้อง", "", { lock:true }); return; }
    if (password.length < 6) { await niceWarn("รหัสผ่านสั้นเกินไป", "อย่างน้อย 6 ตัวอักษร", { lock:true }); return; }

    await withLoading(registerBtn, async () => {
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        await setDoc(doc(db, "users", user.uid), {
          email: user.email, name, surname, username, phone,
          role: "user", createdAt: serverTimestamp(),
        });
        await niceSuccess("สมัครสมาชิกสำเร็จ!", "", 1100);
        document.getElementById("register-modal")?.classList.add("hidden");
        window.location.href = "Home.html";
      } catch (error) {
        await niceError("สมัครไม่สำเร็จ", mapAuthErrorThai(error));
      }
    }, 'กำลังสมัครสมาชิก...');
  });

  // 🔄 Toggle modals
  document.getElementById("openRegister")?.addEventListener("click", () => {
    document.getElementById("login-modal")?.classList.add("hidden");
    document.getElementById("register-modal")?.classList.remove("hidden");
  });
  document.getElementById("backToLogin")?.addEventListener("click", () => {
    document.getElementById("register-modal")?.classList.add("hidden");
    document.getElementById("login-modal")?.classList.remove("hidden");
  });

  // ❌ Logout
  logoutBtn?.addEventListener("click", async () => {
    await withLoading(logoutBtn, async () => {
      try {
        await signOut(auth);
        await niceSuccess("ออกจากระบบเรียบร้อยแล้ว", "", 900);
        window.location.href = "Home.html";
      } catch (err) {
        await niceError("ออกจากระบบไม่สำเร็จ", mapAuthErrorThai(err));
      }
    }, 'กำลังออกจากระบบ...');
  });

  // 👁️ UI ตามสถานะล็อกอิน
  onAuthStateChanged(auth, (user) => {
    if (user) {
      loginNavBtn?.classList.add("hidden");
      logoutBtn?.classList.remove("hidden");
      orderLink?.classList.remove("hidden");
    } else {
      loginNavBtn?.classList.remove("hidden");
      logoutBtn?.classList.add("hidden");
      orderLink?.classList.add("hidden");
    }
  });

  // ❎ ปิด modal ด้วยปุ่มกากบาท
  document.getElementById("close-login-modal")?.addEventListener("click", () => {
    document.getElementById("login-modal")?.classList.add("hidden");
  });
  document.getElementById("close-register-modal")?.addEventListener("click", () => {
    document.getElementById("register-modal")?.classList.add("hidden");
  });
});

/* ======================================================
   🛒 โหลดสินค้า
====================================================== */
async function fetchProducts() {
  const productsContainer = document.getElementById("products-container");
  if (!productsContainer) return;
  try {
    const querySnapshot = await getDocs(collection(db, "products"));
    querySnapshot.forEach((docSnap) => {
      const p = docSnap.data();
      const el = document.createElement("div");
      el.className = "product p-4 border rounded shadow mb-4";
      el.innerHTML = `
        <h3 class="font-bold text-lg">${p.name}</h3>
        <p class="text-sm text-gray-600">${p.category}</p>
        <p class="text-pink-600">฿${p.price}</p>`;
      productsContainer.appendChild(el);
    });
  } catch (error) {
    console.error("Error fetching products: ", error);
    await niceError("โหลดสินค้าไม่สำเร็จ", "กรุณาลองใหม่อีกครั้ง");
  }
}
fetchProducts();

/* ======================================================
   🔵 Google Login — popup → redirect fallback + persistence
====================================================== */
document.getElementById("google-login-btn")?.addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  await withLoading(btn, async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      // ให้ session อยู่ข้ามรีเฟรช
      await setPersistence(auth, browserLocalPersistence);

      // ลอง popup ก่อน
      const result = await signInWithPopup(auth, provider);
      const user = result?.user;
      if (user) {
        const ref = doc(db, "users", user.uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            name: user.displayName || "", email: user.email || "",
            role: "user", createdAt: serverTimestamp(),
          });
        }
        await niceSuccess("เข้าสู่ระบบด้วย Google สำเร็จ!", "", 1100);
        window.location.href = "Home.html";
        return;
      }
    } catch (error) {
      console.warn("signInWithPopup error:", error?.code, error?.message);

      // ถ้าป๊อปอัปถูกบล็อก/สภาพแวดล้อมไม่รองรับ → ใช้ redirect
      if (
        error?.code === "auth/popup-blocked" ||
        error?.code === "auth/popup-closed-by-user" ||
        error?.code === "auth/operation-not-supported-in-this-environment"
      ) {
        try {
          await signInWithRedirect(auth, provider); // จะออกไปหน้า Google แล้วกลับมาให้ getRedirectResult จับด้านบน
          return;
        } catch (e2) {
          console.error("signInWithRedirect error:", e2?.code, e2?.message);
          await niceError("เข้าสู่ระบบด้วย Google ไม่สำเร็จ", mapAuthErrorThai(e2));
          return;
        }
      }

      await niceError("เข้าสู่ระบบด้วย Google ไม่สำเร็จ", mapAuthErrorThai(error));
    }
  }, 'กำลังเข้าสู่ระบบ...');
});

/* ======================================================
   🔑 Reset Password (เปิด modal สวย)
====================================================== */
document.getElementById("reset-password-link")?.addEventListener("click", async () => {
  openResetPasswordFlow(auth);
});
