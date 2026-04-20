// ===== PRODUCTS PAGE JS =====

let currentFilters = {
  page: 1, pageSize: 12, sort: 'newest',
  categoryId: null, categorySlug: null, brandId: null,
  minPrice: null, maxPrice: null, search: null, isFeatured: null
};
let totalProducts = 0;

// ===== INIT FROM URL =====
function initFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) currentFilters.search = params.get('search');
  if (params.get('categorySlug')) currentFilters.categorySlug = params.get('categorySlug');
  if (params.get('categoryId')) currentFilters.categoryId = params.get('categoryId');
  if (params.get('brandId')) currentFilters.brandId = params.get('brandId');
  if (params.get('sort')) currentFilters.sort = params.get('sort');
  if (params.get('isFeatured')) currentFilters.isFeatured = params.get('isFeatured') === '1';
  if (params.get('page')) currentFilters.page = parseInt(params.get('page')) || 1;
  if (params.get('minPrice')) currentFilters.minPrice = params.get('minPrice');
  if (params.get('maxPrice')) currentFilters.maxPrice = params.get('maxPrice');

  // Set sort dropdown
  const sortEl = document.getElementById('sort-select');
  if (sortEl) sortEl.value = currentFilters.sort;

  // Set price inputs
  if (currentFilters.minPrice) document.getElementById('min-price').value = currentFilters.minPrice;
  if (currentFilters.maxPrice) document.getElementById('max-price').value = currentFilters.maxPrice;
}

// ===== BUILD QUERY STRING =====
function buildQueryString() {
  const q = new URLSearchParams();
  Object.entries(currentFilters).forEach(([k, v]) => {
    if (v !== null && v !== undefined && v !== '') q.set(k, v);
  });
  return q.toString();
}

// ===== LOAD PRODUCTS =====
async function loadProducts() {
  const grid = document.getElementById('products-grid');
  const countEl = document.getElementById('results-count');
  grid.innerHTML = Array(8).fill('<div class="product-card skeleton" style="height:340px"></div>').join('');
  if (countEl) countEl.textContent = 'Đang tải...';

  try {
    const qs = buildQueryString();
    const res = await apiCall(`/products?${qs}`);
    const products = res.data || [];
    totalProducts = res.pagination?.total || 0;
    const page = res.pagination?.page || 1;
    const pageSize = res.pagination?.pageSize || 12;

    if (countEl) countEl.textContent = `Hiển thị ${products.length} / ${totalProducts} sản phẩm`;
    grid.innerHTML = products.length
      ? products.map(p => productCardHTML(p)).join('')
      : `<div class="empty-state" style="grid-column:1/-1">
          <div class="empty-state-icon">🔍</div>
          <h3>Không tìm thấy sản phẩm</h3>
          <p>Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm</p>
          <button class="btn btn-outline" onclick="clearFilters()">Xóa bộ lọc</button>
        </div>`;

    renderPagination(page, Math.ceil(totalProducts / pageSize));
    renderActiveFilters();
    updateUrl();
  } catch (err) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><p class="text-danger">${err.message}</p></div>`;
  }
}

// ===== PRODUCT CARD =====
function productCardHTML(p) {
  const price = p.salePrice || p.price;
  const hasDiscount = p.salePrice && p.salePrice < p.price;
  const discount = hasDiscount ? Math.round((1 - p.salePrice / p.price) * 100) : 0;
  return `
    <div class="product-card">
      <div class="product-card-image">
        <a href="/product-detail.html?slug=${p.slug}">
          <img src="${p.thumbnailUrl || 'https://via.placeholder.com/300?text=No+Image'}" alt="${p.productName}" loading="lazy">
        </a>
        <div class="product-badges">
          ${hasDiscount ? `<span class="badge-sale">-${discount}%</span>` : ''}
          ${p.stockQuantity === 0 ? `<span class="badge badge-danger" style="font-size:.68rem">Hết hàng</span>` : ''}
        </div>
        <div class="product-actions">
          <button class="action-btn" onclick="toggleWishlistBtn(event,${p.productId})" title="Yêu thích">❤️</button>
          <a href="/product-detail.html?slug=${p.slug}" class="action-btn" title="Xem chi tiết">👁️</a>
        </div>
      </div>
      <div class="product-card-body">
        <span class="product-brand">${p.brandName || ''}</span>
        <a href="/product-detail.html?slug=${p.slug}" class="product-name">${p.productName}</a>
        <div class="product-rating">
          <span class="stars" style="color:#f59e0b">${'★'.repeat(Math.round(p.avgRating || 0))}${'☆'.repeat(5-Math.round(p.avgRating||0))}</span>
          <span class="rating-count">(${p.totalReviews||0}) · Đã bán ${p.totalSold||0}</span>
        </div>
        <div class="product-price">
          ${hasDiscount
            ? `<span class="price-sale">${formatCurrency(p.salePrice)}</span><span class="price-original">${formatCurrency(p.price)}</span>`
            : `<span class="price-normal">${formatCurrency(p.price)}</span>`}
        </div>
      </div>
      <div class="product-card-footer">
        <button class="btn-add-cart" onclick="addToCartBtn(${p.productId},'${p.productName.replace(/'/g,"\\'")}',this)" ${p.stockQuantity===0?'disabled':''}>
          ${p.stockQuantity === 0 ? '⛔ Hết hàng' : '🛒 Thêm vào giỏ'}
        </button>
      </div>
    </div>`;
}

// ===== ADD TO CART =====
async function addToCartBtn(productId, productName, btn) {
  const orig = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = '⏳ Đang thêm...';
  try {
    await apiCall('/cart/add', 'POST', { productId, quantity: 1, sessionId: getSessionId() });
    showToast(`✅ Đã thêm vào giỏ hàng!`, 'success');
    updateCartBadge();
    btn.innerHTML = '✅ Đã thêm!';
    setTimeout(() => { btn.innerHTML = orig; btn.disabled = false; }, 1500);
  } catch (err) {
    showToast(err.message, 'error');
    btn.innerHTML = orig; btn.disabled = false;
  }
}

async function toggleWishlistBtn(e, productId) {
  e.preventDefault();
  if (!isLoggedIn()) { window.location.href = '/login.html'; return; }
  const btn = e.currentTarget;
  try {
    if (btn.classList.contains('active')) {
      await apiCall(`/wishlist/${productId}`, 'DELETE');
      btn.classList.remove('active');
    } else {
      await apiCall(`/wishlist/${productId}`, 'POST');
      btn.classList.add('active');
      showToast('❤️ Đã thêm vào yêu thích', 'success');
    }
  } catch (err) { showToast(err.message, 'error'); }
}

// ===== LOAD FILTERS =====
async function loadCategoryFilters() {
  try {
    const res = await apiCall('/categories');
    const cats = res.data || [];
    const flat = [];
    function flatten(arr, depth=0) { arr.forEach(c => { flat.push({...c, depth}); if(c.children?.length) flatten(c.children, depth+1); }); }
    flatten(cats);

    document.getElementById('category-filters').innerHTML = `
      <div class="sidebar-item ${!currentFilters.categorySlug ? 'active' : ''}" onclick="setFilter('categorySlug',null)">
        <span>🏷️ Tất cả danh mục</span>
      </div>
      ${flat.filter(c=>c.isActive).map(c => `
        <div class="sidebar-item ${currentFilters.categorySlug === c.slug ? 'active' : ''}" onclick="setFilter('categorySlug','${c.slug}')">
          <span style="padding-left:${c.depth*12}px">${c.categoryName}</span>
        </div>`).join('')}`;

    // Update breadcrumb
    if (currentFilters.categorySlug) {
      const found = flat.find(c => c.slug === currentFilters.categorySlug);
      if (found) document.getElementById('breadcrumb-label').textContent = found.categoryName;
    } else if (currentFilters.search) {
      document.getElementById('breadcrumb-label').textContent = `Tìm kiếm: "${currentFilters.search}"`;
    }
  } catch {}
}

async function loadBrandFilters() {
  try {
    const res = await apiCall('/brands');
    const brands = res.data || [];
    document.getElementById('brand-filters').innerHTML = brands.map(b => `
      <div class="sidebar-item ${currentFilters.brandId == b.brandId ? 'active' : ''}" onclick="setFilter('brandId',${b.brandId})">
        <span>${b.brandName}</span>
      </div>`).join('');
  } catch {}
}

// ===== FILTER HELPERS =====
function setFilter(key, value) {
  currentFilters[key] = value || null;
  currentFilters.page = 1;
  loadProducts();
  // Re-render sidebar active state
  document.querySelectorAll('#category-filters .sidebar-item').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('#brand-filters .sidebar-item').forEach(el => el.classList.remove('active'));
  loadCategoryFilters();
  loadBrandFilters();
}

function applyPriceFilter() {
  currentFilters.minPrice = document.getElementById('min-price').value || null;
  currentFilters.maxPrice = document.getElementById('max-price').value || null;
  currentFilters.page = 1;
  loadProducts();
}

function clearFilters() {
  currentFilters = { page: 1, pageSize: 12, sort: 'newest', categoryId: null, categorySlug: null, brandId: null, minPrice: null, maxPrice: null, search: null, isFeatured: null };
  document.getElementById('min-price').value = '';
  document.getElementById('max-price').value = '';
  document.getElementById('sort-select').value = 'newest';
  loadProducts();
  loadCategoryFilters();
  loadBrandFilters();
}

// ===== VIEW MODE =====
function setView(mode) {
  const grid = document.getElementById('products-grid');
  document.getElementById('btn-grid').classList.toggle('active', mode === 'grid');
  document.getElementById('btn-list').classList.toggle('active', mode === 'list');
  if (mode === 'list') {
    grid.style.gridTemplateColumns = '1fr';
  } else {
    grid.style.gridTemplateColumns = '';
    grid.className = 'grid-4';
  }
}

// ===== ACTIVE FILTERS CHIPS =====
function renderActiveFilters() {
  const container = document.getElementById('active-filters');
  const chips = [];
  if (currentFilters.search) chips.push({ label: `🔍 "${currentFilters.search}"`, key: 'search' });
  if (currentFilters.categorySlug) chips.push({ label: `📂 ${currentFilters.categorySlug}`, key: 'categorySlug' });
  if (currentFilters.brandId) chips.push({ label: `🏷️ Brand #${currentFilters.brandId}`, key: 'brandId' });
  if (currentFilters.minPrice || currentFilters.maxPrice) chips.push({ label: `💰 ${currentFilters.minPrice||'0'}đ – ${currentFilters.maxPrice||'∞'}đ`, key: 'price' });
  if (currentFilters.isFeatured) chips.push({ label: '⭐ Nổi bật', key: 'isFeatured' });

  container.innerHTML = chips.map(chip => `
    <span style="display:inline-flex;align-items:center;gap:6px;background:var(--primary-light);color:var(--primary);padding:4px 12px;border-radius:20px;font-size:.82rem;font-weight:600;cursor:pointer"
      onclick="removeFilter('${chip.key}')">
      ${chip.label} ✕
    </span>`).join('');
}

function removeFilter(key) {
  if (key === 'price') { currentFilters.minPrice = null; currentFilters.maxPrice = null; }
  else currentFilters[key] = null;
  currentFilters.page = 1;
  loadProducts();
}

// ===== PAGINATION =====
function renderPagination(current, total) {
  const container = document.getElementById('pagination');
  if (total <= 1) { container.innerHTML = ''; return; }
  let html = `<button class="page-btn" onclick="goPage(${current-1})" ${current===1?'disabled':''}>❮</button>`;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - current) <= 2)
      html += `<button class="page-btn ${i===current?'active':''}" onclick="goPage(${i})">${i}</button>`;
    else if (Math.abs(i - current) === 3)
      html += `<span style="padding:0 4px;color:var(--text-muted)">…</span>`;
  }
  html += `<button class="page-btn" onclick="goPage(${current+1})" ${current===total?'disabled':''}>❯</button>`;
  container.innerHTML = html;
}

function goPage(n) {
  currentFilters.page = n;
  loadProducts();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateUrl() {
  const qs = buildQueryString();
  history.pushState(null, '', `/products.html?${qs}`);
}

// ===== SEARCH =====
const debouncedSearch = debounce(val => {
  currentFilters.search = val || null;
  currentFilters.page = 1;
  loadProducts();
}, 450);

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  initFromUrl();
  loadCategoryFilters();
  loadBrandFilters();
  loadProducts();

  // Attach search to header input
  const searchInput = document.getElementById('search-input');
  if (searchInput && currentFilters.search) searchInput.value = currentFilters.search;
  searchInput?.addEventListener('input', e => debouncedSearch(e.target.value));
});
