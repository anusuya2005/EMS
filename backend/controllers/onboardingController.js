const fs = require("fs");
const path = require("path");
const Employee = require("../models/Employee");
const User = require("../models/User");
const { uploadDirectory, fileMatchesType, removeUploadedFiles } = require("../middleware/documentUpload");
const { serializeEmployee } = require("../utils/serializeEmployee");
const { LABELS, getAllowedDocuments, getMissingDocuments } = require("../utils/documentRules");

const deleteStoredFile = (storedName) => {
    try { fs.unlinkSync(path.join(uploadDirectory, path.basename(storedName))); } catch { /* already gone */ }
};

const getEmployeeForUser = async (user) => {
    return Employee.findById(user.employeeId);
};

const getMyOnboarding = async (req, res) => {
    try {
        const employee = await getEmployeeForUser(req.user);
        if (!employee) return res.status(404).json({ message: "Employee profile not found." });
        return res.json(serializeEmployee(employee));
    } catch (error) {
        return res.status(500).json({ message: "Unable to load onboarding details." });
    }
};

const saveMyOnboarding = async (req, res) => {
    try {
        const employee = await getEmployeeForUser(req.user);
        if (!employee) return res.status(404).json({ message: "Employee profile not found." });

        // If this request fails for ANY reason, delete the files multer just saved,
        // so rejected uploads don't pile up on the server.
        res.on("finish", () => {
            if (res.statusCode >= 400) removeUploadedFiles(req.files);
        });

        if (employee.onboardingStatus === "Approved") {
            return res.status(409).json({ message: "Your onboarding is already approved." });
        }

        if (employee.onboardingStatus === "Submitted") {
            return res.status(409).json({ message: "Your onboarding is under Admin review. You cannot edit it now." });
        }

        const {
            name, age, phone, dateOfBirth, gender,
            street, city, state, postalCode, country,
            emergencyName, emergencyRelationship, emergencyPhone,
            experienceType, experiences, submit
        } = req.body;

        // "Save as draft" accepts a half-filled form. "Submit" needs everything.
        const isSubmit = submit === "true";
        const text = (value) => String(value || "").trim();
        const phonePattern = /^[0-9+\-\s()]{7,20}$/;
        const reject = (message) => res.status(400).json({ message });

        if (isSubmit) {
            if (text(name).length < 3) return reject("Please enter your full name (at least 3 characters).");
            if (!text(phone)) return reject("Please enter a valid phone number.");
            if (!dateOfBirth) return reject("Please enter a valid date of birth.");
            if (!age) return reject("Please enter a valid age (18–100).");
            if (!text(street) || !text(city) || !text(state) || !text(postalCode)) return reject("Please complete your address.");
            if (!text(emergencyName) || !text(emergencyRelationship) || !text(emergencyPhone)) return reject("Please complete your emergency contact details.");
            if (!["Fresher", "Experienced"].includes(experienceType)) return reject("Please select Fresher or Experienced.");
        }

        // Whatever has been typed must still make sense, draft or not
        if (text(phone) && !phonePattern.test(text(phone))) return reject("Please enter a valid phone number.");
        if (dateOfBirth && Number.isNaN(new Date(dateOfBirth).getTime())) return reject("Please enter a valid date of birth.");
        if (age && !(Number(age) >= 18 && Number(age) <= 100)) return reject("Please enter a valid age (18–100).");

        let parsedExperiences = [];
        try {
            parsedExperiences = experiences ? JSON.parse(experiences) : [];
        } catch {
            return reject("Experience details are invalid.");
        }
        if (!Array.isArray(parsedExperiences)) return reject("Experience details are invalid.");

        if (experienceType !== "Experienced") {
            parsedExperiences = [];
        } else if (isSubmit) {
            if (parsedExperiences.length === 0) return reject("Add at least one previous employment record.");
            const incomplete = parsedExperiences.some((item) =>
                !item.companyName?.trim() || !item.designation?.trim() || !item.startDate
            );
            if (incomplete) return reject("Complete the company, designation and start date for each experience.");
        }

        if (text(name).length >= 3) employee.name = text(name);
        employee.age = age ? Number(age) : undefined;
        employee.phone = text(phone);
        employee.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
        employee.gender = gender || "";
        employee.address = {
            street: text(street),
            city: text(city),
            state: text(state),
            postalCode: text(postalCode),
            country: text(country) || "India"
        };
        employee.emergencyContact = {
            name: text(emergencyName),
            relationship: text(emergencyRelationship),
            phone: text(emergencyPhone)
        };
        employee.experienceType = experienceType || "NotSelected";
        employee.experiences = parsedExperiences;

        const allowedNow = getAllowedDocuments(experienceType);
        const uploadedFiles = req.files || {};
        const filesToDelete = [];

        // Check the real content of every uploaded file
        for (const file of Object.values(uploadedFiles).flat()) {
            if (!fileMatchesType(file.path, file.mimetype)) {
                return res.status(400).json({ message: `"${path.basename(file.originalname)}" is not a valid ${file.mimetype} file.` });
            }
        }

        // A Fresher must not upload experience / relieving documents
        for (const type of Object.keys(uploadedFiles)) {
            if (!allowedNow.includes(type)) {
                return res.status(400).json({ message: `${LABELS[type]} is not needed for a ${experienceType}.` });
            }
        }

        // If someone switched to Fresher, drop experience documents they uploaded earlier
        employee.documents = employee.documents.filter((doc) => {
            if (allowedNow.includes(doc.type)) return true;
            filesToDelete.push(doc.storedName);
            return false;
        });

        for (const type of allowedNow) {
            const file = uploadedFiles[type]?.[0];
            if (!file) continue;

            // A new upload replaces the old document of the same type.
            // (Old files are deleted only AFTER the save succeeds.)
            employee.documents.filter((doc) => doc.type === type).forEach((doc) => filesToDelete.push(doc.storedName));
            employee.documents = employee.documents.filter((doc) => doc.type !== type);
            employee.documents.push({
                type,
                originalName: path.basename(file.originalname),
                storedName: file.filename,
                mimeType: file.mimetype,
                size: file.size,
                verificationStatus: "Pending"
            });
        }

        if (submit === "true") {
            const missing = getMissingDocuments(experienceType, employee.documents);
            if (missing.length > 0) {
                return res.status(400).json({ message: `Please upload the required documents: ${missing.map((type) => LABELS[type]).join(", ")}.` });
            }
            employee.onboardingStatus = "Submitted";
            employee.onboardingSubmittedAt = new Date();
            employee.onboardingRemarks = "";
        } else {
            employee.onboardingStatus = "InProgress";
        }

        await employee.save();
        filesToDelete.forEach(deleteStoredFile);
        return res.json({
            message: submit === "true" ? "Onboarding submitted successfully. Please wait for Admin review." : "Onboarding progress saved.",
            employee: serializeEmployee(employee)
        });
    } catch (error) {
        console.error("Save onboarding error:", error);
        return res.status(500).json({ message: error.message || "Unable to save onboarding." });
    }
};

const getAdminOnboardingList = async (req, res) => {
    try {
        const employees = await Employee.find({
            onboardingStatus: { $in: ["Submitted", "CorrectionRequired", "Approved"] }
        }).sort({ onboardingSubmittedAt: -1, name: 1 });
        return res.json({ employees: employees.map(serializeEmployee) });
    } catch (error) {
        return res.status(500).json({ message: "Unable to load onboarding applications." });
    }
};

const reviewOnboarding = async (req, res) => {
    try {
        const { status, remarks, department, designation, joiningDate, employmentType, manager, workLocation, salary } = req.body;
        if (!["Approved", "CorrectionRequired"].includes(status)) {
            return res.status(400).json({ message: "Choose Approved or CorrectionRequired." });
        }

        const employee = await Employee.findById(req.params.employeeId);
        if (!employee) return res.status(404).json({ message: "Employee not found." });
        if (employee.onboardingStatus !== "Submitted") {
            return res.status(409).json({ message: "This onboarding application is not ready for review." });
        }

        if (status === "CorrectionRequired" && (!remarks || remarks.trim().length < 5)) {
            return res.status(400).json({ message: "Enter a correction message of at least 5 characters." });
        }

        if (status === "Approved") {
            if (!department?.trim() || !designation?.trim() || !joiningDate || !employmentType) {
                return res.status(400).json({ message: "Department, designation, joining date and employment type are required before approval." });
            }
            const missing = getMissingDocuments(employee.experienceType, employee.documents);
            if (missing.length > 0) {
                return res.status(400).json({ message: `Required documents are missing: ${missing.map((type) => LABELS[type]).join(", ")}.` });
            }
            if (salary !== "" && salary !== undefined && salary !== null && !(Number(salary) >= 0)) {
                return res.status(400).json({ message: "Salary must be a valid positive number." });
            }

            employee.department = department.trim();
            employee.designation = designation.trim();
            employee.salary = salary === "" || salary === undefined ? null : Number(salary);
            employee.employmentDetails = {
                joiningDate: new Date(joiningDate),
                employmentType,
                manager: manager || "",
                workLocation: workLocation || ""
            };
            employee.documents.forEach((doc) => {
                doc.verificationStatus = "Verified";
                doc.reviewRemark = "";
            });
            employee.onboardingApprovedAt = new Date();
            employee.onboardingApprovedBy = req.user._id;
            employee.onboardingRemarks = "";
        } else {
            employee.onboardingRemarks = remarks.trim();
            employee.documents.forEach((doc) => {
                if (doc.verificationStatus === "Pending") {
                    doc.verificationStatus = "CorrectionRequired";
                    doc.reviewRemark = remarks.trim();
                }
            });
            employee.onboardingApprovedAt = null;
            employee.onboardingApprovedBy = null;
        }

        employee.onboardingStatus = status;
        employee.onboardingReviewedAt = new Date();
        await employee.save();

        return res.json({
            message: status === "Approved" ? "Employee onboarding approved. Employee access is now enabled." : "Correction request sent to the employee.",
            employee: serializeEmployee(employee)
        });
    } catch (error) {
        console.error("Onboarding review error:", error);
        return res.status(500).json({ message: error.message || "Unable to review onboarding." });
    }
};

const getDocument = async (req, res) => {
    try {
        const employee = req.user.role === "admin"
            ? await Employee.findById(req.params.employeeId)
            : await Employee.findOne({ _id: req.user.employeeId });

        if (!employee) return res.status(404).json({ message: "Employee not found." });

        const document = employee.documents.id(req.params.documentId);
        if (!document) return res.status(404).json({ message: "Document not found." });

        const filePath = path.join(uploadDirectory, path.basename(document.storedName));
        if (!fs.existsSync(filePath)) return res.status(404).json({ message: "Stored document file was not found." });

        const disposition = req.query.download === "1" ? "attachment" : "inline";
        res.setHeader("Content-Type", document.mimeType);
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("Content-Disposition", `${disposition}; filename*=UTF-8''${encodeURIComponent(document.originalName)}`);
        return res.sendFile(filePath);
    } catch (error) {
        return res.status(500).json({ message: "Unable to open document." });
    }
};

module.exports = {
    getMyOnboarding,
    saveMyOnboarding,
    getAdminOnboardingList,
    reviewOnboarding,
    getDocument
};
