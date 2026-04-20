document.addEventListener('DOMContentLoaded', () => {
    if (!localStorage.getItem('thc_token')) {
        window.location.href = 'login.html';
        return;
    }

    const currentPath = window.location.pathname;

    let currentPage = 1;

    if (currentPath.includes('order-detail.html')) {
        initOrderDetail();
    } else {
        initOrdersList();
    }

    // Helper: format currency
    function formatCurrency(val) {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
    }

    // Helper: format date
    function formatDate(dateStr) {
        return new Date(dateStr).toLocaleString('vi-VN');
    }

    // Helper: Get status badge
    function getStatusBadge(status) {
        switch(status) {
            case 'Đặt hàng': return '<span class="badge badge-blue">Đặt hàng</span>';
            case 'Xử lý': return '<span class="badge badge-yellow">Xử lý</span>';
            case 'Vận chuyển': return '<span class="badge badge-orange">Vận chuyển</span>';
            case 'Đã giao': return '<span class="badge badge-green">Đã giao</span>';
            case 'Hủy': return '<span class="badge badge-red">Hủy</span>';
            case 'Cancelled': return '<span class="badge badge-red">Hủy</span>';
            default: return `<span class="badge badge-blue">${status}</span>`;
        }
    }

    // === ORDERS LIST LOGIC ===

    async function initOrdersList() {
        await fetchOrders(currentPage);
    }

    async function fetchOrders(page) {
        try {
            const res = await apiCall(`/orders?page=${page}&pageSize=10`);
            // API trả: { success, data: [...], pagination: { page, pageSize, total, totalPages } }
            const items = res.data || [];
            const pagination = res.pagination || {};

            const tbody = document.getElementById('orders-tbody');

            if (items.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">Bạn chưa có đơn hàng nào.</td></tr>';
                document.getElementById('orders-pagination').innerHTML = '';
                return;
            }

            tbody.innerHTML = items.map(o => `
                <tr>
                    <td><strong>${o.orderCode}</strong></td>
                    <td>${formatDate(o.createdAt)}</td>
                    <td style="color: var(--primary); font-weight: 500;">${formatCurrency(o.totalAmount)}</td>
                    <td>${getStatusBadge(o.orderStatus)}</td>
                    <td>
                        <a href="order-detail.html?code=${o.orderCode}" class="btn-sm btn-view" style="text-decoration:none;">Xem</a>
                        ${(o.orderStatus === 'Đặt hàng' || o.orderStatus === 'Chờ xử lý' || o.orderStatus === 'Pending') ?
                            `<button class="btn-sm btn-cancel" onclick="cancelOrder(${o.orderId})">Hủy</button>` : ''}
                    </td>
                </tr>
            `).join('');

            // Pagination — dùng res.pagination thay vì data.totalPages
            const totalPages = pagination.totalPages || 1;
            if (totalPages > 1) {
                let pgHtml = '';
                for(let i = 1; i <= totalPages; i++) {
                    pgHtml += `<button class="page-item ${i === page ? 'active' : ''}" onclick="changeOrderPage(${i})">${i}</button>`;
                }
                document.getElementById('orders-pagination').innerHTML = pgHtml;
            } else {
                document.getElementById('orders-pagination').innerHTML = '';
            }

        } catch (err) {
            console.error('FetchOrders error:', err);
            alert('Lỗi load đơn hàng: ' + err.message);
            document.getElementById('orders-tbody').innerHTML = `<tr><td colspan="5" style="text-align: center; color: red;">Lỗi: ${err.message}</td></tr>`;
        }
    }

    window.changeOrderPage = function(page) {
        currentPage = page;
        fetchOrders(page);
    }

    window.cancelOrder = async function(id) {
        if (!confirm('Bạn có chắc chắn muốn hủy đơn hàng này?')) return;
        try {
            await apiCall(`/orders/${id}/cancel`, 'PUT');
            alert('Đã hủy đơn hàng');
            fetchOrders(currentPage);
        } catch(err) {
            alert('Lỗi: ' + err.message);
        }
    }


    // === ORDER DETAIL LOGIC ===
    async function initOrderDetail() {
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get('code');
        if (!code) {
            window.location.href = 'orders.html';
            return;
        }

        try {
            const res = await apiCall(`/orders/${code}`);
            const order = res.data;

            document.getElementById('detail-order-code').textContent = order.orderCode;
            document.getElementById('detail-status').innerHTML = getStatusBadge(order.orderStatus);
            document.getElementById('detail-date').textContent = formatDate(order.createdAt);
            
            // Assuming order has shipping address embedded or returned
            document.getElementById('detail-name').textContent = order.shippingAddress?.receiverName || order.userFullName || '-';
            document.getElementById('detail-phone').textContent = order.shippingAddress?.phone || order.userPhone || '-';
            document.getElementById('detail-address').textContent = order.shippingAddress?.fullAddress || order.shippingAddress?.streetAddress || '-';
            
            if (order.note) {
                document.getElementById('row-note').style.display = 'flex';
                document.getElementById('detail-note').textContent = order.note;
            }

            document.getElementById('detail-payment-method').textContent = order.paymentMethodName || 'COD';

            // Products
            if (order.items && order.items.length > 0) {
                document.getElementById('detail-products').innerHTML = order.items.map(i => `
                    <div class="product-item">
                        <img src="${i.thumbnailUrl || 'https://via.placeholder.com/70'}" alt="">
                        <div style="flex: 1;">
                            <div style="font-weight: 500;">${i.productName}</div>
                            <div style="font-size: 0.9rem; color: #666; margin-top: 5px;">${formatCurrency(i.unitPrice)} x ${i.quantity}</div>
                        </div>
                        <div style="font-weight: 600; color: var(--primary);">
                            ${formatCurrency(i.unitPrice * i.quantity)}
                        </div>
                    </div>
                `).join('');
            }

            // Summary
            document.getElementById('detail-subtotal').textContent = formatCurrency(order.totalAmount + (order.discountAmount || 0));
            if (order.discountAmount > 0) {
                document.getElementById('detail-row-discount').style.display = 'flex';
                document.getElementById('detail-discount').textContent = `-${formatCurrency(order.discountAmount)}`;
            }
            document.getElementById('detail-total').textContent = formatCurrency(order.totalAmount);

            // Timeline
            const history = order.history || [];
            if (history.length > 0) {
                document.getElementById('detail-timeline').innerHTML = history.map((h, index) => `
                    <div class="timeline-item ${index === history.length - 1 ? 'active' : ''}">
                        <div class="timeline-date">${formatDate(h.createdAt)}</div>
                        <div class="timeline-content">${h.status} - ${h.note || 'Cập nhật trạng thái'}</div>
                    </div>
                `).join('');
            } else {
                document.getElementById('detail-timeline').innerHTML = `
                    <div class="timeline-item active">
                        <div class="timeline-date">${formatDate(order.createdAt)}</div>
                        <div class="timeline-content">Đặt hàng thành công</div>
                    </div>
                `;
            }

        } catch (err) {
            alert('Không tìm thấy đơn hàng: ' + err.message);
            window.location.href = 'orders.html';
        }
    }
});
