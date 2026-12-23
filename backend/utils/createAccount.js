const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const Employee = require("../models/Employee");
const User = require("../models/User");

// Makes the employee record and the login together.
// Used by "Add employee" and by "New joiners".
const createAccount = async (details) => {
    const temporaryPassword = crypto.randomBytes(9).toString("base64url");
    const password = await bcrypt.hash(temporaryPassword, 10);
    const employee = await Employee.create(details);

    try {
        await User.create({
            email: employee.email,
            password,
            role: "employee",
            employeeId: employee._id,
            mustChangePassword: true
        });
    } catch (error) {
        await Employee.findByIdAndDelete(employee._id); // never leave half an account
        throw error;
    }

    return { employee, temporaryPassword };
};

module.exports = { createAccount };
