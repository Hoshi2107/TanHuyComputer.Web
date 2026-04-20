document.addEventListener('DOMContentLoaded', () => {
    const userStr = localStorage.getItem('thc_user');
    const token = localStorage.getItem('thc_token');
    
    if (!token || !userStr) {
        window.location.href = 'login.html';
        return;
    }

    let user = JSON.parse(userStr);

    // Initial load UI
    document.getElementById('sidebar-name').textContent = user.fullName || 'Người dùng';
    document.getElementById('sidebar-email').textContent = user.email;
    if(user.fullName) {
        document.getElementById('sidebar-avatar').textContent = user.fullName.charAt(0).toUpperCase();
    }
    
    document.getElementById('pf-email').value = user.email;
    document.getElementById('pf-name').value = user.fullName || '';
    document.getElementById('pf-phone').value = user.phone || '';

    // Tabs
    document.querySelectorAll('.tab-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            document.querySelectorAll('.tab-link').forEach(l => l.classList.remove('active'));
            document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
            
            this.classList.add('active');
            const target = document.getElementById(this.dataset.tab);
            target.classList.add('active');

            if(this.dataset.tab === 'tab-address') {
                loadAddresses();
            }
        });
    });

    // Update Profile
    document.getElementById('form-profile').addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = document.getElementById('profile-msg');
        try {
            // Assuming this API exists based on requirement: "gọi PUT /api/auth/profile"
            const fullName = document.getElementById('pf-name').value;
            const phone = document.getElementById('pf-phone').value;
            
            const res = await apiCall('/auth/profile', 'PUT', { fullName, phone });
            
            if(res.success) {
                user.fullName = fullName;
                user.phone = phone;
                localStorage.setItem('thc_user', JSON.stringify(user));
                
                document.getElementById('sidebar-name').textContent = fullName;
                document.getElementById('sidebar-avatar').textContent = fullName.charAt(0).toUpperCase();
                
                msg.textContent = 'Cập nhật thành công!';
                msg.style.color = '#16a34a';
            }
        } catch (err) {
            msg.textContent = err.message || 'Lỗi cập nhật';
            msg.style.color = '#dc2626';
        }
    });

    // Change Password
    document.getElementById('form-password').addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = document.getElementById('pwd-msg');
        const oldPwd = document.getElementById('old-pwd').value;
        const newPwd = document.getElementById('new-pwd').value;
        const confirmPwd = document.getElementById('confirm-pwd').value;

        if (newPwd !== confirmPwd) {
            msg.textContent = 'Mật khẩu xác nhận không khớp!';
            msg.style.color = '#dc2626';
            return;
        }

        try {
            const res = await apiCall('/auth/change-password', 'POST', {
                currentPassword: oldPwd,
                newPassword: newPwd
            });
            if (res.success) {
                msg.textContent = 'Đổi mật khẩu thành công!';
                msg.style.color = '#16a34a';
                document.getElementById('form-password').reset();
            }
        } catch (err) {
            msg.textContent = err.message || 'Lỗi đổi mật khẩu';
            msg.style.color = '#dc2626';
        }
    });

    // Addresses
    async function loadAddresses() {
        try {
            const res = await apiCall('/addresses');
            const addresses = res.data || [];
            const container = document.getElementById('address-list');

            if (addresses.length === 0) {
                container.innerHTML = '<p class="text-muted">Bạn chưa có địa chỉ nào.</p>';
                return;
            }

            // Save globally for edit
            window.allAddresses = addresses;

            container.innerHTML = addresses.map(a => `
                <div class="address-card">
                    ${a.isDefault ? '<span class="address-badge">Mặc định</span>' : ''}
                    <div><strong>${a.receiverName}</strong> | ${a.phone}</div>
                    <div style="margin-top: 8px; color: #666;">${a.fullAddress || a.streetAddress}</div>
                    
                    <div class="address-actions">
                        <a href="javascript:void(0)" onclick="editAddress(${a.addressId})" style="color: var(--primary);">Sửa</a>
                        ${!a.isDefault ? `<a href="javascript:void(0)" onclick="deleteAddress(${a.addressId})" style="color: #dc2626;">Xóa</a>` : ''}
                        ${!a.isDefault ? `<button class="btn btn-outline btn-sm" style="margin-left:auto" onclick="setDefaultAddress(${a.addressId})">Thiết lập mặc định</button>` : ''}
                    </div>
                </div>
            `).join('');

        } catch (err) {
            document.getElementById('address-list').innerHTML = `<p style="color:red">Lỗi tải địa chỉ: ${err.message}</p>`;
        }
    }

    document.getElementById('btn-add-address').addEventListener('click', () => {
        document.getElementById('form-address').reset();
        document.getElementById('addr-id').value = '';
        document.getElementById('addr-modal-title').textContent = 'Thêm địa chỉ mới';
        document.getElementById('address-modal').classList.add('active');
    });

    document.getElementById('form-address').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('addr-id').value;
        const payload = {
            receiverName: document.getElementById('modal-addr-name').value,
            phone: document.getElementById('modal-addr-phone').value,
            streetAddress: document.getElementById('modal-addr-detail').value,
            province: 'TP. Hồ Chí Minh', // Mock or add proper dropdown
            district: 'Quận 1',
            ward: 'Phường Bến Nghé',
            isDefault: document.getElementById('modal-addr-default').checked
        };

        try {
            if (id) {
                await apiCall(`/addresses/${id}`, 'PUT', payload);
            } else {
                await apiCall('/addresses', 'POST', payload);
            }
            document.getElementById('address-modal').classList.remove('active');
            loadAddresses();
        } catch (err) {
            alert('Lỗi: ' + err.message);
        }
    });

    window.editAddress = function(id) {
        const addr = window.allAddresses.find(a => a.addressId === id);
        if(!addr) return;
        
        document.getElementById('addr-id').value = addr.addressId;
        document.getElementById('modal-addr-name').value = addr.receiverName;
        document.getElementById('modal-addr-phone').value = addr.phone;
        document.getElementById('modal-addr-detail').value = addr.streetAddress;
        document.getElementById('modal-addr-default').checked = addr.isDefault;
        
        document.getElementById('addr-modal-title').textContent = 'Sửa địa chỉ';
        document.getElementById('address-modal').classList.add('active');
    }

    window.deleteAddress = async function(id) {
        if(!confirm('Bạn chắc chắn muốn xóa địa chỉ này?')) return;
        try {
            await apiCall(`/addresses/${id}`, 'DELETE');
            loadAddresses();
        } catch(err) {
            alert(err.message);
        }
    }
    
    window.setDefaultAddress = async function(id) {
        try {
            await apiCall(`/addresses/${id}/default`, 'PUT');
            loadAddresses();
        } catch(err) {
            alert(err.message);
        }
    }
});
