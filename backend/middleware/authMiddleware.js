
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verify JWT token
const verifyToken = async (req, res, next) => {
    try {
        // Get token from request header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Access denied. No token provided."
            });
        }

        const token = authHeader.split(" ")[1];

        // Verify token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Check whether user still exists and is active
        const user = await User.findById(decoded.userId).select("-password");

        if (!user || !user.isActive) {
            return res.status(401).json({
                message: "Invalid or inactive user."
            });
        }

        // Attach user information to request
        req.user = user;

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token."
        });
    }
};

// Check user role
const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {

        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied. You do not have permission."
            });
        }

        next();
    };
};


const requirePasswordChanged = (req, res, next) => {
    if (req.user.mustChangePassword) {
        return res.status(403).json({
            message: "Please change your temporary password before accessing this feature."
        });
    }

    next();
};


module.exports = {
    verifyToken,
    authorizeRole,
    requirePasswordChanged
};