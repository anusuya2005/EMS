
const express = require("express");
const router = express.Router();

const {
    checkIn,
    checkOut,
    getMyMonthlyAttendance,
    getAllAttendance
} = require("../controllers/attendanceController");

const { requireOnboardingApproved } = require("../middleware/onboardingMiddleware");

const {
    verifyToken,
    authorizeRole,
    requirePasswordChanged
} = require("../middleware/authMiddleware");

// Employee Check-in
router.post(
    "/check-in",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    requireOnboardingApproved,
    checkIn
);

// Employee Check-out
router.post(
    "/check-out",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    requireOnboardingApproved,
    checkOut
);

// Employee Monthly Attendance
router.get(
    "/my-attendance",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    requireOnboardingApproved,
    getMyMonthlyAttendance
);

// Admin: Get All Employees' Attendance
router.get(
    "/admin",
    verifyToken,
    authorizeRole("admin"),
    getAllAttendance
);

module.exports = router;
