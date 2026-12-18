const User = require("../models/User");
const Employee = require("../models/Employee");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { serializeEmployee } = require("../utils/serializeEmployee");

const createEmployeeWithAccount = async (req, res) => {
    let savedEmployee = null;

    try {
        const { name, email } = req.body;
        if (!name || name.trim().length < 3 || !email) {
            return res.status(400).json({ message: "Enter a valid employee name and email address." });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing || await Employee.findOne({ email: normalizedEmail })) {
            return res.status(409).json({ message: "An employee account with this email already exists." });
        }

        const temporaryPassword = crypto.randomBytes(9).toString("base64url");
        const hashedPassword = await bcrypt.hash(temporaryPassword, 10);

        savedEmployee = await Employee.create({
            name: name.trim(),
            email: normalizedEmail,
            onboardingStatus: "NotStarted"
        });

        await User.create({
            email: normalizedEmail,
            password: hashedPassword,
            role: "employee",
            employeeId: savedEmployee._id,
            mustChangePassword: true
        });

        return res.status(201).json({
            message: "Employee account created successfully.",
            employee: {
                _id: savedEmployee._id,
                name: savedEmployee.name,
                email: savedEmployee.email,
                onboardingStatus: savedEmployee.onboardingStatus
            },
            temporaryPassword
        });
    } catch (error) {
        console.error("Employee creation error:", error);
        if (savedEmployee) await Employee.findByIdAndDelete(savedEmployee._id);
        return res.status(500).json({ message: "Failed to create employee account." });
    }
};

const getMyProfile = async (req, res) => {
    try {
        const employee = await Employee.findById(req.user.employeeId);
        if (!employee) return res.status(404).json({ message: "Employee profile not found." });
        return res.status(200).json(serializeEmployee(employee));
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const getAllEmployees = async (req, res) => {
    try {
        const employees = await Employee.find().sort({ name: 1 });
        return res.status(200).json({ employees: employees.map(serializeEmployee) });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = { createEmployeeWithAccount, getMyProfile, getAllEmployees };
