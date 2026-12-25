const mongoose = require("mongoose");
const { LABELS } = require("../utils/documentRules");

// One uploaded file. Used by both employees and new joiners.
module.exports = new mongoose.Schema({
    type: { type: String, enum: Object.keys(LABELS), required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
    verificationStatus: { type: String, enum: ["Pending", "Verified", "CorrectionRequired"], default: "Pending" },
    reviewRemark: { type: String, default: "" },
    autoChecked: { type: Boolean, default: false } // passed the automatic mail check
});
