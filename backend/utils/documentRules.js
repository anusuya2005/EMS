// ONE place that decides which documents are needed.
// The controller (backend) uses this to enforce the rules,
// so nobody can skip them by calling the API directly.

const BASE_REQUIRED = ["aadhaar", "pan", "resume", "educationCertificate"];

const LABELS = {
    aadhaar: "Aadhaar",
    pan: "PAN",
    resume: "Resume",
    educationCertificate: "Education certificate",
    experienceCertificate: "Experience certificate",
    relievingLetter: "Relieving letter",
    tenthMarksheet: "10th mark sheet",
    twelfthMarksheet: "12th mark sheet",
    passportPhoto: "Passport-size photo",
    passport: "Passport",
    addressProof: "Address proof",
    cancelledCheque: "Cancelled cheque",
    offerLetter: "Signed offer letter",
    medicalCertificate: "Medical certificate",
    policeVerification: "Police verification",
    salarySlips: "Salary slips (3 months, in one PDF)",
    form16: "Form 16"
};

// Only someone who has worked before can have these
const FROM_LAST_JOB = ["experienceCertificate", "relievingLetter", "salarySlips", "form16"];

// Documents the new joiner is ALLOWED to send (HR picks from these)
const getAllowedDocuments = (experienceType) =>
    Object.keys(LABELS).filter((type) => experienceType === "Experienced" || !FROM_LAST_JOB.includes(type));

module.exports = { LABELS, getAllowedDocuments };
