const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const Employee = require("../models/Employee");
const User = require("../models/User");

// Makes the employee record and the login together.
// Used by "New joiners".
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

// Suggests firstname.lastname@yourcompany, adding a number if someone already has it.
// The company part comes from COMPANY_EMAIL_DOMAIN in backend/.env
const suggestCompanyEmail = async (name) => {
    const domain = process.env.COMPANY_EMAIL_DOMAIN || "company.com";
    const words = name.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
    const base = words.length > 1 ? `${words[0]}.${words[words.length - 1]}` : words[0] || "employee";

    let email = `${base}@${domain}`;
    for (let number = 2; await User.exists({ email }) || await Employee.exists({ email }); number++) {
        email = `${base}${number}@${domain}`;
    }
    return email;
};

module.exports = { createAccount, suggestCompanyEmail };
