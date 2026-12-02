const crypto = require("crypto");
const { sendEmail } = require("../mailer");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");    
const rateLimit = require("express-rate-limit");
const db = require("../db");

const router = express.Router();

const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20
});

// Registration API
router.post("/register", registerLimiter, async (req, res) => {

    try {

        const {
            full_name,
            business_name,
            industry,
            email,
            phone,
            country,
            password
        } = req.body;

        // Validate required fields
        const fields = [
            full_name, business_name, industry,
            email, phone, country, password
        ];

        if (fields.some(value =>
            typeof value !== "string" || !value.trim()
        )) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Invalid email address"
            });
        }

        // Password validation
        if (password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters and at most 72 bytes"
            });
        }

        // Check existing user
        const [existingUser] = await db.execute(
            "SELECT id FROM users WHERE email = ?",
            [normalizedEmail]
        );

        if (existingUser.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // Insert user into MySQL
        await db.execute(
            `INSERT INTO users
            (full_name, business_name, industry,
             email, phone, country, password_hash, role)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                full_name.trim(),
                business_name.trim(),
                industry.trim(),
                normalizedEmail,
                phone.trim(),
                country.trim(),
                passwordHash,
                "business"
            ]
        );

        res.status(201).json({
            success: true,
            message: "Registration successful!"
        });

    } catch (error) {

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        console.error("Registration error:", error.code);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
});

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10
});

// Login API
router.post("/login", loginLimiter, async (req, res) => {

    try {

        const { email, password } = req.body;

        // Validate input
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid email and password are required"
            });
        }

        // Find registered user
        const [users] = await db.execute(
            "SELECT * FROM users WHERE email = ?",
            [email.trim().toLowerCase()]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const user = users[0];

        // Verify password
        const isMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: process.env.JWT_EXPIRES_IN || "1d"
            }
        );

        // Store token in HTTP-only cookie
        res.cookie("servicegrow_token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 24 * 60 * 60 * 1000,
            path: "/"
        });

        res.status(200).json({
            success: true,
            message: "Login successful!",
            user: {
                id: user.id,
                full_name: user.full_name,
                business_name: user.business_name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {

        console.error("Login error:", error.message);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
});

// Logout API
router.post("/logout", (req, res) => {

    res.clearCookie("servicegrow_token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    });

    res.status(200).json({
        success: true,
        message: "Logout successful!"
    });

});

// ==========================================
// FORGOT PASSWORD API
// ==========================================

const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: {
        success: false,
        message: "Too many requests. Try again later."
    }
});

router.post("/forgot-password", forgotPasswordLimiter, async (req, res) => {

    const genericMessage =
        "If your email is registered, you will receive a password reset link.";

    try {

        const { email } = req.body;

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter your email."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Find registered user

        const [users] = await db.execute(
            "SELECT id, email FROM users WHERE email = ?",
            [normalizedEmail]
        );

        if (users.length === 0) {
            return res.json({
                success: true,
                message: genericMessage
            });
        }

        const user = users[0];

        // Generate secure reset token

        const resetToken = crypto.randomBytes(32).toString("hex");

        const tokenHash = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");

        const expiry = Number(process.env.RESET_TOKEN_EXPIRY) || 15;

        // Store hashed token in database

        await db.execute(
            `INSERT INTO password_resets
            (user_id, token_hash, expires_at)
            VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
            [user.id, tokenHash, expiry]
        );

        // Generate reset link

        const resetLink =
            `${process.env.FRONTEND_URL}/reset-password.html?token=${resetToken}`;

        // Send password reset email

        await sendEmail(
            user.email,
            "Reset Your ServiceGrow Password",
            `
            <div style="font-family:Arial;max-width:600px;margin:auto;">

                <div style="background:#14243b;padding:25px;text-align:center;">
                    <h1 style="color:#ff963b;">ServiceGrow</h1>
                </div>

                <div style="padding:30px;background:#f5f5f5;">

                    <h2>Reset Your Password</h2>

                    <p>Hello,</p>

                    <p>We received a request to reset your
                    ServiceGrow account password.</p>

                    <p>Click the button below to create
                    a new password.</p>

                    <a href="${resetLink}"
                    style="display:inline-block;
                    background:#f58220;
                    color:white;
                    padding:14px 25px;
                    text-decoration:none;
                    border-radius:6px;">
                        Reset Password
                    </a>

                    <p>This link will expire in ${expiry} minutes.</p>

                    <p>If you did not request a password reset,
                    you can safely ignore this email.</p>

                    <p>Best Regards,<br>
                    <strong>ServiceGrow Support Team</strong></p>

                </div>
            </div>
            `
        );

        return res.json({
            success: true,
            message: genericMessage
        });

    } catch (error) {

        console.error("Forgot password error:", error.code || "Unknown error");

        return res.json({
            success: true,
            message: genericMessage
        });
    }
});

// ==========================================
// RESET PASSWORD API
// ==========================================

const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: {
        success: false,
        message: "Too many attempts. Try again later."
    }
});

router.post("/reset-password", resetPasswordLimiter, async (req, res) => {

    let connection;

    try {

        const { token, password } = req.body;

        // Validate reset token

        if (typeof token !== "string" ||
            !/^[a-f0-9]{64}$/.test(token)) {

            return res.status(400).json({
                success: false,
                message: "Invalid reset token."
            });
        }

        // Validate new password

        if (typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72) {

            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters and no more than 72 bytes."
            });
        }

        // Hash received token

        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // Hash new password

        const passwordHash = await bcrypt.hash(password, 12);

        connection = await db.getConnection();

        await connection.beginTransaction();

        // Find valid reset request

        const [requests] = await connection.execute(
            `SELECT id, user_id
             FROM password_resets
             WHERE token_hash = ?
             AND expires_at > NOW()
             AND used_at IS NULL
             FOR UPDATE`,
            [tokenHash]
        );

        if (requests.length === 0) {

            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Reset link is invalid or expired."
            });
        }

        const resetRequest = requests[0];

        // Update user password

        await connection.execute(
            `UPDATE users
             SET password_hash = ?
             WHERE id = ?`,
            [passwordHash, resetRequest.user_id]
        );

        // Invalidate all existing reset tokens

        await connection.execute(
            `UPDATE password_resets
             SET used_at = NOW()
             WHERE user_id = ?
             AND used_at IS NULL`,
            [resetRequest.user_id]
        );

        await connection.commit();

        return res.json({
            success: true,
            message: "Password reset successfully. Please login with your new password."
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error(
            "Reset password error:",
            error.code || "Unknown error"
        );

        return res.status(500).json({
            success: false,
            message: "Something went wrong. Please try again."
        });

    } finally {

        if (connection) {
            connection.release();
        }

    }

});

module.exports = router;
