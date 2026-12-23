const Employee = require("../models/Employee");
const { serializeEmployee } = require("../utils/serializeEmployee");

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

module.exports = { getMyProfile, getAllEmployees };
