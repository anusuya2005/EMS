
const express = require("express");
const router = express.Router();

const {
    createLeaveRequest,
    getMyLeaveRequests,
    getAllLeaveRequests,
    updateLeaveStatus
} = require("../controllers/leaveController");

const { requireOnboardingApproved } = require("../middleware/onboardingMiddleware");

const {
    verifyToken,
    authorizeRole,
    requirePasswordChanged
} = require("../middleware/authMiddleware");

// Employee: Submit leave request
router.post(
    "/",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    requireOnboardingApproved,
    createLeaveRequest
);

// Employee: View own requests
router.get(
    "/my-requests",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    requireOnboardingApproved,
    getMyLeaveRequests
);

// Admin: View all requests
router.get(
    "/admin",
    verifyToken,
    authorizeRole("admin"),
    getAllLeaveRequests
);

// Admin: Approve or reject
router.patch(
    "/:id/status",
    verifyToken,
    authorizeRole("admin"),
    updateLeaveStatus
);

module.exports = router;
