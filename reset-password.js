
// ==========================================
// SERVICEGROW - RESET PASSWORD SYSTEM
// ==========================================

const form = document.getElementById("resetPasswordForm");

const newPassword = document.getElementById("newPassword");
const confirmPassword = document.getElementById("confirmPassword");

const resetButton = document.getElementById("resetButton");
const resetMessage = document.getElementById("resetMessage");

const requirements = document.querySelectorAll(
    ".password-requirements li"
);

const API_URL = "/api/auth/reset-password";

// ==========================================
// GET RESET TOKEN FROM URL
// ==========================================

const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get("token");

const validToken = typeof token === "string" &&
    /^[a-f0-9]{64}$/.test(token);

let isSubmitting = false;
let isCompleted = false;

// Remove token from visible URL

if (token) {
    window.history.replaceState(
        null,
        "",
        window.location.pathname
    );
}

// ==========================================
// DISPLAY MESSAGE
// ==========================================

function showMessage(message, type) {

    resetMessage.textContent = message;
    resetMessage.className = `reset-message ${type}`;

}

// ==========================================
// PASSWORD VALIDATION
// ==========================================

function validatePassword() {

    const password = newPassword.value;
    const confirmation = confirmPassword.value;

    const validLength = password.length >= 8;

    const validBytes =
        password.length > 0 &&
        new TextEncoder().encode(password).length <= 72;

    const passwordsMatch =
        password === confirmation && password.length > 0;

    requirements[0].classList.toggle("valid", validLength);
    requirements[1].classList.toggle("valid", validBytes);
    requirements[2].classList.toggle("valid", passwordsMatch);

    const isValid =
        validLength &&
        validBytes &&
        passwordsMatch &&
        validToken;

    resetButton.disabled =
        !isValid || isSubmitting || isCompleted;

    return isValid;

}

newPassword.addEventListener("input", validatePassword);
confirmPassword.addEventListener("input", validatePassword);

// ==========================================
// SHOW / HIDE PASSWORD
// ==========================================

document.querySelectorAll(".toggle-password")
    .forEach(button => {

        button.addEventListener("click", () => {

            const input = document.getElementById(
                button.dataset.target
            );

            const isHidden = input.type === "password";

            input.type = isHidden ? "text" : "password";

            button.textContent = isHidden ? "Hide" : "Show";

            button.setAttribute(
                "aria-label",
                isHidden ? "Hide password" : "Show password"
            );

        });

    });

// ==========================================
// CHECK RESET LINK
// ==========================================

if (!validToken) {

    showMessage(
        "Invalid reset link. Please request a new password reset email.",
        "error"
    );

    newPassword.disabled = true;
    confirmPassword.disabled = true;
    resetButton.disabled = true;

}

// ==========================================
// RESET PASSWORD API
// ==========================================

form.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (isSubmitting || isCompleted || !validatePassword()) {
        return;
    }

    isSubmitting = true;
    resetButton.disabled = true;
    resetButton.textContent = "Resetting Password...";

    resetMessage.className = "reset-message";
    resetMessage.textContent = "";

    try {

        const response = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                token: token,
                password: newPassword.value
            })

        });

        const data = await response.json();

        if (response.ok && data.success) {

            isCompleted = true;

            showMessage(
                "Password reset successfully! Redirecting to homepage...",
                "success"
            );

            form.reset();

            newPassword.disabled = true;
            confirmPassword.disabled = true;

            resetButton.textContent = "Password Updated";

            setTimeout(() => {

                window.location.replace("index.html");

            }, 3000);

        } else {

            showMessage(
                data.message || "Unable to reset password.",
                "error"
            );

        }

    } catch (error) {

        showMessage(
            "Unable to connect to the server. Please try again.",
            "error"
        );

    } finally {

        isSubmitting = false;

        if (!isCompleted) {

            resetButton.textContent = "Reset Password →";

            validatePassword();

        }

    }

});

validatePassword();
