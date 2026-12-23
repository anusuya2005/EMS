const User = require("../models/User");
const Employee = require("../models/Employee");
const { createAccount } = require("../utils/createAccount");
const { serializeEmployee } = require("../utils/serializeEmployee");

const createEmployeeWithAccount = async (req, res) => {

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

        // For people who already work here. New joiners use the "New joiners" page.
        const { employee, temporaryPassword } = await createAccount({ name: name.trim(), email: normalizedEmail });

        return res.status(201).json({
            message: "Employee account created successfully.",
            employee: {
                _id: employee._id,
                name: employee.name,
                email: employee.email,
                onboardingStatus: employee.onboardingStatus
            },
            temporaryPassword
        });
    } catch (error) {
        console.error("Employee creation error:", error);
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
