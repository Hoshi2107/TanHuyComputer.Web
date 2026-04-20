document.addEventListener("DOMContentLoaded", () => {
    if (localStorage.getItem("thc_token")) {
        window.location.href = "index.html";
        return;
    }

    const registerForm = document.getElementById("register-form");
    const errorMsg = document.getElementById("register-error");
    const successMsg = document.getElementById("register-success");

    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const fullname = document.getElementById("fullname").value.trim();
        const email = document.getElementById("email").value.trim();
        const phone = document.getElementById("phone").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirm-password").value;

        errorMsg.style.display = "none";
        successMsg.style.display = "none";

        if (password.length < 6) {
            errorMsg.textContent = "Mật khẩu phải có ít nhất 6 ký tự.";
            errorMsg.style.display = "block";
            return;
        }

        if (password !== confirmPassword) {
            errorMsg.textContent = "Mật khẩu xác nhận không khớp.";
            errorMsg.style.display = "block";
            return;
        }

        try {
            const result = await apiCall('/auth/register', 'POST', {
                fullName: fullname,
                email: email,
                phone: phone,
                password: password
            });

            if (result && result.success) {
                successMsg.style.display = "block";
                setTimeout(() => {
                    window.location.href = "login.html";
                }, 2000);
            } else {
                errorMsg.textContent = result?.message || "Đăng ký thất bại.";
                errorMsg.style.display = "block";
            }
        } catch (error) {
            errorMsg.textContent = error.message || "Có lỗi xảy ra khi đăng ký.";
            errorMsg.style.display = "block";
        }
    });
});
