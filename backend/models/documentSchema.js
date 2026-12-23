const mongoose = require("mongoose");

// One uploaded file. Used by both employees and new joiners.
module.exports = new mongoose.Schema({
    type: { type: String, enum: ["aadhaar", "pan", "resume", "educationCertificate", "experienceCertificate", "relievingLetter"], required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
    verificationStatus: { type: String, enum: ["Pending", "Verified", "CorrectionRequired"], default: "Pending" },
    reviewRemark: { type: String, default: "" }
});
