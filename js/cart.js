// ===== CART JS =====
let cartData = null;
let appliedCoupon = null;
const SHIPPING_FEE = 30000;

async function loadCart() {
  try {
    const res = await apiCall('/cart');
    cartData = res.data;
    renderCart();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderCart() {
  if (!cartData || !cartData.items?.length) {
    document.getElementById('cart-empty').style.display = 'block';
    document.getElementById('cart-content').style.display = 'none';
    return;
  }
  document.getElementById('cart-empty').style.display = 'none';
  document.getElementById('cart-content').style.display = 'block';

  document.getElementById('cart-items').innerHTML = cartData.items.map(item => `
    <div class="cart-item" data-id="${item.cartItemId}">
      <div class="cart-product">
        <img class="cart-product-img" src="${item.thumbnailUrl || 'https://via.placeholder.com/72?text=?'}" alt="${item.productName}">
        <div>
          <a href="/product-detail.html?slug=${item.slug}" class="cart-product-name">${item.productName}</a>
          <div style="font-size:.78rem;color:var(--text-muted);margin-top:3px">Đơn giá: ${formatCurrency(item.unitPrice)}</div>
        </div>
      </div>
      <div class="cart-price">${formatCurrency(item.unitPrice)}</div>
      <div class="qty-selector" style="transform:scale(.9);transform-origin:left">
        <button class="qty-btn" onclick="updateQty(${item.productId}, ${item.quantity - 1})">−</button>
        <input class="qty-input" type="number" value="${item.quantity}" min="1" max="${item.stockQuantity}"
          onchange="updateQty(${item.productId}, parseInt(this.value))">
        <button class="qty-btn" onclick="updateQty(${item.productId}, ${item.quantity + 1})">+</button>
      </div>
      <div class="cart-subtotal">${formatCurrency(item.unitPrice * item.quantity)}</div>
      <button class="cart-remove" onclick="removeItem(${item.productId})" title="Xóa">✕</button>
    </div>`).join('');

  updateSummary();
}

function updateSummary() {
  if (!cartData?.items) return;
  const subtotal = cartData.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const discount = appliedCoupon?.discountAmount || 0;
  const total = subtotal - discount + SHIPPING_FEE;

  document.getElementById('subtotal').textContent = formatCurrency(subtotal);
  document.getElementById('shipping-fee').textContent = formatCurrency(SHIPPING_FEE);
  document.getElementById('total-amount').textContent = formatCurrency(total);

  const discountRow = document.getElementById('discount-row');
  if (discount > 0) {
    discountRow.style.display = 'flex';
    document.getElementById('discount-amount').textContent = `-${formatCurrency(discount)}`;
  } else {
    discountRow.style.display = 'none';
  }
}

async function updateQty(productId, newQty) {
  if (newQty < 1) { removeItem(productId); return; }
  try {
    await apiCall('/cart/update', 'PUT', { productId, quantity: newQty, sessionId: getSessionId() });
    const item = cartData.items.find(i => i.productId === productId);
    if (item) item.quantity = newQty;
    renderCart();
    updateCartBadge();
  } catch (err) { showToast(err.message, 'error'); }
}

async function removeItem(productId) {
  try {
    await apiCall(`/cart/remove/${productId}`, 'DELETE');
    cartData.items = cartData.items.filter(i => i.productId !== productId);
    renderCart();
    updateCartBadge();
    showToast('Đã xóa sản phẩm khỏi giỏ hàng', 'info');
  } catch (err) { showToast(err.message, 'error'); }
}

async function clearCart() {
  if (!confirm('Xóa toàn bộ giỏ hàng?')) return;
  try {
    await apiCall('/cart/clear', 'DELETE');
    cartData.items = [];
    appliedCoupon = null;
    renderCart();
    updateCartBadge();
    showToast('Đã xóa giỏ hàng', 'info');
  } catch (err) { showToast(err.message, 'error'); }
}

async function applyCoupon() {
  const code = document.getElementById('coupon-input').value.trim().toUpperCase();
  const resultEl = document.getElementById('coupon-result');
  if (!code) return;

  const subtotal = cartData?.items?.reduce((s, i) => s + i.unitPrice * i.quantity, 0) || 0;
  try {
    const res = await apiCall('/coupons/validate', 'POST', { code, orderTotal: subtotal });
    const result = res.data;
    if (result.isValid) {
      appliedCoupon = result;
      resultEl.innerHTML = `<span style="color:var(--success)">✅ ${result.message} – Giảm ${formatCurrency(result.discountAmount)}</span>`;
      updateSummary();
      showToast(`Áp dụng mã giảm giá thành công!`, 'success');
    } else {
      appliedCoupon = null;
      resultEl.innerHTML = `<span style="color:var(--danger)">❌ ${result.message}</span>`;
      updateSummary();
    }
  } catch (err) {
    resultEl.innerHTML = `<span style="color:var(--danger)">❌ ${err.message}</span>`;
  }
}

function proceedCheckout() {
  if (!cartData?.items?.length) { showToast('Giỏ hàng trống!', 'error'); return; }
  const searchParams = new URLSearchParams();
  if (appliedCoupon) {
    searchParams.set('coupon', document.getElementById('coupon-input').value.trim().toUpperCase());
    searchParams.set('discount', appliedCoupon.discountAmount);
  }
  window.location.href = `/checkout.html?${searchParams.toString()}`;
}

document.addEventListener('DOMContentLoaded', loadCart);
