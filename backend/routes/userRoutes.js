
const express = require("express");
const router = express.Router();

const {
    getMyProfile,
    getAllEmployees
} = require("../controllers/userController");

const {
    verifyToken,
    authorizeRole,
    requirePasswordChanged
} = require("../middleware/authMiddleware");

// Employee can view their own profile
router.get(
    "/my-profile",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    getMyProfile
);

// Admin can view all employees
router.get(
    "/",
    verifyToken,
    authorizeRole("admin"),
    getAllEmployees
);

module.exports = router;
