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

// Documents the employee MUST upload
const getRequiredDocuments = (experienceType) =>
    experienceType === "Experienced"
        ? [...BASE_REQUIRED, "experienceCertificate"]
        : [...BASE_REQUIRED];

// Documents the employee is ALLOWED to upload (required + optional)
const getAllowedDocuments = (experienceType) =>
    experienceType === "Experienced"
        ? [...BASE_REQUIRED, "experienceCertificate", "relievingLetter"]
        : [...BASE_REQUIRED];

// Which required documents are still missing?
const getMissingDocuments = (experienceType, documents = []) => {
    const uploaded = new Set(documents.map((doc) => doc.type));
    return getRequiredDocuments(experienceType).filter((type) => !uploaded.has(type));
};

module.exports = { LABELS, getRequiredDocuments, getAllowedDocuments, getMissingDocuments };
