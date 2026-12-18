
const mongoose = require("mongoose");

const companyHolidaySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        date: {
            type: String,
            required: true,
            match: /^\d{4}-\d{2}-\d{2}$/
        },
        description: {
            type: String,
            trim: true,
            default: ""
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

companyHolidaySchema.index({ date: 1 }, { unique: true });

module.exports = mongoose.model("CompanyHoliday", companyHolidaySchema);
