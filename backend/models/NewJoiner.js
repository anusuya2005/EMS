const mongoose = require("mongoose");
const documentSchema = require("./documentSchema");

// A person who got an offer letter but does not have an account yet.
const newJoinerSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    personalEmail: { type: String, required: true, lowercase: true, trim: true },
    experienceType: { type: String, enum: ["Fresher", "Experienced"], required: true },
    askedDocuments: { type: [String], required: true },
    dueDate: { type: String, required: true }, // "YYYY-MM-DD"
    documents: { type: [documentSchema], default: [] },
    // What HR types in. It is checked before the account is created.
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    lastEmailedAt: { type: Date, default: null },
    // Automatic mail check
    mailSeen: { type: [String], default: [] }, // mails already handled
    mailNotes: { type: [{ at: Date, text: String }], default: [] },
    autoMails: { type: Number, default: 0 },
    unsorted: { // files waiting for HR to say what they are
        type: [{ originalName: String, storedName: String, mimeType: String, size: Number, note: String }],
        default: []
    },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", default: null }
}, { timestamps: true, minimize: false });

module.exports = mongoose.model("NewJoiner", newJoinerSchema);
