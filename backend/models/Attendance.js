
const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
    {
        checkIn: {
            type: Date,
            required: true
        },
        checkOut: {
            type: Date,
            default: null
        }
    },
    {
        _id: false
    }
);

const attendanceSchema = new mongoose.Schema(
    {
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
            required: true
        },

        date: {
            type: String,
            required: true
        },

        // First check-in of the day
        checkIn: {
            type: Date,
            default: null
        },

        // Latest check-out of the day.
        // Null while the employee is currently working.
        checkOut: {
            type: Date,
            default: null
        },

        // All working sessions for the day
        sessions: {
            type: [sessionSchema],
            default: []
        },

        // Accumulated working time in minutes
        totalWorkingMinutes: {
            type: Number,
            default: 0
        },

        status: {
            type: String,
            enum: ["Present", "Leave", "Holiday"],
            default: "Present"
        }
    },
    {
        timestamps: true
    }
);

// One attendance record per employee per date
attendanceSchema.index(
    { employeeId: 1, date: 1 },
    { unique: true }
);

// Indexes for large companies
attendanceSchema.index({ date: 1 });

const Attendance = mongoose.model(
    "Attendance",
    attendanceSchema
);

module.exports = Attendance;
