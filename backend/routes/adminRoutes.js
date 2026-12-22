const express = require("express");
const router = express.Router();
const { verifyToken, authorizeRole } = require("../middleware/authMiddleware");
const { listEmployees } = require("../controllers/directoryController");
const { getSummary } = require("../controllers/dashboardController");

router.use(verifyToken, authorizeRole("admin"));
router.get("/employees", listEmployees);
router.get("/dashboard", getSummary);

module.exports = router;
