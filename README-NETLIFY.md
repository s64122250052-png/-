# Netlify Setup Pack (Le Poney)

## 1) เพิ่มโดเมน Netlify ใน Firebase Auth
Firebase Console → Authentication → Settings → Authorized domains → Add domain → ใส่โดเมน Netlify ของคุณ

## 2) ถ้าเป็น SPA (Single Page Application)
ใช้ไฟล์ `_redirects` หรือ `netlify.toml`

เนื้อหาไฟล์ `_redirects`
```
/*    /index.html   200
```

หรือไฟล์ `netlify.toml`
```toml
[build]
  publish = "."

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

## 3) ถ้าเป็น Multi-page (หลาย HTML)
- ไม่ต้องใช้ `_redirects`
- ลิงก์ไฟล์ต้องตรงชื่อ เช่น `Home.html`, `Cart.html`, `OrderHistory.html`

## 4) ใส่ <script type="module">
ตัวอย่าง:
```html
<script type="module" src="./js/cart.js"></script>
<link rel="stylesheet" href="./css/home.css">
```

## 5) หน้า 404
มีไฟล์ `404.html` จะ redirect กลับหน้าแรกอัตโนมัติ
