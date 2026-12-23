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
    relievingLetter: "Relieving letter"
};

// Documents the new joiner is ALLOWED to send (HR picks from these)
const getAllowedDocuments = (experienceType) =>
    experienceType === "Experienced"
        ? [...BASE_REQUIRED, "experienceCertificate", "relievingLetter"]
        : [...BASE_REQUIRED];

module.exports = { LABELS, getAllowedDocuments };
