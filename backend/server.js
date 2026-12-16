
const express = require("express");
const cors = require("cors");
const connectDB = require("./db");
const Employee = require("./models/Employee");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Test route
app.get("/", (req, res) => {
    res.send("Employee Management System Backend is running!");
});

// Add Employee
app.post("/employees", async (req, res) => {
    try {
        const employee = new Employee(req.body);

        const savedEmployee = await employee.save();

        res.status(201).json(savedEmployee);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get All Employees
app.get("/employees", async (req, res) => {
    try {
        const employees = await Employee.find();

        res.status(200).json(employees);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get Single Employee by ID
app.get("/employees/:id", async (req, res) => {
    try {
        const employee = await Employee.findById(req.params.id);

        if (!employee) {
            return res.status(404).json({
                message: "Employee not found"
            });
        }

        res.status(200).json(employee);

    } catch (error) {
        res.status(400).json({
            message: "Invalid employee ID"
        });
    }
});

// Update Employee
app.put("/employees/:id", async (req, res) => {
    try {
        const employee = await Employee.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!employee) {
            return res.status(404).json({
                message: "Employee not found"
            });
        }

        res.status(200).json(employee);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Delete Employee
app.delete("/employees/:id", async (req, res) => {
    try {
        const employee = await Employee.findByIdAndDelete(
            req.params.id
        );

        if (!employee) {
            return res.status(404).json({
                message: "Employee not found"
            });
        }

        res.status(200).json({
            message: "Employee deleted successfully"
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Start server after connecting to MongoDB
const startServer = async () => {
    await connectDB();

    app.listen(5000, () => {
        console.log("Server running on port 5000");
    });
};

startServer();
