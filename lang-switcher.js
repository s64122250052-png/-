// lang-switcher.js
async function setLanguage(lang) {
  try {
    const response = await fetch(`lang/${lang}.json`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Cannot load lang/${lang}.json`);
    const translations = await response.json();

    // แปลทุก element ที่มี data-translate (ตามโค้ดของคุณ)
    document.querySelectorAll("[data-translate]").forEach(el => {
      const key = el.getAttribute("data-translate");
      if (translations[key]) {
        if (el.querySelector("h3")) {
          el.querySelector("h3").textContent = translations[key];
        } else if (el.querySelector("#cart-count")) {
          const count = el.querySelector("#cart-count").textContent;
          el.childNodes[0].textContent = translations[key] + " ";
          el.querySelector("#cart-count").textContent = count;
        } else {
          el.textContent = translations[key];
        }
      }
    });

    // เก็บภาษา และเปลี่ยนธง (ตามโค้ดคุณ)
    localStorage.setItem("language", lang);
    const toggleBtn = document.getElementById("lang-toggle");
    if (toggleBtn) toggleBtn.textContent = lang === "en" ? "🇺🇸" : "🇹🇭";

    // 👉 เปิดให้ไฟล์อื่นใช้คำแปล + helper t()
    window.__lang = lang;
    window.__i18n = translations;
    window.t = function (key, params) {
      let s = (window.__i18n && window.__i18n[key]) || key;
      if (params) s = s.replace(/\{(\w+)\}/g, (_, k) => params?.[k] ?? `{${k}}`);
      return s;
    };

    // แจ้งทุกส่วนให้ re-render (เช่น รายการสินค้า)
    window.dispatchEvent(new CustomEvent("i18n:changed", { detail: { lang } }));
  } catch (err) {
    console.error('[i18n]', err);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  let currentLang = localStorage.getItem("language") || "th";
  setLanguage(currentLang);

  const toggleBtn = document.getElementById("lang-toggle");
  toggleBtn?.addEventListener("click", () => {
    currentLang = currentLang === "en" ? "th" : "en";
    setLanguage(currentLang);
  });
});

// เผื่อเรียกเองจากไฟล์อื่น
window.setLanguage = setLanguage;
