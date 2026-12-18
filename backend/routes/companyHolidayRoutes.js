
const express = require("express");
const router = express.Router();

const {
    createHoliday,
    getHolidays,
    deleteHoliday
} = require("../controllers/companyHolidayController");

const { requireOnboardingApproved } = require("../middleware/onboardingMiddleware");

const {
    verifyToken,
    authorizeRole,
    requirePasswordChanged
} = require("../middleware/authMiddleware");

// Both admin and employees can view company holidays
router.get(
    "/",
    verifyToken,
    authorizeRole("admin", "employee"),
    requirePasswordChanged,
    requireOnboardingApproved,
    getHolidays
);

// Only admin can add holidays
router.post(
    "/",
    verifyToken,
    authorizeRole("admin"),
    createHoliday
);

// Only admin can delete holidays
router.delete(
    "/:id",
    verifyToken,
    authorizeRole("admin"),
    deleteHoliday
);

module.exports = router;
