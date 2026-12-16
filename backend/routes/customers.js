const express = require("express");
const router = express.Router();

const db = require("../db");
const authMiddleware = require("../middleware/authMiddleware");

// Authentication and business role verification

router.use(authMiddleware);

router.use((req, res, next) => {
    if (req.user.role !== "business") {
        return res.status(403).json({
            success: false,
            message: "Access denied."
        });
    }

    next();
});

// Validate customer details

function validateCustomer(body) {
    const {
        customer_name,
        email = "",
        phone = "",
        notes = ""
    } = body || {};

    if (
        typeof customer_name !== "string" ||
        typeof email !== "string" ||
        typeof phone !== "string" ||
        typeof notes !== "string"
    ) {
        return "Invalid customer details.";
    }

    if (!customer_name.trim() || customer_name.length > 150) {
        return "Enter a valid customer name.";
    }

    if (
        email &&
        (email.length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    ) {
        return "Enter a valid email address.";
    }

    if (phone.length > 30) {
        return "Enter a valid phone number.";
    }

    if (notes.length > 5000) {
        return "Notes cannot exceed 5000 characters.";
    }

    return null;
}

// ==========================================
// 1. ADD CUSTOMER
// ==========================================

router.post("/", async (req, res) => {
    try {
        const error = validateCustomer(req.body);

        if (error) {
            return res.status(400).json({
                success: false,
                message: error
            });
        }

        const {
            customer_name,
            email = "",
            phone = "",
            notes = ""
        } = req.body;

        const business_id = req.user.id;

        const [result] = await db.query(
            `INSERT INTO customers
            (business_id, customer_name, email, phone, notes)
            VALUES (?, ?, ?, ?, ?)`,
            [
                business_id,
                customer_name.trim(),
                email.trim() || null,
                phone.trim() || null,
                notes.trim() || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Customer added successfully.",
            customerId: result.insertId
        });

    } catch (error) {
        console.error("Add customer error:", error.code);

        res.status(500).json({
            success: false,
            message: "Unable to add customer."
        });
    }
});

// ==========================================
// 2. GET ALL CUSTOMERS
// ==========================================

router.get("/", async (req, res) => {
    try {
        const [customers] = await db.query(
            `SELECT id, customer_name, email, phone,
                    notes, created_at, updated_at
             FROM customers
             WHERE business_id = ?
             ORDER BY created_at DESC, id DESC`,
            [req.user.id]
        );

        res.json({
            success: true,
            total: customers.length,
            customers
        });

    } catch (error) {
        console.error("Get customers error:", error.code);

        res.status(500).json({
            success: false,
            message: "Unable to fetch customers."
        });
    }
});

// Validate customer ID

router.param("id", (req, res, next, id) => {
    if (
        !/^[1-9]\d*$/.test(id) ||
        !Number.isSafeInteger(Number(id))
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid customer ID."
        });
    }

    next();
});

// ==========================================
// 3. GET SINGLE CUSTOMER
// ==========================================

router.get("/:id", async (req, res) => {
    try {
        const [customers] = await db.query(
            `SELECT id, customer_name, email, phone,
                    notes, created_at, updated_at
             FROM customers
             WHERE id = ? AND business_id = ?`,
            [req.params.id, req.user.id]
        );

        if (customers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        res.json({
            success: true,
            customer: customers[0]
        });

    } catch (error) {
        console.error("Get customer error:", error.code);

        res.status(500).json({
            success: false,
            message: "Unable to fetch customer."
        });
    }
});

// ==========================================
// 4. UPDATE CUSTOMER
// ==========================================

router.put("/:id", async (req, res) => {
    try {
        const error = validateCustomer(req.body);

        if (error) {
            return res.status(400).json({
                success: false,
                message: error
            });
        }

        const {
            customer_name,
            email = "",
            phone = "",
            notes = ""
        } = req.body;

        const [result] = await db.query(
            `UPDATE customers
             SET customer_name = ?,
                 email = ?,
                 phone = ?,
                 notes = ?
             WHERE id = ? AND business_id = ?`,
            [
                customer_name.trim(),
                email.trim() || null,
                phone.trim() || null,
                notes.trim() || null,
                req.params.id,
                req.user.id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        res.json({
            success: true,
            message: "Customer updated successfully."
        });

    } catch (error) {
        console.error("Update customer error:", error.code);

        res.status(500).json({
            success: false,
            message: "Unable to update customer."
        });
    }
});

// ==========================================
// 5. DELETE CUSTOMER
// ==========================================

router.delete("/:id", async (req, res) => {
    try {
        const [result] = await db.query(
            `DELETE FROM customers
             WHERE id = ? AND business_id = ?`,
            [req.params.id, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        res.json({
            success: true,
            message: "Customer deleted successfully."
        });

    } catch (error) {
        console.error("Delete customer error:", error.code);

        res.status(500).json({
            success: false,
            message: "Unable to delete customer."
        });
    }
});

module.exports = router;