document.addEventListener("DOMContentLoaded", function () {

    const API_URL = "../../backend/api/auth.php";

    // LOGIN FORM
    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;
            const message = document.getElementById("loginMessage");
            const submitButton = loginForm.querySelector('[type="submit"]');

            if (!email || !password) {
                showMessage(message, "Please enter your email and password.", "error");
                return;
            }

            if (password.length < 8) {
                showMessage(message, "Password must contain at least 8 characters.", "error");
                return;
            }

            try {
                if (submitButton) submitButton.disabled = true;

                showMessage(message, "Signing in...", "success");

                const response = await fetch(API_URL, {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        action: "login",
                        email: email,
                        password: password
                    })
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    showMessage(
                        message,
                        result.message || "Login failed. Please try again.",
                        "error"
                    );
                    return;
                }

                showMessage(message, "Login successful! Opening dashboard...", "success");

                setTimeout(function () {
                    window.location.href = "dashboard.html";
                }, 1000);

            } catch (error) {
                console.error("Login error:", error);
                showMessage(
                    message,
                    "Unable to connect to server. Please try again.",
                    "error"
                );
            } finally {
                if (submitButton) submitButton.disabled = false;
            }
        });
    }

    // SIGNUP FORM
    const signupForm = document.getElementById("signupForm");

    if (signupForm) {
        signupForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const fullName = document.getElementById("fullName").value.trim();
            const email = document.getElementById("signupEmail").value.trim();
            const phone = document.getElementById("phone").value.trim();
            const password = document.getElementById("signupPassword").value;
            const confirmPassword = document.getElementById("confirmPassword").value;
            const terms = document.getElementById("terms").checked;
            const message = document.getElementById("signupMessage");
            const submitButton = signupForm.querySelector('[type="submit"]');

            if (!fullName || !email || !phone || !password || !confirmPassword) {
                showMessage(message, "Please complete all fields.", "error");
                return;
            }

            if (password.length < 8) {
                showMessage(message, "Password must contain at least 8 characters.", "error");
                return;
            }

            if (password !== confirmPassword) {
                showMessage(message, "Passwords do not match.", "error");
                return;
            }

            if (!terms) {
                showMessage(message, "Please accept the Terms & Conditions.", "error");
                return;
            }

            try {
                if (submitButton) submitButton.disabled = true;

                showMessage(message, "Creating your account...", "success");

                const response = await fetch(API_URL, {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        action: "signup",
                        fullName: fullName,
                        email: email,
                        phone: phone,
                        password: password
                    })
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    showMessage(
                        message,
                        result.message || "Account creation failed.",
                        "error"
                    );
                    return;
                }

                showMessage(
                    message,
                    "Account created successfully! Redirecting to Login...",
                    "success"
                );

                setTimeout(function () {
                    window.location.href = "login.html";
                }, 1500);

            } catch (error) {
                console.error("Signup error:", error);
                showMessage(
                    message,
                    "Unable to connect to server. Please try again.",
                    "error"
                );
            } finally {
                if (submitButton) submitButton.disabled = false;
            }
        });
    }

    // PASSWORD SHOW / HIDE
    document.querySelectorAll(".toggle-password").forEach(function (button) {
        button.addEventListener("click", function () {
            const input = button.parentElement.querySelector("input");

            if (!input) return;

            if (input.type === "password") {
                input.type = "text";
                button.textContent = "HIDE";
            } else {
                input.type = "password";
                button.textContent = "SHOW";
            }
        });
    });

    // FORGOT PASSWORD DEMO
    const forgotPassword = document.querySelector(".forgot-password");

    if (forgotPassword) {
        forgotPassword.addEventListener("click", function (event) {
            event.preventDefault();
            alert("Password recovery will be connected in a future update.");
        });
    }

});

function showMessage(element, message, type) {
    if (!element) return;

    element.textContent = message;
    element.className = "form-message " + type;
}