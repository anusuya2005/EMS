const express = require("express");
const router = express.Router();
const c = require("../controllers/timesheetController");
const { verifyToken, authorizeRole, requirePasswordChanged } = require("../middleware/authMiddleware");
const { requireOnboardingApproved } = require("../middleware/onboardingMiddleware");

// Employee (must be approved, like attendance and leave)
const employee = [verifyToken, authorizeRole("employee"), requirePasswordChanged, requireOnboardingApproved];
router.post("/", ...employee, c.createEntry);
router.get("/my", ...employee, c.getMyEntries);
router.put("/:id", ...employee, c.updateEntry);
router.delete("/:id", ...employee, c.deleteEntry);

// Admin
const admin = [verifyToken, authorizeRole("admin")];
router.get("/admin", ...admin, c.getAllEntries);
router.get("/admin/export", ...admin, c.exportExcel);

module.exports = router;
