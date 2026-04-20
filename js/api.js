// ===== CONFIGURATION =====
const API_URL = 'https://localhost:7211/api';
const API_BASE = API_URL;

// ===== TOKEN MANAGEMENT =====
const TOKEN_KEY = 'thc_token';
const USER_KEY = 'thc_user';
const SESSION_KEY = 'thc_session';

function getToken() { return localStorage.getItem(TOKEN_KEY); }
function setToken(token) { localStorage.setItem(TOKEN_KEY, token); }
function removeToken() { localStorage.removeItem(TOKEN_KEY); }

function getUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); }
  catch { return null; }
}
function setUser(user) { localStorage.setItem(USER_KEY, JSON.stringify(user)); }
function removeUser() { localStorage.removeItem(USER_KEY); }

function getSessionId() {
  let sid = localStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = 'sess_' + Math.random().toString(36).substr(2, 16) + Date.now().toString(36);
    localStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

function isLoggedIn() { return !!getToken(); }
function isAdmin() { const u = getUser(); return u?.role === 'admin'; }
function isStaff() { const u = getUser(); return u?.role === 'admin' || u?.role === 'staff'; }

// ===== CORE API CALLER =====
async function apiCall(endpoint, method = 'GET', body = null, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const sid = getSessionId();
  headers['X-Session-Id'] = sid;

  const config = { method, headers };
  if (body && method !== 'GET') config.body = JSON.stringify(body);

  try {
    const res = await fetch(url, config);
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401) {
        removeToken(); removeUser();
        if (!window.location.pathname.includes('login')) {
          window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.href);
        }
      }
      throw new Error(data.message || 'Có lỗi xảy ra');
    }
    return data;
  } catch (err) {
    if (err instanceof SyntaxError) throw new Error('Lỗi server - phản hồi không hợp lệ');
    throw err;
  }
}

// ===== TOAST NOTIFICATIONS =====
function showToast(message, type = 'info', duration = 3000) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || icons.info}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateY(12px)'; setTimeout(() => toast.remove(), 300); }, duration);
}

// ===== FORMAT HELPERS =====
function formatCurrency(amount) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(dateStr) {
  return new Date(dateStr).toLocaleString('vi-VN');
}

function renderStars(rating) {
  const full = Math.floor(rating), half = rating % 1 >= 0.5;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - (half ? 1 : 0));
}

function getOrderStatusBadge(status) {
  const map = {
    'Đặt hàng': 'status-placed', 'Đã xác nhận': 'status-confirmed',
    'Đang giao': 'status-shipping', 'Hoàn thành': 'status-delivered',
    'Đã hủy': 'status-cancelled'
  };
  return `<span class="order-status-badge ${map[status] || ''}">${status}</span>`;
}

// ===== LOADING =====
function showLoading() {
  let el = document.getElementById('loading-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'loading-overlay';
    el.className = 'loading-overlay';
    el.innerHTML = `<div class="spinner"></div><p style="color:#6b7280;font-size:.9rem">Đang tải...</p>`;
    document.body.appendChild(el);
  }
  el.style.display = 'flex';
}

function hideLoading() {
  const el = document.getElementById('loading-overlay');
  if (el) el.style.display = 'none';
}

// ===== CART BADGE =====
async function updateCartBadge() {
  try {
    const res = await apiCall('/cart');
    const count = res.data?.totalItems || 0;
    document.querySelectorAll('.cart-count').forEach(el => {
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
  } catch {}
}

// ===== URL PARAMS =====
function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function updateQueryParam(key, value) {
  const url = new URL(window.location);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  window.history.pushState({}, '', url);
}

// ===== DEBOUNCE =====
function debounce(fn, delay = 400) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
}

// ===== INIT HEADER USER =====
function initHeaderUser() {
  const user = getUser();
  const loginBtn = document.getElementById('btn-login');
  const userMenu = document.getElementById('user-menu');
  const userNameEl = document.getElementById('user-name');
  const userAvatar = document.getElementById('user-avatar');

  if (user && isLoggedIn()) {
    if (loginBtn) loginBtn.style.display = 'none';
    if (userMenu) userMenu.style.display = 'flex';
    if (userNameEl) userNameEl.textContent = user.fullName || user.email;
    if (userAvatar) {
      if (user.avatarUrl) userAvatar.src = user.avatarUrl;
      else userAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.fullName || 'User')}&background=1a56db&color=fff`;
    }
    if (isAdmin() || isStaff()) {
      const adminLink = document.getElementById('admin-link');
      if (adminLink) adminLink.style.display = 'flex';
    }
  } else {
    if (loginBtn) loginBtn.style.display = 'flex';
    if (userMenu) userMenu.style.display = 'none';
  }
}

// ===== LOGOUT =====
function logout() {
  removeToken(); removeUser();
  window.location.href = '/index.html';
}

// ===== DOMContentLoaded =====
document.addEventListener('DOMContentLoaded', () => {
  initHeaderUser();
  updateCartBadge();

  // Search bar
  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  if (searchForm) {
    searchForm.addEventListener('submit', e => {
      e.preventDefault();
      const q = searchInput?.value.trim();
      if (q) window.location.href = `/products.html?search=${encodeURIComponent(q)}`;
    });
  }

  // Logout buttons
  document.querySelectorAll('[data-action="logout"]').forEach(btn => {
    btn.addEventListener('click', e => { e.preventDefault(); logout(); });
  });
});
