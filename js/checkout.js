document.addEventListener('DOMContentLoaded', () => {
    if (!localStorage.getItem('thc_token')) {
        window.location.href = 'login.html?redirect=checkout.html';
        return;
    }

    let subtotal = 0;
    let discountAmount = 0;
    let selectedAddressId = null;
    let selectedCouponId = null;

    initCheckout();

    async function initCheckout() {
        await loadCart();
        await loadAddresses();
    }

    async function loadCart() {
        try {
            const res = await apiCall('/cart');
            const items = res.data?.items || [];
            if (items.length === 0) {
                alert("Giỏ hàng trống!");
                window.location.href = 'index.html';
                return;
            }

            subtotal = res.data.subtotal; // Fixed from totalAmount

            const container = document.getElementById('checkout-products');
            container.innerHTML = items.map(i => `
                <div class="order-product">
                    <img src="${i.thumbnailUrl || 'https://via.placeholder.com/60'}" alt="${i.productName}">
                    <div style="flex: 1;">
                        <div style="font-weight: 500">${i.productName}</div>
                        <div style="font-size: 0.85rem; color: #666; margin-top: 5px;">SL: ${i.quantity} x ${formatCurrency(i.unitPrice)}</div>
                    </div>
                </div>
            `).join('');

            updateSummary();
        } catch (err) {
            console.error(err);
            document.getElementById('checkout-products').innerHTML = '<span class="error-msg">Không thể tải giỏ hàng</span>';
        }
    }

    async function loadAddresses() {
        try {
            const res = await apiCall('/addresses');
            const addresses = res.data || [];
            const container = document.getElementById('address-list');

            if (addresses.length === 0) {
                container.innerHTML = '<p class="text-muted">Bạn chưa có địa chỉ giao hàng.</p>';
                document.getElementById('new-address-form').style.display = 'block';
                document.getElementById('btn-new-address').style.display = 'none';
                return;
            }

            container.innerHTML = addresses.map(a => `
                <div class="address-card ${a.isDefault ? 'selected' : ''}" data-id="${a.addressId}">
                    <input type="radio" name="address" ${a.isDefault ? 'checked' : ''} style="margin-top: 3px;">
                    <div>
                        <strong>${a.receiverName} - ${a.phone}</strong>
                        <div style="font-size: 0.9rem; color: #666; margin-top: 4px;">${a.fullAddress || a.streetAddress}</div>
                    </div>
                </div>
            `).join('');

            const rDefault = addresses.find(a => a.isDefault);
            if(rDefault) selectedAddressId = rDefault.addressId;
            else if(addresses.length > 0) selectedAddressId = addresses[0].addressId;

            // Add click events
            document.querySelectorAll('.address-card').forEach(card => {
                card.addEventListener('click', function() {
                    document.querySelectorAll('.address-card').forEach(c => c.classList.remove('selected'));
                    this.classList.add('selected');
                    this.querySelector('input').checked = true;
                    selectedAddressId = this.dataset.id;
                });
            });

        } catch (err) {
            console.error(err);
        }
    }

    // New address toggle
    document.getElementById('btn-new-address').addEventListener('click', () => {
        document.getElementById('new-address-form').style.display = 'block';
        document.getElementById('btn-new-address').style.display = 'none';
    });
    
    document.getElementById('btn-cancel-address').addEventListener('click', () => {
        document.getElementById('new-address-form').style.display = 'none';
        document.getElementById('btn-new-address').style.display = 'block';
    });

    document.getElementById('btn-save-address').addEventListener('click', async () => {
        const name = document.getElementById('addr-name').value.trim();
        const phone = document.getElementById('addr-phone').value.trim();
        const detail = document.getElementById('addr-detail').value.trim();
        if(!name || !phone || !detail) { alert('Vui lòng điền đủ thông tin'); return; }

        try {
            await apiCall('/addresses', 'POST', {
                recipientName: name,
                phone: phone,
                detailAddress: detail,
                isDefault: true
            });
            document.getElementById('new-address-form').style.display = 'none';
            document.getElementById('btn-new-address').style.display = 'block';
            await loadAddresses(); // reload list
        } catch(err) {
            alert(err.message);
        }
    });

    // Payment methods toggle
    document.querySelectorAll('.payment-method').forEach(method => {
        method.addEventListener('click', function() {
            document.querySelectorAll('.payment-method').forEach(m => m.classList.remove('selected'));
            this.classList.add('selected');
            this.querySelector('input').checked = true;
        });
    });

    // Coupon Apply
    document.getElementById('btn-apply-coupon').addEventListener('click', async () => {
        const code = document.getElementById('coupon-code').value.trim();
        const msg = document.getElementById('coupon-msg');
        if(!code) return;

        try {
            const res = await apiCall('/coupons/validate', 'POST', { code: code, orderTotal: subtotal });
            if(res.success && res.data) {
                const coupon = res.data;
                selectedCouponId = code; // Changed to simply code for later usage
                
                if(coupon.discountType === 'percent') {
                    discountAmount = (subtotal * coupon.discountValue) / 100;
                    if(coupon.maxDiscount && discountAmount > coupon.maxDiscount) discountAmount = coupon.maxDiscount;
                } else {
                    discountAmount = coupon.discountValue;
                }
                
                msg.textContent = `Áp dụng thành công! Giảm ${formatCurrency(discountAmount)}`;
                msg.style.color = '#16a34a';
                updateSummary();
            }
        } catch(err) {
            msg.textContent = err.message || 'Mã giảm giá không hợp lệ hoặc hết hạn';
            msg.style.color = '#dc2626';
            selectedCouponId = null;
            discountAmount = 0;
            updateSummary();
        }
    });

    function updateSummary() {
        document.getElementById('summary-subtotal').textContent = formatCurrency(subtotal);
        if (discountAmount > 0) {
            document.getElementById('row-discount').style.display = 'flex';
            document.getElementById('summary-discount').textContent = `-${formatCurrency(discountAmount)}`;
        } else {
            document.getElementById('row-discount').style.display = 'none';
        }
        
        const total = Math.max(0, subtotal - discountAmount);
        document.getElementById('summary-total').textContent = formatCurrency(total);
    }

    // Form currency helper
    function formatCurrency(val) {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
    }

    // Place order
    document.getElementById('btn-place-order').addEventListener('click', async () => {
        if (!selectedAddressId) {
            alert('Vui lòng chọn hoặc thêm địa chỉ giao hàng.');
            return;
        }

        const methodId = parseInt(document.querySelector('.payment-method.selected input').value);
        const note = document.getElementById('order-note').value;

        try {
            // Disable button
            document.getElementById('btn-place-order').disabled = true;
            document.getElementById('btn-place-order').textContent = 'Đang xử lý...';

            const payload = {
                addressId: parseInt(selectedAddressId),
                methodId: methodId,
                couponCode: selectedCouponId,
                note: note
            };

            const res = await apiCall('/orders', 'POST', payload);
            
            if(res.success) {
                alert('Đặt hàng thành công!');
                window.location.href = 'orders.html';
            }
        } catch(err) {
            alert(err.message || 'Có lỗi xảy ra khi đặt hàng');
            document.getElementById('btn-place-order').disabled = false;
            document.getElementById('btn-place-order').textContent = 'ĐẶT HÀNG';
        }
    });
});
