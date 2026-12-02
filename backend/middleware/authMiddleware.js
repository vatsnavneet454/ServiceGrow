
const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {

    const token = req.cookies?.servicegrow_token;

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Please login first"
        });
    }

    try {

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        req.user = decoded;

        next();

    } catch (error) {

        return res.status(401).json({
            success: false,
            message: "Invalid or expired session"
        });
    }
}

module.exports = authMiddleware;
