const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema({
    type: { type: String, enum: ["aadhaar", "pan", "resume", "educationCertificate", "experienceCertificate", "relievingLetter"], required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
    verificationStatus: { type: String, enum: ["Pending", "Verified", "CorrectionRequired"], default: "Pending" },
    reviewRemark: { type: String, default: "" }
});

const experienceSchema = new mongoose.Schema({
    companyName: { type: String, trim: true },
    designation: { type: String, trim: true },
    startDate: Date,
    endDate: Date,
    currentlyWorking: { type: Boolean, default: false },
    responsibilities: { type: String, trim: true }
});

const employeeSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    age: { type: Number, min: 18 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    department: { type: String, trim: true, default: "" },
    designation: { type: String, trim: true, default: "" },
    salary: { type: Number, min: 0, default: null },
    phone: { type: String, trim: true, default: "" },
    dateOfBirth: { type: Date, default: null },
    gender: { type: String, enum: ["", "Female", "Male", "Other", "Prefer not to say"], default: "" },
    address: {
        street: { type: String, trim: true, default: "" },
        city: { type: String, trim: true, default: "" },
        state: { type: String, trim: true, default: "" },
        postalCode: { type: String, trim: true, default: "" },
        country: { type: String, trim: true, default: "India" }
    },
    emergencyContact: {
        name: { type: String, trim: true, default: "" },
        relationship: { type: String, trim: true, default: "" },
        phone: { type: String, trim: true, default: "" }
    },
    experienceType: { type: String, enum: ["NotSelected", "Fresher", "Experienced"], default: "NotSelected" },
    experiences: { type: [experienceSchema], default: [] },
    documents: { type: [documentSchema], default: [] },
    employmentDetails: {
        joiningDate: { type: Date, default: null },
        employmentType: { type: String, enum: ["", "Full-time", "Part-time", "Intern", "Contract"], default: "" },
        manager: { type: String, trim: true, default: "" },
        workLocation: { type: String, trim: true, default: "" }
    },
    onboardingStatus: {
        type: String,
        enum: ["NotStarted", "InProgress", "Submitted", "CorrectionRequired", "Approved"],
        default: "Approved"
    },
    onboardingSubmittedAt: { type: Date, default: null },
    onboardingApprovedAt: { type: Date, default: null },
    onboardingApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    onboardingRemarks: { type: String, default: "" },
    onboardingReviewedAt: { type: Date, default: null }
}, { timestamps: true });

// Indexes for large companies
employeeSchema.index({ name: 1 });
employeeSchema.index({ department: 1 });
employeeSchema.index({ onboardingStatus: 1 });

module.exports = mongoose.model("Employee", employeeSchema);
