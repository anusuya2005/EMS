const express = require("express");
const router = express.Router();

const {
    getMyOnboarding,
    saveMyOnboarding,
    getAdminOnboardingList,
    reviewOnboarding,
    getDocument
} = require("../controllers/onboardingController");

const { handleDocumentUpload } = require("../middleware/documentUpload");
const { verifyToken, authorizeRole, requirePasswordChanged } = require("../middleware/authMiddleware");

router.get(
    "/my-onboarding",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    getMyOnboarding
);

router.put(
    "/my-onboarding",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    handleDocumentUpload,
    saveMyOnboarding
);

router.get(
    "/my-onboarding/documents/:documentId",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    (req, res, next) => {
        req.params.employeeId = req.user.employeeId;
        next();
    },
    getDocument
);

router.get(
    "/admin/onboarding",
    verifyToken,
    authorizeRole("admin"),
    getAdminOnboardingList
);

router.patch(
    "/admin/onboarding/:employeeId/review",
    verifyToken,
    authorizeRole("admin"),
    reviewOnboarding
);

router.get(
    "/admin/onboarding/:employeeId/documents/:documentId",
    verifyToken,
    authorizeRole("admin"),
    getDocument
);

module.exports = router;
