// ADMIN JS - Gộp logic cho tất cả trang quản trị
document.addEventListener('DOMContentLoaded', () => {
    // 1. Kiểm tra đăng nhập và quyền admin
    const token = localStorage.getItem('thc_token');
    const userStr = localStorage.getItem('thc_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.role !== 'admin' && user.role !== 'staff') {
        alert('Bạn không có quyền truy cập trang này!');
        window.location.href = '../index.html';
        return;
    }

    const userNameEl = document.getElementById('admin-user-name');
    if(userNameEl) userNameEl.textContent = user.fullName;

    window.logout = function() {
        localStorage.removeItem('thc_token');
        localStorage.removeItem('thc_user');
        window.location.href = '../login.html';
    };

    // Helper formatter
    window.formatCurrency = function(val) {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
    }
    window.formatDate = function(dateStr) {
        return new Date(dateStr).toLocaleString('vi-VN');
    }
    window.getStatusBadge = function(status) {
        switch(status) {
            case 'Đặt hàng': return '<span class="badge badge-info">Đặt hàng</span>';
            case 'Xử lý': return '<span class="badge badge-warning">Xử lý</span>';
            case 'Vận chuyển': return '<span class="badge badge-primary" style="background:#3b82f6;color:white;">Vận chuyển</span>';
            case 'Hoàn thành': 
            case 'Đã giao': return '<span class="badge badge-success">Hoàn thành</span>';
            case 'Hủy': 
            case 'Cancelled': return '<span class="badge badge-danger">Hủy</span>';
            default: return `<span class="badge badge-info">${status}</span>`;
        }
    }

    // 2. Phân định logic dựa trên tên file
    const path = window.location.pathname;

    if (path.includes('dashboard.html')) {
        initDashboard();
    } else if (path.includes('products.html')) {
        initProducts();
    } else if (path.includes('orders.html')) {
        initOrders();
    } else if (path.includes('users.html')) {
        initUsers();
    } else if (path.includes('coupons.html')) {
        initCoupons();
    } else if (path.includes('banners.html')) {
        initBanners();
    } else if (path.includes('reviews.html')) {
        initReviews();
    } else if (path.includes('categories.html')) {
        initCategories();
    }

});

// ==========================================
// DASHBOARD LOGIC
// ==========================================
async function initDashboard() {
    try {
        // Stats
        const statsRes = await apiCall('/admin/dashboard');
        if (statsRes.success) {
            const data = statsRes.data;
            document.getElementById('stat-orders').textContent = data.totalOrders;
            document.getElementById('stat-revenue-today').textContent = formatCurrency(data.totalRevenue);
            document.getElementById('stat-revenue-month').textContent = data.pendingOrders + ' đơn chờ';
            document.getElementById('stat-low-stock').textContent = data.lowStockProducts;
        }

        // Recent Orders
        const ordRes = await apiCall('/admin/orders?page=1&pageSize=5');
        if (ordRes.success && Array.isArray(ordRes.data)) {
            const tbody = document.getElementById('recent-orders-tbody');
            if(ordRes.data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="3" class="text-center">Chưa có đơn hàng</td></tr>';
            } else {
                tbody.innerHTML = ordRes.data.map(o => `
                    <tr>
                        <td style="font-weight: 500;">${o.orderCode || o.orderId}</td>
                        <td style="color: var(--primary); font-weight: 500;">${formatCurrency(o.totalAmount)}</td>
                        <td>${getStatusBadge(o.orderStatus || o.status)}</td>
                    </tr>
                `).join('');
            }
        }

        // Chart Weekly Revenue
        const revRes = await apiCall('/admin/revenue/daily?days=7');
        if (revRes.success && revRes.data) {
            const labels = revRes.data.map(r => new Date(r.date).toLocaleDateString('vi-VN'));
            const dataVals = revRes.data.map(r => r.revenue);

            const ctx = document.getElementById('revenueChart').getContext('2d');
            new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Doanh thu (VNĐ)',
                        data: dataVals,
                        borderColor: '#1a56db',
                        backgroundColor: 'rgba(26, 86, 219, 0.1)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.3
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true }
                    }
                }
            });
        }

    } catch (err) {
        console.error('Lỗi load dashboard:', err);
    }
}

// ==========================================
// PLACEHOLDERS CHO CÁC TRANG KHÁC
// Các trang này sẽ gọi file HTML tương ứng (file 15, 16, 17, 18, 19) 
// ==========================================
// ==========================================
// PRODUCTS LOGIC
// ==========================================
let prdPage = 1;
window.initProducts = function() {
    loadProducts();
    loadCategoriesAndBrandsForForm();
    
    document.getElementById('btn-prd-search').addEventListener('click', () => {
        prdPage = 1;
        loadProducts();
    });
    
    document.getElementById('form-product').addEventListener('submit', saveProduct);
};

async function loadCategoriesAndBrandsForForm() {
    try {
        const [catRes, brandRes] = await Promise.all([
            apiCall('/categories'),
            apiCall('/brands')
        ]);
        const cats = catRes.data || [];
        const brands = brandRes.data || [];

        // Làm phẳng categories
        const flatCats = [];
        function flattenCats(arr) {
            arr.forEach(c => {
                flatCats.push(c);
                if (c.children?.length) flattenCats(c.children);
            });
        }
        flattenCats(cats);

        const catSelect = document.getElementById('prd-category');
        const brandSelect = document.getElementById('prd-brand');
        if (catSelect) {
            catSelect.innerHTML = '<option value="">-- Chọn danh mục --</option>' +
                flatCats.filter(c => c.isActive).map(c =>
                    `<option value="${c.categoryId}">${c.categoryName}</option>`
                ).join('');
        }
        if (brandSelect) {
            brandSelect.innerHTML = '<option value="">-- Chọn thương hiệu --</option>' +
                brands.filter(b => b.isActive !== false).map(b =>
                    `<option value="${b.brandId}">${b.brandName}</option>`
                ).join('');
        }
    } catch (err) {
        console.error('Lỗi load categories/brands:', err);
    }
}

// Helper: Convert text (mỗi dòng "Key: Value") sang JSON object string
function specsTextToJson(text) {
    if (!text || !text.trim()) return null;
    const obj = {};
    text.trim().split('\n').forEach(line => {
        const colonIdx = line.indexOf(':');
        if (colonIdx > 0) {
            const key = line.substring(0, colonIdx).trim();
            const val = line.substring(colonIdx + 1).trim();
            if (key && val) obj[key] = val;
        }
    });
    return Object.keys(obj).length > 0 ? JSON.stringify(obj) : null;
}

// Helper: Convert JSON string sang text (mỗi dòng một thông số)
function specsJsonToText(jsonStr) {
    if (!jsonStr) return '';
    try {
        const obj = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
        return Object.entries(obj).map(([k, v]) => `${k}: ${v}`).join('\n');
    } catch {
        return jsonStr; // Nếu không phải JSON thì giữ nguyên
    }
}

async function loadProducts() {
    const search = document.getElementById('prd-search').value;
    try {
        const res = await apiCall(`/products?page=${prdPage}&pageSize=10&keyword=${encodeURIComponent(search)}`);
        const tbody = document.getElementById('products-tbody');
        // res.data = array, res.pagination = { page, pageSize, total, totalPages }
        const items = Array.isArray(res.data) ? res.data : [];
        const pagination = res.pagination || {};
        
        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">Không tìm thấy sản phẩm</td></tr>';
            document.getElementById('products-pagination').innerHTML = '';
            return;
        }

        window.adminProducts = items;
        
        tbody.innerHTML = items.map((p, idx) => `
            <tr>
                <td>${(prdPage - 1)*10 + idx + 1}</td>
                <td style="display:flex; align-items:center; gap:10px;">
                    <img src="${p.thumbnailUrl || 'https://via.placeholder.com/40'}" style="width:40px;height:40px;object-fit:cover;border-radius:4px;">
                    <strong style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:200px;" title="${p.productName}">${p.productName}</strong>
                </td>
                <td style="color:var(--primary); font-weight:500;">
                    ${formatCurrency(p.salePrice || p.price)}
                    ${p.salePrice ? `<div style="text-decoration:line-through;color:#999;font-size:0.8rem">${formatCurrency(p.price)}</div>` : ''}
                </td>
                <td>${p.stockQuantity}</td>
                <td>${p.isFeatured ? '<span class="badge badge-warning">Nổi bật</span>' : ''}</td>
                <td>
                    <button class="btn-icon" onclick="editProduct(${p.productId})" title="Sửa">✏️</button>
                    <button class="btn-icon btn-icon-danger" onclick="deleteProduct(${p.productId})" title="Xoá">🗑️</button>
                </td>
            </tr>
        `).join('');

        // Pagination
        const prdTotalPages = pagination.totalPages || 1;
        if (prdTotalPages > 1) {
            let pgHtml = '';
            for(let i = 1; i <= prdTotalPages; i++) {
                pgHtml += `<button class="page-item ${i === prdPage ? 'active' : ''}" onclick="prdPage=${i}; loadProducts()">${i}</button>`;
            }
            document.getElementById('products-pagination').innerHTML = pgHtml;
        } else {
            document.getElementById('products-pagination').innerHTML = '';
        }
    } catch (err) {
        document.getElementById('products-tbody').innerHTML = `<tr><td colspan="6" class="text-center" style="color:red">Lỗi: ${err.message}</td></tr>`;
    }
}

window.openProductModal = function() {
    document.getElementById('form-product').reset();
    document.getElementById('prd-id').value = '';
    document.getElementById('prd-modal-title').textContent = 'Thêm sản phẩm';
    document.getElementById('product-modal').classList.add('active');
};

window.editProduct = function(id) {
    const p = window.adminProducts.find(x => x.productId === id);
    if(!p) return;
    
    document.getElementById('prd-id').value = p.productId;
    document.getElementById('prd-name').value = p.productName;
    document.getElementById('prd-slug').value = p.slug;
    document.getElementById('prd-price').value = p.price;
    document.getElementById('prd-sale-price').value = p.salePrice || '';
    document.getElementById('prd-category').value = p.categoryId || '';
    document.getElementById('prd-brand').value = p.brandId || '';
    document.getElementById('prd-stock').value = p.stockQuantity;
    document.getElementById('prd-thumbnail').value = p.thumbnailUrl || '';
    document.getElementById('prd-desc').value = p.description || p.shortDescription || '';
    document.getElementById('prd-specs').value = specsJsonToText(p.specifications || '');
    document.getElementById('prd-featured').checked = p.isFeatured;
    document.getElementById('prd-active').checked = p.isActive;

    document.getElementById('prd-modal-title').textContent = 'Sửa sản phẩm';
    document.getElementById('product-modal').classList.add('active');
};

async function saveProduct(e) {
    e.preventDefault();
    const id = document.getElementById('prd-id').value;
    const payload = {
        productName: document.getElementById('prd-name').value,
        slug: document.getElementById('prd-slug').value,
        price: parseFloat(document.getElementById('prd-price').value),
        salePrice: document.getElementById('prd-sale-price').value ? parseFloat(document.getElementById('prd-sale-price').value) : null,
        categoryId: parseInt(document.getElementById('prd-category').value),
        brandId: parseInt(document.getElementById('prd-brand').value),
        stockQuantity: parseInt(document.getElementById('prd-stock').value),
        lowStockAlert: 5,
        thumbnailUrl: document.getElementById('prd-thumbnail').value,
        description: document.getElementById('prd-desc').value,
        specifications: specsTextToJson(document.getElementById('prd-specs').value),
        isFeatured: document.getElementById('prd-featured').checked,
        isActive: document.getElementById('prd-active').checked
    };

    try {
        if(id) {
            await apiCall(`/products/${id}`, 'PUT', payload);
            alert('Cập nhật thành công');
        } else {
            await apiCall('/products', 'POST', payload);
            alert('Thêm thành công');
        }
        document.getElementById('product-modal').classList.remove('active');
        loadProducts();
    } catch (err) {
        alert(err.message);
    }
}

window.deleteProduct = async function(id) {
    if(!confirm('Xác nhận xóa sản phẩm này?')) return;
    try {
        await apiCall(`/products/${id}`, 'DELETE');
        loadProducts();
    } catch(err) {
        alert(err.message);
    }
};

// ==========================================
// ORDERS LOGIC
// ==========================================
let ordPage = 1;
window.initOrders = function() {
    loadAdminOrders();
    document.getElementById('ord-filter-status').addEventListener('change', () => {
        ordPage = 1;
        loadAdminOrders();
    });
};

async function loadAdminOrders() {
    const status = document.getElementById('ord-filter-status').value;
    try {
        // res.data = array of orders, res.pagination = { page, pageSize, total, totalPages }
        const res = await apiCall(`/admin/orders?page=${ordPage}&pageSize=10`);
        const tbody = document.getElementById('orders-tbody');
        let items = Array.isArray(res.data) ? res.data : [];
        const pagination = res.pagination || {};

        // Filter local theo status nếu có
        if (status) {
            items = items.filter(o => (status === 'Cancelled' ? (o.orderStatus === 'Cancelled' || o.orderStatus === 'Hủy') : o.orderStatus === status));
        }

        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">Không có đơn hàng</td></tr>';
            document.getElementById('orders-pagination').innerHTML = '';
            return;
        }

        tbody.innerHTML = items.map(o => `
            <tr>
                <td><strong>${o.orderCode}</strong></td>
                <td>${o.userFullName || o.userEmail || 'Khách hàng'}</td>
                <td style="color:var(--primary); font-weight:500;">${formatCurrency(o.totalAmount)}</td>
                <td>${getStatusBadge(o.orderStatus)}</td>
                <td>${formatDate(o.createdAt)}</td>
                <td>
                    <select onchange="changeOrderStatus(${o.orderId}, this.value)" style="padding: 4px; border-radius: 4px; border: 1px solid var(--border);">
                        <option value="">Đổi trạng thái</option>
                        <option value="Xử lý">Xử lý</option>
                        <option value="Vận chuyển">Vận chuyển</option>
                        <option value="Hoàn thành">Hoàn thành</option>
                        <option value="Hủy">Hủy</option>
                    </select>
                </td>
            </tr>
        `).join('');

        // Pagination
        const ordTotalPages = pagination.totalPages || 1;
        if (ordTotalPages > 1 && !status) {
            let pgHtml = '';
            for(let i = 1; i <= ordTotalPages; i++) {
                pgHtml += `<button class="page-item ${i === ordPage ? 'active' : ''}" onclick="ordPage=${i}; loadAdminOrders()">${i}</button>`;
            }
            document.getElementById('orders-pagination').innerHTML = pgHtml;
        } else {
            document.getElementById('orders-pagination').innerHTML = '';
        }
    } catch (err) {
        document.getElementById('orders-tbody').innerHTML = `<tr><td colspan="6" class="text-center" style="color:red">Lỗi: ${err.message}</td></tr>`;
    }
}

window.changeOrderStatus = async function(id, newStatus) {
    if(!newStatus) return;
    if(!confirm(`Đổi trạng thái đơn hàng thành: ${newStatus}?`)) {
        loadAdminOrders(); // reset select
        return;
    }
    
    try {
        await apiCall(`/admin/orders/${id}/status`, 'PUT', { newStatus: newStatus });
        alert('Cập nhật thành công!');
        loadAdminOrders();
    } catch (err) {
        alert(err.message);
        loadAdminOrders();
    }
};

// ==========================================
// USERS LOGIC
// ==========================================
let usrPage = 1;
window.initUsers = function() {
    loadUsers();
    
    document.getElementById('btn-usr-search').addEventListener('click', () => {
        usrPage = 1;
        loadUsers();
    });
};

async function loadUsers() {
    const search = document.getElementById('usr-search').value;
    try {
        const res = await apiCall(`/admin/users?page=${usrPage}&pageSize=10&search=${encodeURIComponent(search)}`);
        const tbody = document.getElementById('users-tbody');
        // res.data = array of AdminUserDto, res.pagination = { page, pageSize, total, totalPages }
        const items = Array.isArray(res.data) ? res.data : [];
        const pagination = res.pagination || {};
        
        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center">Không tìm thấy người dùng</td></tr>';
            document.getElementById('users-pagination').innerHTML = '';
            return;
        }

        // AdminUserDto fields: userId, fullName, email, phone, role (NOT roleName), isActive, createdAt
        tbody.innerHTML = items.map((u, idx) => `
            <tr>
                <td>${(usrPage - 1)*10 + idx + 1}</td>
                <td style="font-weight:500">${u.fullName}</td>
                <td>
                    <div>${u.email}</div>
                    <div style="font-size:0.85rem; color:#666;">${u.phone || ''}</div>
                </td>
                <td><span class="badge ${u.role === 'admin' ? 'badge-danger' : 'badge-info'}">${u.role}</span></td>
                <td>${formatDate(u.createdAt)}</td>
                <td>
                    ${u.isActive 
                        ? '<span class="badge badge-success">Đang hoạt động</span>' 
                        : '<span class="badge badge-danger">Bị khóa</span>'}
                </td>
                <td>
                    <button class="btn-icon" title="${u.isActive ? 'Khóa' : 'Mở khóa'}" onclick="toggleUserStatus(${u.userId}, ${u.isActive})">
                        ${u.isActive ? '🔒' : '🔓'}
                    </button>
                </td>
            </tr>
        `).join('');

        const usrTotalPages = pagination.totalPages || 1;
        if (usrTotalPages > 1) {
            let pgHtml = '';
            for(let i = 1; i <= usrTotalPages; i++) {
                pgHtml += `<button class="page-item ${i === usrPage ? 'active' : ''}" onclick="usrPage=${i}; loadUsers()">${i}</button>`;
            }
            document.getElementById('users-pagination').innerHTML = pgHtml;
        } else {
            document.getElementById('users-pagination').innerHTML = '';
        }
    } catch (err) {
        document.getElementById('users-tbody').innerHTML = `<tr><td colspan="7" class="text-center" style="color:red">Lỗi: ${err.message}</td></tr>`;
    }
}

window.toggleUserStatus = async function(id, currentActive) {
    if(!confirm('Xác nhận thay đổi trạng thái user này?')) return;
    try {
        await apiCall(`/admin/users/${id}/status`, 'PUT', { isActive: !currentActive });
        loadUsers();
    } catch(err) {
        alert(err.message);
    }
};

// ==========================================
// COUPONS LOGIC
// ==========================================
let cpnPage = 1;
window.initCoupons = function() {
    loadCoupons();
    document.getElementById('form-coupon').addEventListener('submit', saveCoupon);
};

async function loadCoupons() {
    try {
        const res = await apiCall(`/admin/coupons?page=${cpnPage}&pageSize=10`);
        const tbody = document.getElementById('coupons-tbody');
        // res.data = array of CouponDto, res.pagination = { page, pageSize, total, totalPages }
        const items = Array.isArray(res.data) ? res.data : [];
        const pagination = res.pagination || {};
        
        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center">Chưa có mã giảm giá</td></tr>';
            document.getElementById('coupons-pagination').innerHTML = '';
            return;
        }

        window.adminCoupons = items;

        // CouponDto fields: couponId, code, discountType, discountValue, minOrderValue,
        //                   maxDiscount, maxUses, usedCount, startDate, endDate, isActive
        tbody.innerHTML = items.map(c => `
            <tr>
                <td><strong>${c.code}</strong></td>
                <td>${c.discountType === 'percent' ? 'Phần trăm' : 'Cố định'}</td>
                <td>${c.discountType === 'percent' ? c.discountValue + '%' : formatCurrency(c.discountValue)}</td>
                <td>${formatCurrency(c.minOrderValue || 0)}</td>
                <td>${c.usedCount} / ${c.maxUses ?? '∞'}</td>
                <td>${new Date(c.endDate).toLocaleDateString('vi-VN')}</td>
                <td>
                    ${c.isActive ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-danger">Inactive</span>'}
                </td>
                <td>
                    <button class="btn-icon" onclick="editCoupon(${c.couponId})" title="Sửa">✏️</button>
                </td>
            </tr>
        `).join('');

        const cpnTotalPages = pagination.totalPages || 1;
        if (cpnTotalPages > 1) {
            let pgHtml = '';
            for(let i = 1; i <= cpnTotalPages; i++) {
                pgHtml += `<button class="page-item ${i === cpnPage ? 'active' : ''}" onclick="cpnPage=${i}; loadCoupons()">${i}</button>`;
            }
            document.getElementById('coupons-pagination').innerHTML = pgHtml;
        } else {
            document.getElementById('coupons-pagination').innerHTML = '';
        }
    } catch (err) {
        document.getElementById('coupons-tbody').innerHTML = `<tr><td colspan="8" class="text-center" style="color:red">Lỗi: ${err.message}</td></tr>`;
    }
}

window.openCouponModal = function() {
    document.getElementById('form-coupon').reset();
    document.getElementById('cpn-id').value = '';
    
    // Set default tomorrow
    const tmr = new Date();
    tmr.setDate(tmr.getDate() + 1);
    document.getElementById('cpn-endDate').value = tmr.toISOString().split('T')[0];
    
    document.getElementById('cpn-modal-title').textContent = 'Thêm mã giảm giá';
    document.getElementById('coupon-modal').classList.add('active');
};

window.editCoupon = function(id) {
    // adminCoupons stores CouponDto, so find by couponId
    const c = window.adminCoupons.find(x => x.couponId === id);
    if(!c) return;
    
    document.getElementById('cpn-id').value = c.couponId;
    document.getElementById('cpn-code').value = c.code;
    document.getElementById('cpn-type').value = c.discountType;
    document.getElementById('cpn-value').value = c.discountValue;
    document.getElementById('cpn-min-amount').value = c.minOrderValue || 0;
    document.getElementById('cpn-max-discount').value = c.maxDiscount || '';
    document.getElementById('cpn-qty').value = c.maxUses || '';
    document.getElementById('cpn-endDate').value = c.endDate ? c.endDate.split('T')[0] : '';
    document.getElementById('cpn-active').checked = c.isActive;

    document.getElementById('cpn-modal-title').textContent = 'Sửa mã giảm giá';
    document.getElementById('coupon-modal').classList.add('active');
};

async function saveCoupon(e) {
    e.preventDefault();
    const id = document.getElementById('cpn-id').value;
    const payload = {
        code: document.getElementById('cpn-code').value,
        discountType: document.getElementById('cpn-type').value,
        discountValue: parseFloat(document.getElementById('cpn-value').value),
        minOrderValue: parseFloat(document.getElementById('cpn-min-amount').value) || 0,
        maxDiscount: parseFloat(document.getElementById('cpn-max-discount').value) || null,
        maxUses: parseInt(document.getElementById('cpn-qty').value) || null,
        startDate: new Date().toISOString(),
        endDate: document.getElementById('cpn-endDate').value,
        isActive: document.getElementById('cpn-active').checked
    };

    try {
        if(id) {
            await apiCall(`/admin/coupons/${id}`, 'PUT', payload);
        } else {
            await apiCall('/admin/coupons', 'POST', payload);
        }
        document.getElementById('coupon-modal').classList.remove('active');
        loadCoupons();
    } catch (err) {
        alert(err.message);
    }
}

// ==========================================
// BANNERS LOGIC
// ==========================================
window.initBanners = function() {
    loadBanners();
    document.getElementById('form-banner').addEventListener('submit', saveBanner);
};

async function loadBanners() {
    try {
        // Dùng /admin/banners để lấy TẤT CẢ banners (kể cả ẩn), không phải /banners (chỉ lấy active)
        const res = await apiCall('/admin/banners');
        const tbody = document.getElementById('banners-tbody');
        // Banner model fields (camelCase): bannerId, title, imageUrl, linkUrl, sortOrder, isActive
        const items = Array.isArray(res.data) ? res.data : [];
        
        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">Chưa có banner</td></tr>';
            return;
        }

        window.adminBanners = items;

        tbody.innerHTML = items.map(b => `
            <tr>
                <td><img src="${b.imageUrl}" style="height:60px; border-radius:4px; max-width:120px; object-fit:cover;" onerror="this.src='https://via.placeholder.com/120x60?text=No+Image'"></td>
                <td>
                    <div style="font-weight:500;">${b.title || 'Không tiêu đề'}</div>
                    <div style="font-size:0.8rem; color:#3b82f6;">${b.linkUrl || '<em style="color:#999">Không có link</em>'}</div>
                </td>
                <td>${b.sortOrder}</td>
                <td>${b.isActive ? '<span class="badge badge-success">Hiển thị</span>' : '<span class="badge badge-danger">Ẩn</span>'}</td>
                <td>
                    <button class="btn-icon" onclick="editBanner(${b.bannerId})" title="Sửa">✏️</button>
                    <button class="btn-icon btn-icon-danger" onclick="deleteBanner(${b.bannerId})" title="Xoá">🗑️</button>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        document.getElementById('banners-tbody').innerHTML = `<tr><td colspan="5" class="text-center" style="color:red">Lỗi tải banners: ${err.message}</td></tr>`;
        console.error('loadBanners error:', err);
    }
}

window.openBannerModal = function() {
    document.getElementById('form-banner').reset();
    document.getElementById('bnr-id').value = '';
    document.getElementById('bnr-modal-title').textContent = 'Thêm Banner';
    document.getElementById('banner-modal').classList.add('active');
};

window.editBanner = function(id) {
    // Banner model dùng: bannerId, title, imageUrl, linkUrl, sortOrder, isActive
    const b = window.adminBanners.find(x => x.bannerId === id);
    if (!b) {
        console.error('Không tìm thấy banner bannerId =', id);
        return;
    }
    
    document.getElementById('bnr-id').value = b.bannerId;
    document.getElementById('bnr-title').value = b.title || '';
    document.getElementById('bnr-image').value = b.imageUrl || '';
    document.getElementById('bnr-link').value = b.linkUrl || '';
    document.getElementById('bnr-order').value = b.sortOrder ?? 0;
    document.getElementById('bnr-active').checked = b.isActive;

    document.getElementById('bnr-modal-title').textContent = 'Sửa Banner';
    document.getElementById('banner-modal').classList.add('active');
};

async function saveBanner(e) {
    e.preventDefault();
    const id = document.getElementById('bnr-id').value;
    // Banner model: title, imageUrl, linkUrl, sortOrder, isActive
    const payload = {
        title: document.getElementById('bnr-title').value,
        imageUrl: document.getElementById('bnr-image').value,
        linkUrl: document.getElementById('bnr-link').value,
        sortOrder: parseInt(document.getElementById('bnr-order').value) || 0,
        isActive: document.getElementById('bnr-active').checked
    };

    try {
        if (id) {
            await apiCall(`/admin/banners/${id}`, 'PUT', payload);
            alert('Cập nhật banner thành công!');
        } else {
            await apiCall('/admin/banners', 'POST', payload);
            alert('Thêm banner thành công!');
        }
        document.getElementById('banner-modal').classList.remove('active');
        loadBanners();
    } catch (err) {
        alert('Lỗi: ' + err.message);
        console.error('saveBanner error:', err);
    }
}

window.deleteBanner = async function(id) {
    if(!confirm('Xác nhận xoá banner?')) return;
    try {
        await apiCall(`/admin/banners/${id}`, 'DELETE');
        loadBanners();
    } catch (err) {
        alert(err.message);
    }
}

// ==========================================
// REVIEWS LOGIC
// ==========================================
let revPage = 1;
window.initReviews = function() {
    loadReviews();
    document.getElementById('btn-rev-search').addEventListener('click', () => {
        revPage = 1;
        loadReviews();
    });
    document.getElementById('rev-filter-status').addEventListener('change', () => {
        revPage = 1;
        loadReviews();
    });
};

async function loadReviews() {
    const status = document.getElementById('rev-filter-status').value;
    const productId = document.getElementById('rev-filter-product').value;
    const tbody = document.getElementById('reviews-tbody');

    tbody.innerHTML = '<tr><td colspan="8" class="text-center">Đang tải...</td></tr>';

    try {
        // API: GET /api/admin/reviews?status=&productId=&page=&pageSize=
        // Backend trả: { success, data: [...], pagination: { page, pageSize, total, totalPages } }
        let url = `/admin/reviews?page=${revPage}&pageSize=15`;
        if (status) url += `&status=${encodeURIComponent(status)}`;
        if (productId) url += `&productId=${encodeURIComponent(productId)}`;

        const res = await apiCall(url);
        // res.data = Array<ReviewDto>, res.pagination = { page, pageSize, total, totalPages }
        const items = Array.isArray(res.data) ? res.data : [];
        const pagination = res.pagination || {};
        const total = pagination.total ?? 0;
        const totalPages = pagination.totalPages ?? 1;

        const badge = document.getElementById('rev-count-badge');
        if (badge) badge.textContent = `Tổng: ${total} đánh giá`;

        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center">Không có đánh giá nào</td></tr>';
            document.getElementById('reviews-pagination').innerHTML = '';
            return;
        }

        window.adminReviews = items;

        const stars = (n) => '⭐'.repeat(Math.min(n, 5));
        tbody.innerHTML = items.map(r => `
            <tr>
                <td>${r.reviewId}</td>
                <td style="font-size:0.85rem">
                    ${r.productName ? `<a href="../product-detail.html?slug=${r.productSlug}" target="_blank" style="color:var(--primary)">${r.productName}</a>` : `ID: ${r.productId}`}
                </td>
                <td style="font-size:0.85rem">${r.userFullName || 'N/A'}</td>
                <td style="color:#f59e0b; letter-spacing:1px">${stars(r.rating)} (${r.rating})</td>
                <td style="font-size:0.85rem; max-width:220px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis;" title="${(r.comment||'').replace(/"/g,'&quot;')}">
                    ${r.comment || '<em style="color:#999">Không có nội dung</em>'}
                </td>
                <td style="font-size:0.8rem; white-space:nowrap">${formatDate(r.createdAt)}</td>
                <td>
                    ${r.status === 'approved'
                        ? '<span class="badge badge-success">Đã duyệt</span>'
                        : '<span class="badge badge-warning">Chờ duyệt</span>'}
                </td>
                <td>
                    ${r.status !== 'approved'
                        ? `<button class="btn-icon" title="Duyệt" onclick="approveReview(${r.reviewId})">✅</button>`
                        : ''}
                    <button class="btn-icon btn-icon-danger" title="Xóa" onclick="deleteReview(${r.reviewId})">🗑️</button>
                </td>
            </tr>
        `).join('');

        // Pagination
        if (totalPages > 1) {
            let pgHtml = '';
            for (let i = 1; i <= totalPages; i++) {
                pgHtml += `<button class="page-item ${i === revPage ? 'active' : ''}" onclick="revPage=${i}; loadReviews()">${i}</button>`;
            }
            document.getElementById('reviews-pagination').innerHTML = pgHtml;
        } else {
            document.getElementById('reviews-pagination').innerHTML = '';
        }
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center" style="color:red">Lỗi tải đánh giá: ${err.message}</td></tr>`;
        console.error('loadReviews error:', err);
    }
}

window.approveReview = async function(id) {
    if (!confirm('Duyệt đánh giá này?')) return;
    try {
        await apiCall(`/admin/reviews/${id}/approve`, 'PUT');
        loadReviews();
    } catch (err) {
        alert(err.message);
    }
};

window.deleteReview = async function(id) {
    if (!confirm('Xác nhận xóa đánh giá này?')) return;
    try {
        await apiCall(`/admin/reviews/${id}`, 'DELETE');
        loadReviews();
    } catch (err) {
        alert(err.message);
    }
};

// ==========================================
// CATEGORIES & BRANDS LOGIC
// ==========================================
window.initCategories = function() {
    loadCategories();
    loadAdminBrands();
    document.getElementById('form-category').addEventListener('submit', saveCategory);
    document.getElementById('form-brand').addEventListener('submit', saveBrand);
};

async function loadCategories() {
    const tbody = document.getElementById('categories-tbody');
    try {
        const res = await apiCall('/categories');
        const items = res.data || [];
        window.adminCategories = items;

        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center">Chưa có danh mục</td></tr>';
            return;
        }
        tbody.innerHTML = items.map(c => `
            <tr>
                <td>${c.categoryId}</td>
                <td style="font-weight:500">${c.categoryName}</td>
                <td style="font-size:0.85rem;color:#64748b">${c.slug}</td>
                <td>
                    <button class="btn-icon" title="Sửa" onclick="editCategory(${c.categoryId})">\u270f\ufe0f</button>
                    <button class="btn-icon btn-icon-danger" title="Xóa" onclick="deleteCategory(${c.categoryId})">\ud83d\uddd1\ufe0f</button>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color:red">Lỗi: ${err.message}</td></tr>`;
    }
}

async function loadAdminBrands() {
    const tbody = document.getElementById('brands-tbody');
    try {
        const res = await apiCall('/brands');
        const items = res.data || [];
        window.adminBrandsData = items;

        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center">Chưa có thương hiệu</td></tr>';
            return;
        }
        tbody.innerHTML = items.map(b => `
            <tr>
                <td>${b.brandId}</td>
                <td style="display:flex;align-items:center;gap:8px">
                    ${b.logoUrl ? `<img src="${b.logoUrl}" style="height:24px;object-fit:contain">` : ''}
                    <span style="font-weight:500">${b.brandName}</span>
                </td>
                <td style="font-size:0.85rem;color:#64748b">${b.slug}</td>
                <td>
                    <button class="btn-icon" title="Sửa" onclick="editBrandItem(${b.brandId})">\u270f\ufe0f</button>
                    <button class="btn-icon btn-icon-danger" title="Xóa" onclick="deleteBrandItem(${b.brandId})">\ud83d\uddd1\ufe0f</button>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color:red">Lỗi: ${err.message}</td></tr>`;
    }
}

window.openCatModal = function() {
    document.getElementById('form-category').reset();
    document.getElementById('cat-id').value = '';
    document.getElementById('cat-modal-title').textContent = 'Thêm danh mục';
    document.getElementById('cat-modal').classList.add('active');
};

window.editCategory = function(id) {
    const c = (window.adminCategories || []).find(x => x.categoryId === id);
    if (!c) return;
    document.getElementById('cat-id').value = c.categoryId;
    document.getElementById('cat-name').value = c.categoryName;
    document.getElementById('cat-slug').value = c.slug || '';
    document.getElementById('cat-desc').value = c.description || '';
    document.getElementById('cat-modal-title').textContent = 'Sửa danh mục';
    document.getElementById('cat-modal').classList.add('active');
};

async function saveCategory(e) {
    e.preventDefault();
    const id = document.getElementById('cat-id').value;
    const payload = {
        categoryName: document.getElementById('cat-name').value,
        slug: document.getElementById('cat-slug').value || null,
        description: document.getElementById('cat-desc').value || null
    };
    try {
        if (id) {
            await apiCall(`/categories/${id}`, 'PUT', payload);
        } else {
            await apiCall('/categories', 'POST', payload);
        }
        document.getElementById('cat-modal').classList.remove('active');
        loadCategories();
    } catch (err) {
        alert(err.message);
    }
}

window.deleteCategory = async function(id) {
    if (!confirm('Xác nhận xóa danh mục này? Các sản phẩm thuộc danh mục có thể bị ảnh hưởng.')) return;
    try {
        await apiCall(`/categories/${id}`, 'DELETE');
        loadCategories();
    } catch (err) {
        alert(err.message);
    }
};

// --- Brands ---
window.openBrandModal = function() {
    document.getElementById('form-brand').reset();
    document.getElementById('brand-id').value = '';
    document.getElementById('brand-modal-title').textContent = 'Thêm thương hiệu';
    document.getElementById('brand-modal').classList.add('active');
};

window.editBrandItem = function(id) {
    const b = (window.adminBrandsData || []).find(x => x.brandId === id);
    if (!b) return;
    document.getElementById('brand-id').value = b.brandId;
    document.getElementById('brand-name').value = b.brandName;
    document.getElementById('brand-slug').value = b.slug || '';
    document.getElementById('brand-logo').value = b.logoUrl || '';
    document.getElementById('brand-modal-title').textContent = 'Sửa thương hiệu';
    document.getElementById('brand-modal').classList.add('active');
};

async function saveBrand(e) {
    e.preventDefault();
    const id = document.getElementById('brand-id').value;
    const payload = {
        brandName: document.getElementById('brand-name').value,
        slug: document.getElementById('brand-slug').value || null,
        logoUrl: document.getElementById('brand-logo').value || null
    };
    try {
        if (id) {
            await apiCall(`/brands/${id}`, 'PUT', payload);
        } else {
            await apiCall('/brands', 'POST', payload);
        }
        document.getElementById('brand-modal').classList.remove('active');
        loadAdminBrands();
    } catch (err) {
        alert(err.message);
    }
}

window.deleteBrandItem = async function(id) {
    if (!confirm('Xác nhận xóa thương hiệu này?')) return;
    try {
        await apiCall(`/brands/${id}`, 'DELETE');
        loadAdminBrands();
    } catch (err) {
        alert(err.message);
    }
};
