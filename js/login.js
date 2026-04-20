document.addEventListener("DOMContentLoaded", () => {
    // Nếu đã đăng nhập thì redirect về index
    if (localStorage.getItem("thc_token")) {
        window.location.href = "index.html";
        return;
    }

    const loginForm = document.getElementById("login-form");
    const errorMsg = document.getElementById("login-error");

    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;

        // Reset error state
        errorMsg.style.display = "none";
        
        try {
            // Giả định apiCall đã được import từ api.js (được include trước login.js)
            const result = await apiCall('/auth/login', 'POST', {
                email: email,
                password: password
            });

            if (result && result.data && result.data.token) {
                // Lưu token và user info
                localStorage.setItem("thc_token", result.data.token);
                localStorage.setItem("thc_user", JSON.stringify({
                    userId: result.data.userId,
                    fullName: result.data.fullName,
                    email: result.data.email,
                    role: result.data.role,
                    avatarUrl: result.data.avatarUrl
                }));
                
                // Merge giỏ hàng guest vào tài khoản
                const sessionId = localStorage.getItem('thc_session'); // key từ api.js SESSION_KEY
                if (sessionId) {
                    try {
                        await apiCall('/cart/merge', 'POST', { sessionId });
                    } catch (mergeErr) {
                        console.warn('Merge cart failed (non-critical):', mergeErr.message);
                    }
                }

                // Redirect
                if (result.data.role === 'admin' || result.data.role === 'staff') {
                    window.location.href = "admin/dashboard.html";
                } else {
                    window.location.href = "index.html";
                }
            } else {
                errorMsg.textContent = result?.message || "Phản hồi từ máy chủ không hợp lệ.";
                errorMsg.style.display = "block";
            }
        } catch (error) {
            errorMsg.textContent = error.message || "Email hoặc mật khẩu không chính xác.";
            errorMsg.style.display = "block";
        }
    });
});
