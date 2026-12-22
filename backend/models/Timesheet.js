const mongoose = require("mongoose");

// One row = one task an employee worked on, on one day.
const timesheetSchema = new mongoose.Schema({
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // YYYY-MM-DD, same style as attendance
    project: { type: String, trim: true, default: "", maxlength: 100 },
    task: { type: String, required: true, trim: true, maxlength: 200 },
    // HH:MM (24-hour). Empty only for old entries made before times were added.
    startTime: { type: String, default: "", match: /^(|([01]\d|2[0-3]):[0-5]\d)$/ },
    endTime: { type: String, default: "", match: /^(|([01]\d|2[0-3]):[0-5]\d)$/ },
    // Worked out by the server from start/end time for new entries
    hours: { type: Number, required: true, min: 0.25, max: 24 },
    notes: { type: String, trim: true, default: "", maxlength: 500 }
}, { timestamps: true });

// Indexes for large companies
timesheetSchema.index({ date: -1 });

module.exports = mongoose.model("Timesheet", timesheetSchema);
