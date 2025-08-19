// auth-gate.js
import { auth } from './firebase.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js';

document.addEventListener('DOMContentLoaded', () => {
  // องค์ประกอบที่ "ต้องล็อกอินก่อนถึงเห็น"
  const authedBlocks = () => document.querySelectorAll('[data-requires-auth]');
  // ลิงก์เมนูที่ต้องซ่อนถ้ายังไม่ล็อกอิน
  const authLinks    = () => document.querySelectorAll('[data-auth-link]');
  // กล่องเชิญให้ล็อกอิน (ถ้ามี)
  const loginPrompt  = () => document.getElementById('login-prompt');

  // ซ่อนก่อนเสมอ (กันแว้บ/กันกรณีสคริปต์โหลดช้า)
  authedBlocks().forEach(el => el.style.display = 'none');
  authLinks().forEach(el => el.style.display = 'none');

  onAuthStateChanged(auth, (user) => {
    const loggedIn = !!user;

    authedBlocks().forEach(el => el.style.display = loggedIn ? '' : 'none');
    authLinks().forEach(el    => el.style.display = loggedIn ? '' : 'none');

    const lp = loginPrompt();
    if (lp) lp.classList.toggle('hidden', loggedIn);

    // ถ้ามีปุ่มในหน้าให้เปิด modal login
    document.getElementById('login-btn-inline')?.addEventListener('click', () => {
      document.getElementById('login-modal')?.classList.remove('hidden');
    });
  });
});
