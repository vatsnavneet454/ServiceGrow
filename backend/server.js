
require("dotenv").config();
const path = require("path");
const express = require("express");
const helmet = require("helmet");
const db = require("./db");

const authRoutes = require("./routes/auth");
const customerRoutes = require("./routes/customers");
const cookieParser = require("cookie-parser");
const authMiddleware = require("./middleware/authMiddleware");

const app = express();

app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                scriptSrc: [
                    "'self'",
                    "https://cdn.jsdelivr.net"
                ],
                scriptSrcAttr: ["'none'"]
            }
        }
    })
);
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use("/api/auth", authRoutes);
app.use("/api/customers", customerRoutes);
// Home API
app.get("/", (req, res) => {
    res.sendFile(
        path.join(__dirname, "..", "index.html")
    );
});

// Database connection API
app.get("/api/health", async (req, res) => {
    try {
        await db.query("SELECT 1");

        res.json({
            success: true,
            message: "ServiceGrow database connected"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

// Protected User API
app.get("/api/auth/me", authMiddleware, async (req, res) => {
    try {

        const [users] = await db.execute(
            `SELECT id, full_name, business_name,
             industry, email, phone, country, role, created_at
             FROM users WHERE id = ?`,
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "User not found"
            });
        }

        res.json({
            success: true,
            user: users[0]
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
});

// Start Server
const PORT = process.env.PORT || 5000;

// ==========================================
// RESET PASSWORD FRONTEND ROUTES
// ==========================================

const frontendPath = path.join(__dirname, "..");

app.get("/reset-password.html", (req, res) => {

    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");

    res.sendFile(
        path.join(frontendPath, "reset-password.html")
    );

});

app.get("/reset-password.css", (req, res) => {

    res.sendFile(
        path.join(frontendPath, "reset-password.css")
    );

});

app.get("/reset-password.js", (req, res) => {

    res.sendFile(
        path.join(frontendPath, "reset-password.js")
    );

});

// ==========================================
// SERVICEGROW FRONTEND FILES
// ==========================================

const publicFiles = [

    "index.html",
    "style.css",
    "script.js",

    "login.html",
    "login.css",
    "login.js",

    "login-popup.css",
    "login-popup.js",

    "register.html",
    "register.css",
    "register.js",

    "privacy.html",
    "terms.html",
    "terms.css",

    "servicegrow-logo.png",
    "sitemap.xml"

];

publicFiles.forEach(file => {

    app.get(`/${file}`, (req, res) => {

        res.sendFile(
            path.join(__dirname, "..", file)
        );

    });

});
// ==========================================
// PROTECTED BUSINESS DASHBOARD
// ==========================================

app.get(
    "/business-dashboard.html",
    authMiddleware,
    (req, res) => {

        if (req.user.role !== "business") {
            return res.status(403).send("Access Denied");
        }

        res.setHeader("Cache-Control", "no-store");

        res.sendFile(
            path.join(__dirname, "..", "business-dashboard.html")
        );
    }
);


// ==========================================
// PROTECTED ADMIN DASHBOARD
// ==========================================

app.get(
    "/admin-dashboard.html",
    authMiddleware,
    (req, res) => {

        if (req.user.role !== "admin") {
            return res.status(403).send("Access Denied");
        }

        res.setHeader("Cache-Control", "no-store");

        res.sendFile(
            path.join(__dirname, "..", "admin-dashboard.html")
        );
    }
);


// ==========================================
// DASHBOARD CSS AND JS FILES
// ==========================================

const dashboardAssets = [
    "business-dashboard.css",
    "business-dashboard.js",
    "admin-dashboard.css",
    "admin-dashboard.js"
];

dashboardAssets.forEach((file) => {

    app.get(`/${file}`, (req, res) => {

        res.sendFile(
            path.join(__dirname, "..", file)
        );

    });

});
app.listen(PORT, "0.0.0.0", () => {
    console.log(
        `ServiceGrow Server Running on Port ${PORT}`
    );
});