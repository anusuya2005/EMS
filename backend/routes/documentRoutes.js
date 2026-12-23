const express = require("express");
const router = express.Router();
const Employee = require("../models/Employee");
const { sendStoredDocument } = require("../utils/documentFiles");
const { verifyToken, authorizeRole, requirePasswordChanged } = require("../middleware/authMiddleware");

// Opens one private document of an employee
const sendEmployeeDocument = (getEmployeeId) => async (req, res) => {
    try {
        const employee = await Employee.findById(getEmployeeId(req));
        const document = employee?.documents.id(req.params.documentId);
        if (!document) return res.status(404).json({ message: "Document not found." });
        sendStoredDocument(res, document, req.query.download === "1");
    } catch {
        res.status(500).json({ message: "Unable to open document." });
    }
};

// An employee can open only their own documents
router.get("/my-documents/:documentId", verifyToken, authorizeRole("employee"), requirePasswordChanged,
    sendEmployeeDocument((req) => req.user.employeeId));

// The admin can open any employee's documents
router.get("/admin/employees/:employeeId/documents/:documentId", verifyToken, authorizeRole("admin"),
    sendEmployeeDocument((req) => req.params.employeeId));

module.exports = router;
