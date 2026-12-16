require("dotenv").config();

const mysql = require("mysql2/promise");

let db;

if (process.env.DATABASE_URL) {

    // Hostinger database connection
    db = mysql.createPool(process.env.DATABASE_URL);

    console.log("Using hosted MySQL configuration");

} else {

    // Local MySQL database connection
    db = mysql.createPool({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    });

    console.log("Using local MySQL configuration");
}

module.exports = db;