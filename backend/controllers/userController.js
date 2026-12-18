
const User = require("../models/User");
const Employee = require("../models/Employee");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

// Create Employee and Login Account Together
const createEmployeeWithAccount = async (req, res) => {
    let savedEmployee = null;

    try {
        const {
            name,
            email,
            age,
            department,
            salary
        } = req.body;

        // Validate required fields
        if (
            !name ||
            !email ||
            age === undefined ||
            !department ||
            salary === undefined
        ) {
            return res.status(400).json({
                message: "All employee fields are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check whether email already exists
        const existingEmployee = await Employee.findOne({
            email: normalizedEmail
        });

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingEmployee || existingUser) {
            return res.status(400).json({
                message: "An employee account with this email already exists."
            });
        }

        // Generate a unique temporary password
        const temporaryPassword = crypto
            .randomBytes(9)
            .toString("base64url");

        // Hash temporary password
        const hashedPassword = await bcrypt.hash(
            temporaryPassword,
            10
        );

        // Create employee record
        const employee = new Employee({
            name: name.trim(),
            email: normalizedEmail,
            age: Number(age),
            department,
            salary: Number(salary)
        });

        savedEmployee = await employee.save();

        // Create employee login account
        const newUser = new User({
            email: normalizedEmail,
            password: hashedPassword,
            role: "employee",
            employeeId: savedEmployee._id,
            mustChangePassword: true
        });

        await newUser.save();

        return res.status(201).json({
            message: "Employee and login account created successfully.",
            employee: savedEmployee,
            temporaryPassword
        });

    } catch (error) {
        console.error("Employee creation error:", error);

        // Roll back employee record if account creation fails
        if (savedEmployee) {
            await Employee.findByIdAndDelete(savedEmployee._id);
        }

        return res.status(500).json({
            message: "Failed to create employee and login account."
        });
    }
};

// Get Logged-in Employee's Own Profile
const getMyProfile = async (req, res) => {
    try {
        const employee = await Employee.findById(
            req.user.employeeId
        );

        if (!employee) {
            return res.status(404).json({
                message: "Employee profile not found"
            });
        }

        res.status(200).json(employee);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};

// Get All Employees (Admin)
const getAllEmployees = async (req, res) => {
    try {
        const employees = await Employee.find().sort({ name: 1 });

        return res.status(200).json({
            employees
        });

    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

module.exports = {
    createEmployeeWithAccount,
    getMyProfile,
    getAllEmployees
};