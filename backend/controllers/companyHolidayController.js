
const CompanyHoliday = require("../models/CompanyHoliday");

const isValidDate = (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) {
        return false;
    }

    const parsed = new Date(`${date}T00:00:00Z`);

    return !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === date;
};

// Add a company holiday
const createHoliday = async (req, res) => {
    try {
        const { name, date, description } = req.body;

        if (!name?.trim() || !isValidDate(date)) {
            return res.status(400).json({
                message: "A valid holiday name and date are required."
            });
        }

        const holiday = await CompanyHoliday.create({
            name: name.trim(),
            date,
            description: description?.trim() || "",
            createdBy: req.user._id
        });

        return res.status(201).json({
            message: "Company holiday added successfully.",
            holiday
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "A holiday already exists on this date."
            });
        }

        return res.status(500).json({
            message: error.message
        });
    }
};

// Get all company holidays
const getHolidays = async (req, res) => {
    try {
        const holidays = await CompanyHoliday.find()
            .sort({ date: 1 });

        return res.status(200).json({ holidays });

    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

// Delete a company holiday
const deleteHoliday = async (req, res) => {
    try {
        const holiday = await CompanyHoliday.findByIdAndDelete(
            req.params.id
        );

        if (!holiday) {
            return res.status(404).json({
                message: "Company holiday not found."
            });
        }

        return res.status(200).json({
            message: "Company holiday deleted successfully."
        });

    } catch (error) {
        return res.status(400).json({
            message: "Invalid holiday ID."
        });
    }
};

module.exports = {
    createHoliday,
    getHolidays,
    deleteHoliday
};
