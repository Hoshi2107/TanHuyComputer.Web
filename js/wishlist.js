document.addEventListener('DOMContentLoaded', () => {
    if (!localStorage.getItem('thc_token')) {
        window.location.href = 'login.html?redirect=wishlist.html';
        return;
    }

    function formatCurrency(val) {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
    }

    async function loadWishlist() {
        try {
            const res = await apiCall('/wishlist');
            const products = res.data || [];
            const grid = document.getElementById('wishlist-grid');

            if (products.length === 0) {
                grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 50px; background: #fff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);"><h3 style="margin-bottom: 15px; color: #666;">Chưa có sản phẩm yêu thích</h3><a href="products.html" class="btn btn-primary">Tiếp tục mua sắm</a></div>';
                return;
            }

            grid.innerHTML = products.map(p => {
                const hasDiscount = p.salePrice && p.salePrice < p.price;
                const priceHtml = hasDiscount 
                    ? `<span class="price-sale">${formatCurrency(p.salePrice)}</span><span class="price-original" style="text-decoration:line-through;color:#999;font-size:0.85rem;margin-left:5px;">${formatCurrency(p.price)}</span>` 
                    : `<span class="price-normal">${formatCurrency(p.price)}</span>`;

                return `
                <div class="product-card" id="wishlist-item-${p.productId}">
                    <div class="product-card-image">
                        <a href="product-detail.html?slug=${p.slug}">
                            <img src="${p.thumbnailUrl || 'https://via.placeholder.com/300x300'}" alt="${p.productName}">
                        </a>
                    </div>
                    <div class="product-card-body">
                        <a href="product-detail.html?slug=${p.slug}" class="product-name">${p.productName}</a>
                        <div class="product-price" style="margin-top: 10px;">
                            ${priceHtml}
                        </div>
                    </div>
                    <div class="product-card-footer wishlist-actions" style="border-top: none; padding-top: 0;">
                        <button class="btn-remove-wishlist" onclick="removeFromWishlist(${p.productId})">Thùng rác</button>
                        <button class="btn-add-cart-wishlist" onclick="addToCartFromWishlist(${p.productId}, '${p.productName}')">🛒 Thêm giỏ</button>
                    </div>
                </div>
                `;
            }).join('');

        } catch (err) {
            document.getElementById('wishlist-grid').innerHTML = `<p style="grid-column:1/-1; color: red;">Lỗi tải dữ liệu: ${err.message}</p>`;
        }
    }

    window.removeFromWishlist = async function(productId) {
        if (!confirm('Xoá sản phẩm này khỏi danh sách yêu thích?')) return;
        try {
            await apiCall(`/wishlist/${productId}`, 'DELETE');
            document.getElementById(`wishlist-item-${productId}`).remove();
            
            // Recheck if empty
            if (document.querySelectorAll('.product-card').length === 0) {
                document.getElementById('wishlist-grid').innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 50px; background: #fff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);"><h3 style="margin-bottom: 15px; color: #666;">Chưa có sản phẩm yêu thích</h3><a href="products.html" class="btn btn-primary">Tiếp tục mua sắm</a></div>';
            }
        } catch (err) {
            alert('Lỗi: ' + err.message);
        }
    }

    window.addToCartFromWishlist = async function(productId, productName) {
        try {
            await apiCall('/cart/add', 'POST', { productId, quantity: 1 });
            alert(`Đã thêm ${productName} vào giỏ hàng`);
        } catch (err) {
            alert(err.message);
        }
    }

    loadWishlist();
});
