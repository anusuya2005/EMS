const express = require("express");
const router = express.Router();

const { getMyProfile, getAllEmployees } = require("../controllers/userController");
const { verifyToken, authorizeRole, requirePasswordChanged } = require("../middleware/authMiddleware");

router.get(
    "/my-profile",
    verifyToken,
    authorizeRole("employee"),
    requirePasswordChanged,
    getMyProfile
);

router.get(
    "/",
    verifyToken,
    authorizeRole("admin"),
    getAllEmployees
);

module.exports = router;
