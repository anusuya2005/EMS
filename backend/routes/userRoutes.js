const express = require("express");
const router = express.Router();

const { getMyProfile, getAllEmployees } = require("../controllers/userController");
const { verifyToken, authorizeRole, requirePasswordChanged } = require("../middleware/authMiddleware");
const { requireOnboardingApproved } = require("../middleware/onboardingMiddleware");

router.get(
    "/my-profile",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    requireOnboardingApproved,
    getMyProfile
);

router.get(
    "/",
    verifyToken,
    authorizeRole("admin"),
    getAllEmployees
);

module.exports = router;
