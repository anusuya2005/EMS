
require("dotenv").config();

const onboardingRoutes = require("./routes/onboardingRoutes");
const companyHolidayRoutes = require("./routes/companyHolidayRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const {
    createEmployeeWithAccount
} = require("./controllers/userController");
const userRoutes = require("./routes/userRoutes");
const express = require("express");
const cors = require("cors");
const connectDB = require("./db");
const Employee = require("./models/Employee");
const User = require("./models/User");
const Timesheet = require("./models/Timesheet");
const Attendance = require("./models/Attendance");
const Leave = require("./models/Leave");
const NewJoiner = require("./models/NewJoiner");
const fs = require("fs");
const path = require("path");
const authRoutes = require("./routes/authRoutes");
const { serializeEmployee } = require("./utils/serializeEmployee");
const {
    verifyToken,
    authorizeRole
} = require("./middleware/authMiddleware");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/auth", authRoutes);
app.use("/admin", require("./routes/adminRoutes")); // pages of data for large companies
app.use("/users", userRoutes);
app.use("/attendance", attendanceRoutes);
app.use("/leave", leaveRoutes);
app.use("/company-holidays", companyHolidayRoutes);
app.use("/users", onboardingRoutes);
app.use("/timesheets", require("./routes/timesheetRoutes"));

// Test route
app.get("/", (req, res) => {
    res.send("Employee Management System Backend is running!");
});

// Add Employee - Admin Only
// Add Employee and Create Login Account - Admin Only
app.post(
    "/employees",
    verifyToken,
    authorizeRole("admin"),
    createEmployeeWithAccount
);

// Get All Employees - Admin Only
app.get(
    "/employees",
    verifyToken,
    authorizeRole("admin"),
    async (req, res) => {
        try {
            const employees = await Employee.find();

            res.status(200).json(employees.map(serializeEmployee));

        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
);

// Get Single Employee by ID - Admin Only
app.get(
    "/employees/:id",
    verifyToken,
    authorizeRole("admin"),
    async (req, res) => {
        try {
            const employee = await Employee.findById(req.params.id);

            if (!employee) {
                return res.status(404).json({
                    message: "Employee not found"
                });
            }

            res.status(200).json(serializeEmployee(employee));

        } catch (error) {
            res.status(400).json({
                message: "Invalid employee ID"
            });
        }
    }
);

// Update Employee - Admin Only
app.put(
    "/employees/:id",
    verifyToken,
    authorizeRole("admin"),
    async (req, res) => {
        try {
            // Only allow these fields to be edited here. This stops a request
            // from changing things like onboardingStatus or documents.
            const allowedFields = ["name", "age", "email", "department", "designation", "salary"];
            const updates = {};
            allowedFields.forEach((field) => {
                if (req.body[field] !== undefined) updates[field] = req.body[field];
            });

            // The email is also the login name, so both records must change together
            let email;
            if (updates.email !== undefined) {
                email = String(updates.email).trim().toLowerCase();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    return res.status(400).json({ message: "Please enter a valid email address." });
                }
                const taken = await User.exists({ email, employeeId: { $ne: req.params.id } })
                    || await Employee.exists({ email, _id: { $ne: req.params.id } });
                if (taken) {
                    return res.status(409).json({ message: "Another account already uses this email." });
                }
                updates.email = email;
            }

            const employee = await Employee.findByIdAndUpdate(
                req.params.id,
                updates,
                { new: true, runValidators: true }
            );

            if (!employee) {
                return res.status(404).json({
                    message: "Employee not found"
                });
            }

            if (email) await User.updateOne({ employeeId: employee._id }, { email });

            res.status(200).json(serializeEmployee(employee));

        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
);

// Delete Employee - Admin Only
app.delete(
    "/employees/:id",
    verifyToken,
    authorizeRole("admin"),
    async (req, res) => {
        try {
            const employee = await Employee.findByIdAndDelete(
                req.params.id
            );

            if (!employee) {
                return res.status(404).json({
                    message: "Employee not found"
                });
            }

            // Clean up everything that belonged to this employee:
            // login account, timesheets, attendance, leave and uploaded files.
            const id = employee._id;
            await Promise.all([
                User.deleteMany({ employeeId: id }),
                Timesheet.deleteMany({ employeeId: id }),
                Attendance.deleteMany({ employeeId: id }),
                Leave.deleteMany({ employeeId: id }),
                NewJoiner.deleteMany({ employeeId: id })
            ]);

            const uploadDir = path.join(__dirname, "private-uploads");
            for (const doc of employee.documents || []) {
                // basename() stops a bad stored name from leaving the folder
                await fs.promises
                    .unlink(path.join(uploadDir, path.basename(doc.storedName)))
                    .catch(() => {});
            }

            res.status(200).json({
                message: "Employee deleted successfully"
            });

        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
);

// Start server after connecting to MongoDB
const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
};

startServer();
