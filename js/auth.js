// ===== AUTH JS =====
// Requires: api.js loaded first

// ===== LOGIN PAGE =====
async function handleLogin(e) {
  e.preventDefault();
  const form = e.target;
  const email = form.querySelector('#email').value.trim();
  const password = form.querySelector('#password').value;
  const btn = form.querySelector('[type="submit"]');
  const errorEl = document.getElementById('login-error');

  if (!email || !password) { if(errorEl) errorEl.textContent = 'Vui lòng nhập đầy đủ thông tin.'; return; }
  btn.disabled = true; btn.textContent = 'Đang đăng nhập...';
  if (errorEl) errorEl.textContent = '';

  try {
    const res = await apiCall('/auth/login', 'POST', { email, password });
    setToken(res.data.token);
    setUser(res.data);
    showToast('Đăng nhập thành công! Chào mừng ' + res.data.fullName, 'success');

    // Merge guest cart
    try { await apiCall('/cart/merge', 'POST', { sessionId: getSessionId() }); } catch {}

    // Redirect
    const redirect = getQueryParam('redirect');
    if (redirect && redirect.startsWith('/')) window.location.href = redirect;
    else if (res.data.role === 'admin' || res.data.role === 'staff') window.location.href = '/admin/dashboard.html';
    else window.location.href = '/index.html';
  } catch (err) {
    if (errorEl) errorEl.textContent = err.message;
    btn.disabled = false; btn.textContent = 'Đăng nhập';
  }
}

// ===== REGISTER PAGE =====
async function handleRegister(e) {
  e.preventDefault();
  const form = e.target;
  const fullName = form.querySelector('#fullName').value.trim();
  const email = form.querySelector('#email').value.trim();
  const password = form.querySelector('#password').value;
  const confirmPassword = form.querySelector('#confirmPassword').value;
  const phone = form.querySelector('#phone')?.value.trim();
  const btn = form.querySelector('[type="submit"]');
  const errorEl = document.getElementById('register-error');

  if (errorEl) errorEl.textContent = '';
  if (!fullName || !email || !password) { if(errorEl) errorEl.textContent = 'Vui lòng nhập đầy đủ thông tin.'; return; }
  if (password.length < 6) { if(errorEl) errorEl.textContent = 'Mật khẩu phải có ít nhất 6 ký tự.'; return; }
  if (password !== confirmPassword) { if(errorEl) errorEl.textContent = 'Mật khẩu xác nhận không khớp.'; return; }

  btn.disabled = true; btn.textContent = 'Đang đăng ký...';

  try {
    const res = await apiCall('/auth/register', 'POST', { fullName, email, password, phone });
    setToken(res.data.token);
    setUser(res.data);
    showToast('Đăng ký thành công! Chào mừng bạn đến TanHuy Computer 🎉', 'success');
    setTimeout(() => window.location.href = '/index.html', 800);
  } catch (err) {
    if (errorEl) errorEl.textContent = err.message;
    btn.disabled = false; btn.textContent = 'Đăng ký';
  }
}

// ===== FORGOT PASSWORD =====
async function handleForgotPassword(e) {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const btn = e.target.querySelector('[type="submit"]');
  const msgEl = document.getElementById('forgot-msg');

  if (!email) return;
  btn.disabled = true; btn.textContent = 'Đang gửi...';

  try {
    const res = await apiCall('/auth/forgot-password', 'POST', { email });
    if (msgEl) {
      msgEl.className = 'alert alert-success';
      msgEl.textContent = 'Yêu cầu đặt lại mật khẩu đã được gửi. (Dev: Token = ' + res.data.resetToken + ')';
      msgEl.style.display = 'flex';
    }
  } catch (err) {
    if (msgEl) { msgEl.className = 'alert alert-error'; msgEl.textContent = err.message; msgEl.style.display = 'flex'; }
    btn.disabled = false; btn.textContent = 'Gửi yêu cầu';
  }
}

// ===== RESET PASSWORD =====
async function handleResetPassword(e) {
  e.preventDefault();
  const token = getQueryParam('token') || document.getElementById('token')?.value;
  const newPassword = document.getElementById('newPassword').value;
  const confirm = document.getElementById('confirmPassword').value;
  const btn = e.target.querySelector('[type="submit"]');
  const msgEl = document.getElementById('reset-msg');

  if (newPassword !== confirm) { if(msgEl) { msgEl.className='alert alert-error'; msgEl.textContent='Mật khẩu không khớp.'; msgEl.style.display='flex'; } return; }

  btn.disabled = true; btn.textContent = 'Đang cập nhật...';
  try {
    await apiCall('/auth/reset-password', 'POST', { token, newPassword });
    if (msgEl) { msgEl.className='alert alert-success'; msgEl.textContent='Đặt lại mật khẩu thành công! Đang chuyển hướng...'; msgEl.style.display='flex'; }
    setTimeout(() => window.location.href = '/login.html', 1500);
  } catch (err) {
    if (msgEl) { msgEl.className='alert alert-error'; msgEl.textContent=err.message; msgEl.style.display='flex'; }
    btn.disabled = false; btn.textContent = 'Đặt lại mật khẩu';
  }
}

// ===== PROFILE PAGE =====
async function loadProfile() {
  if (!isLoggedIn()) { window.location.href = '/login.html'; return; }
  try {
    const res = await apiCall('/auth/profile');
    const user = res.data;
    const fill = (id, val) => { const el = document.getElementById(id); if(el) el.value = val || ''; };
    fill('fullName', user.fullName); fill('email', user.email); fill('phone', user.phone);
    const avatarEl = document.getElementById('profile-avatar');
    if (avatarEl && user.avatarUrl) avatarEl.src = user.avatarUrl;
    const nameEl = document.getElementById('profile-name');
    if (nameEl) nameEl.textContent = user.fullName;
    const roleEl = document.getElementById('profile-role');
    if (roleEl) roleEl.textContent = user.role;
    const joinEl = document.getElementById('profile-join');
    if (joinEl) joinEl.textContent = formatDate(user.createdAt);
  } catch (err) { showToast(err.message, 'error'); }
}

async function handleUpdateProfile(e) {
  e.preventDefault();
  const btn = e.target.querySelector('[type="submit"]');
  const payload = {
    fullName: document.getElementById('fullName').value.trim(),
    phone: document.getElementById('phone')?.value.trim(),
    avatarUrl: document.getElementById('avatarUrl')?.value.trim(),
    currentPassword: document.getElementById('currentPassword')?.value,
    newPassword: document.getElementById('newPassword')?.value,
  };
  btn.disabled = true; btn.textContent = 'Đang lưu...';
  try {
    await apiCall('/auth/profile', 'PUT', payload);
    // Update cached user info
    const u = getUser();
    if (u) { u.fullName = payload.fullName; setUser(u); }
    showToast('Cập nhật thông tin thành công!', 'success');
  } catch (err) { showToast(err.message, 'error'); }
  finally { btn.disabled = false; btn.textContent = 'Lưu thay đổi'; }
}

// ===== AUTO-ATTACH EVENTS =====
document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  if (loginForm) loginForm.addEventListener('submit', handleLogin);

  const registerForm = document.getElementById('register-form');
  if (registerForm) registerForm.addEventListener('submit', handleRegister);

  const forgotForm = document.getElementById('forgot-form');
  if (forgotForm) forgotForm.addEventListener('submit', handleForgotPassword);

  const resetForm = document.getElementById('reset-form');
  if (resetForm) resetForm.addEventListener('submit', handleResetPassword);

  const profileForm = document.getElementById('profile-form');
  if (profileForm) { profileForm.addEventListener('submit', handleUpdateProfile); loadProfile(); }

  // Redirect if already logged in on auth pages
  const authPage = document.querySelector('.auth-page');
  if (authPage && isLoggedIn() && !window.location.href.includes('reset-password')) {
    window.location.href = '/index.html';
  }
});
