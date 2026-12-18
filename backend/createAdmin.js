
require("dotenv").config();

const connectDB = require("./db");
const User = require("./models/User");
const bcrypt = require("bcryptjs");

const createAdmin = async () => {
    try {
        await connectDB();

        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        if (!email || !password || !process.env.JWT_SECRET) {
            throw new Error("Missing ADMIN_EMAIL, ADMIN_PASSWORD or JWT_SECRET in .env");
        }

        const existingAdmin = await User.findOne({
            email: email.toLowerCase()
        });

        if (existingAdmin) {
            console.log("Admin account already exists.");
            return;
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const admin = new User({
            email,
            password: hashedPassword,
            role: "admin",
            employeeId: null
        });

        await admin.save();

        console.log("Super Admin account created successfully!");

    } catch (error) {
        console.error("Admin creation failed:", error.message);
    } finally {
        await require("mongoose").disconnect();
    }
};

createAdmin();
