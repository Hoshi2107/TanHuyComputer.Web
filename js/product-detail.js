// ===== PRODUCT DETAIL JS =====
let currentProduct = null;
let currentSlug = null;

async function loadProduct() {
  currentSlug = getQueryParam('slug');
  if (!currentSlug) { showNotFound(); return; }

  try {
    const res = await apiCall(`/products/${currentSlug}`);
    currentProduct = res.data;
    renderProduct(currentProduct);
    loadReviews(currentProduct.productId);
    document.getElementById('product-loading').style.display = 'none';
    document.getElementById('product-detail').style.display = 'block';
    document.title = `${currentProduct.productName} – TanHuy Computer`;
    document.getElementById('page-title').textContent = document.title;
    document.getElementById('bc-product').textContent = currentProduct.productName;
  } catch {
    showNotFound();
  }
}

function showNotFound() {
  document.getElementById('product-loading').style.display = 'none';
  document.getElementById('product-notfound').style.display = 'block';
}

function renderProduct(p) {
  // Gallery
  const mainImg = document.getElementById('main-image');
  mainImg.src = p.thumbnailUrl || 'https://via.placeholder.com/500?text=No+Image';
  mainImg.alt = p.productName;

  const thumbs = document.getElementById('gallery-thumbs');
  const allImages = p.thumbnailUrl ? [{ imageUrl: p.thumbnailUrl }, ...p.images] : p.images;
  const uniqueImgs = allImages.filter((img, i, arr) => arr.findIndex(x => x.imageUrl === img.imageUrl) === i);
  thumbs.innerHTML = uniqueImgs.map((img, i) => `
    <div class="gallery-thumb ${i===0?'active':''}" onclick="setMainImage('${img.imageUrl}',this)">
      <img src="${img.imageUrl}" alt="Ảnh ${i+1}" loading="lazy">
    </div>`).join('');

  // Info
  document.getElementById('detail-brand').textContent = p.brandName || '';
  document.getElementById('detail-name').textContent = p.productName;
  document.getElementById('detail-stars').textContent = '★'.repeat(Math.round(p.avgRating||0)) + '☆'.repeat(5-Math.round(p.avgRating||0));
  document.getElementById('detail-reviews').textContent = `(${p.totalReviews||0} đánh giá)`;
  document.getElementById('detail-sold').textContent = ` · Đã bán ${p.totalSold||0}`;
  document.getElementById('tab-review-count').textContent = p.totalReviews || 0;

  // Price
  const hasDiscount = p.salePrice && p.salePrice < p.price;
  const salePriceEl = document.getElementById('detail-sale-price');
  const origPriceEl = document.getElementById('detail-original-price');
  const discountEl = document.getElementById('detail-discount');
  if (hasDiscount) {
    salePriceEl.textContent = formatCurrency(p.salePrice);
    origPriceEl.textContent = formatCurrency(p.price);
    discountEl.textContent = `-${Math.round((1-p.salePrice/p.price)*100)}%`;
  } else {
    salePriceEl.textContent = formatCurrency(p.price);
    origPriceEl.textContent = '';
    discountEl.textContent = '';
  }

  // Stock
  const stockDot = document.getElementById('stock-dot');
  const stockText = document.getElementById('stock-text');
  if (p.stockQuantity === 0) {
    stockDot.className = 'stock-dot out-stock'; stockText.textContent = 'Hết hàng';
  } else if (p.stockQuantity <= (p.lowStockAlert || 5)) {
    stockDot.className = 'stock-dot low-stock'; stockText.textContent = `Còn lại ${p.stockQuantity} sản phẩm – Sắp hết!`;
  } else {
    stockDot.className = 'stock-dot in-stock'; stockText.textContent = `Còn hàng (${p.stockQuantity} sản phẩm)`;
  }

  // Category link
  const catEl = document.getElementById('detail-category');
  catEl.textContent = p.categoryName || '';
  catEl.href = `/products.html?categoryId=${p.categoryId}`;

  // Description Tab
  document.getElementById('description-content').innerHTML = p.description || '<p style="color:var(--text-muted)">Chưa có mô tả chi tiết.</p>';

  // Specs Tab
  const specsTable = document.getElementById('specs-table');
  if (p.specifications) {
    try {
      const specs = typeof p.specifications === 'string' ? JSON.parse(p.specifications) : p.specifications;
      specsTable.innerHTML = Object.entries(specs).map(([k,v], i) =>
        `<tr style="background:${i%2===0 ? 'var(--bg-gray)' : '#fff'}">
          <td style="font-weight:600;width:35%;color:var(--text-secondary);padding:10px 14px;">${k}</td>
          <td style="padding:10px 14px;">${v}</td>
        </tr>`
      ).join('');
    } catch {
      specsTable.innerHTML = `<tr><td colspan="2" style="padding:12px">${p.specifications}</td></tr>`;
    }
  } else {
    specsTable.innerHTML = '<tr><td colspan="2" style="color:var(--text-muted);text-align:center;padding:24px">Chưa có thông số kỹ thuật</td></tr>';
  }

  // Warranty & Return
  document.getElementById('warranty-text').textContent = p.warrantyPolicy
    ? `${p.warrantyPolicy.title} – ${p.warrantyPolicy.warrantyMonths} tháng`
    : 'Bảo hành theo chính sách nhà sản xuất';
  const returnPol = p.returnPolicies?.[0];
  document.getElementById('return-text').textContent = returnPol
    ? `${returnPol.title} – ${returnPol.returnDays} ngày`
    : 'Đổi trả trong 30 ngày';

  // Max qty
  document.getElementById('qty-input').max = p.stockQuantity || 1;
  if (p.stockQuantity === 0) {
    document.getElementById('qty-input').disabled = true;
    document.querySelectorAll('.product-cta .btn').forEach(b => b.disabled = true);
  }
}

function setMainImage(url, thumbEl) {
  document.getElementById('main-image').src = url;
  document.querySelectorAll('.gallery-thumb').forEach(t => t.classList.remove('active'));
  thumbEl.classList.add('active');
}

function changeQty(delta) {
  const input = document.getElementById('qty-input');
  let val = parseInt(input.value) + delta;
  const max = parseInt(input.max) || 99;
  val = Math.max(1, Math.min(val, max));
  input.value = val;
}

// ===== TABS =====
function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach((btn, i) => {
    const tabs = ['description', 'specs', 'reviews'];
    btn.classList.toggle('active', tabs[i] === name);
  });
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
  document.getElementById(`tab-${name}`)?.classList.add('active');
}

// ===== CART & WISHLIST =====
async function addToCartDetail() {
  const qty = parseInt(document.getElementById('qty-input').value) || 1;
  try {
    await apiCall('/cart/add', 'POST', { productId: currentProduct.productId, quantity: qty, sessionId: getSessionId() });
    showToast(`✅ Đã thêm ${qty} sản phẩm vào giỏ hàng!`, 'success');
    updateCartBadge();
  } catch (err) { showToast(err.message, 'error'); }
}

async function buyNow() {
  await addToCartDetail();
  window.location.href = '/cart.html';
}

async function toggleWishlistDetail() {
  if (!isLoggedIn()) { window.location.href = '/login.html'; return; }
  const btn = document.getElementById('btn-wishlist');
  try {
    if (btn.classList.contains('active')) {
      await apiCall(`/wishlist/${currentProduct.productId}`, 'DELETE');
      btn.classList.remove('active');
      showToast('Đã xóa khỏi yêu thích', 'info');
    } else {
      await apiCall(`/wishlist/${currentProduct.productId}`, 'POST');
      btn.classList.add('active');
      showToast('❤️ Đã thêm vào yêu thích', 'success');
    }
  } catch (err) { showToast(err.message, 'error'); }
}

// ===== REVIEWS =====
async function loadReviews(productId) {
  try {
    const res = await apiCall(`/products/${productId}/reviews`);
    const reviews = res.data || [];
    const total = res.pagination?.total || reviews.length;
    document.getElementById('tab-review-count').textContent = total;

    if (reviews.length) {
      const avgRating = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
      const summaryEl = document.getElementById('reviews-summary');
      summaryEl.style.display = 'flex';
      summaryEl.innerHTML = `
        <div class="rating-big">
          <div class="number">${avgRating.toFixed(1)}</div>
          <div class="stars" style="color:#f59e0b;font-size:1.2rem">${'★'.repeat(Math.round(avgRating))}${'☆'.repeat(5-Math.round(avgRating))}</div>
          <div style="font-size:.78rem;color:var(--text-muted)">${total} đánh giá</div>
        </div>
        <div class="rating-bars">
          ${[5,4,3,2,1].map(star => {
            const cnt = reviews.filter(r=>r.rating===star).length;
            const pct = total > 0 ? (cnt/total*100).toFixed(0) : 0;
            return `<div class="rating-bar-row">
              <span>${star}★</span>
              <div class="rating-bar"><div class="rating-bar-fill" style="width:${pct}%"></div></div>
              <span>${cnt}</span>
            </div>`;
          }).join('')}
        </div>`;
    }

    const listEl = document.getElementById('reviews-list');
    listEl.innerHTML = reviews.length
      ? reviews.map(r => `
        <div class="review-card">
          <div class="review-header">
            <div class="reviewer-avatar">${(r.userFullName||'U')[0].toUpperCase()}</div>
            <div>
              <div class="reviewer-name">${r.userFullName || 'Khách hàng'}</div>
              <div class="review-date">${formatDate(r.createdAt)}</div>
            </div>
            <span style="margin-left:auto;color:#f59e0b">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span>
          </div>
          <p class="review-text">${r.comment || ''}</p>
          ${r.adminReply ? `<div style="margin-top:10px;background:var(--bg-gray);padding:10px;border-radius:8px;font-size:.82rem"><strong>💬 Phản hồi từ cửa hàng:</strong> ${r.adminReply}</div>` : ''}
        </div>`).join('')
      : '<p style="color:var(--text-muted);text-align:center;padding:24px">Chưa có đánh giá nào. Hãy là người đầu tiên!</p>';

    // Review form
    const formSection = document.getElementById('review-form-section');
    if (isLoggedIn()) {
      formSection.innerHTML = `
        <div style="margin-top:24px;background:var(--bg-gray);padding:20px;border-radius:var(--radius-lg)">
          <h4 style="margin-bottom:16px">✍️ Viết đánh giá của bạn</h4>
          <div class="form-group">
            <label class="form-label">Đánh giá</label>
            <div id="star-rating" style="display:flex;gap:6px;font-size:1.8rem;cursor:pointer">
              ${[1,2,3,4,5].map(i=>`<span data-star="${i}" onclick="setRating(${i})" style="color:#d1d5db;transition:.2s">★</span>`).join('')}
            </div>
            <input type="hidden" id="review-rating" value="0">
          </div>
          <div class="form-group">
            <label class="form-label">Nhận xét</label>
            <textarea class="form-control" id="review-comment" placeholder="Chia sẻ trải nghiệm của bạn..." rows="4"></textarea>
          </div>
          <button class="btn btn-primary" onclick="submitReview()">Gửi đánh giá</button>
        </div>`;
    } else {
      formSection.innerHTML = `<p style="text-align:center;margin-top:20px;color:var(--text-muted)"><a href="/login.html" style="color:var(--primary);font-weight:600">Đăng nhập</a> để viết đánh giá</p>`;
    }
  } catch {}
}

let selectedRating = 0;
function setRating(val) {
  selectedRating = val;
  document.getElementById('review-rating').value = val;
  document.querySelectorAll('#star-rating span').forEach((s, i) => {
    s.style.color = i < val ? '#f59e0b' : '#d1d5db';
  });
}

async function submitReview() {
  const rating = selectedRating;
  const comment = document.getElementById('review-comment').value.trim();
  if (!rating) { showToast('Vui lòng chọn số sao!', 'error'); return; }
  if (!comment) { showToast('Vui lòng nhập nhận xét!', 'error'); return; }
  try {
    await apiCall('/reviews', 'POST', { productId: currentProduct.productId, rating, comment });
    showToast('✅ Cảm ơn bạn đã đánh giá!', 'success');
    loadReviews(currentProduct.productId);
  } catch (err) { showToast(err.message, 'error'); }
}

// INIT
document.addEventListener('DOMContentLoaded', loadProduct);
