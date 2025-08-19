import { db } from './firebase.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js';

async function addToCart(productId, quantityToAdd) {
  const productRef = doc(db, 'products', productId);
  const productSnap = await getDoc(productRef);

  if (!productSnap.exists()) {
    alert("สินค้าไม่พบในระบบ");
    return;
  }

  const productData = productSnap.data();
  const stock = productData.stock;

  // 🔎 ดึงข้อมูลในตะกร้าปัจจุบันจาก localStorage (หรือระบบอื่น)
  const cart = JSON.parse(localStorage.getItem('cart') || '[]');
  const existingItem = cart.find(item => item.id === productId);
  const currentQuantity = existingItem ? existingItem.quantity : 0;

  const newTotalQuantity = currentQuantity + quantityToAdd;

  if (newTotalQuantity > stock) {
    alert(`ไม่สามารถเพิ่มสินค้าได้เกิน ${stock} ชิ้น (ในสต๊อก)`);
    return;
  }

  // ✅ อัปเดตตะกร้า
  if (existingItem) {
    existingItem.quantity = newTotalQuantity;
  } else {
    cart.push({
      id: productId,
      name: productData.name,
      price: productData.price,
      quantity: quantityToAdd,
    });
  }

  localStorage.setItem('cart', JSON.stringify(cart));
  alert("เพิ่มสินค้าเข้าตะกร้าเรียบร้อยแล้ว");
}
