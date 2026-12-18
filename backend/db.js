const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        // Use MONGO_URI from the .env file if it exists, otherwise the local database
        await mongoose.connect(
            process.env.MONGO_URI || "mongodb://127.0.0.1:27017/employee_management"
        );

        console.log("MongoDB Connected Successfully!");
    } catch (error) {
        console.error("MongoDB Connection Failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;