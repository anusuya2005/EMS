const express = require("express");
const router = express.Router();
const { verifyToken, authorizeRole } = require("../middleware/authMiddleware");
const { listEmployees } = require("../controllers/directoryController");
const { getSummary } = require("../controllers/dashboardController");

router.use(verifyToken, authorizeRole("admin"));
router.get("/employees", listEmployees);
router.get("/dashboard", getSummary);

// New joiners: documents are collected before the account exists
const joiners = require("../controllers/newJoinerController");
const { handleDocumentUpload } = require("../middleware/documentUpload");

router.get("/new-joiners", joiners.listJoiners);
router.post("/new-joiners", joiners.createJoiner);
router.get("/new-joiners/:id", joiners.getJoiner);
router.delete("/new-joiners/:id", joiners.cancelJoiner);
router.put("/new-joiners/:id/details", joiners.saveDetails);
router.post("/new-joiners/:id/documents", handleDocumentUpload, joiners.uploadDocuments);
router.get("/new-joiners/:id/documents/:documentId", joiners.viewDocument);
router.patch("/new-joiners/:id/documents/:documentId", joiners.reviewDocument);
router.post("/new-joiners/:id/remind", joiners.remind);
router.post("/new-joiners/:id/account", joiners.createJoinerAccount);

// automatic mail check
router.get("/mail-check", joiners.getMailCheck);
router.post("/mail-check", joiners.startMailCheck);
router.post("/new-joiners/:id/check-mail", joiners.startMailCheck);
router.post("/new-joiners/:id/approve-checked", joiners.approveChecked);
router.get("/new-joiners/:id/unsorted/:fileId", joiners.viewUnsorted);
router.patch("/new-joiners/:id/unsorted/:fileId", joiners.sortFile);

module.exports = router;
