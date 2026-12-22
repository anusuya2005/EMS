
const express = require("express");
const router = express.Router();
const loginLimiter = require("../middleware/loginLimiter");

const {
    login,
    changePassword
} = require("../controllers/authController");

const {
    verifyToken
} = require("../middleware/authMiddleware");

router.post("/login", loginLimiter, login);

router.post(
    "/change-password",
    verifyToken,
    changePassword
);

module.exports = router;
