const mongoose = require("mongoose");
const path = require("path");
const NewJoiner = require("../models/NewJoiner");
const Employee = require("../models/Employee");
const User = require("../models/User");
const { fileMatchesType, removeUploadedFiles } = require("../middleware/documentUpload");
const { LABELS, getAllowedDocuments } = require("../utils/documentRules");
const { deleteStoredFile, sendStoredDocument } = require("../utils/documentFiles");
const { sendMail } = require("../utils/mailer");
const { requestEmail, reminderEmail, accountEmail } = require("../utils/emails");
const { createAccount, suggestCompanyEmail } = require("../utils/createAccount");
const { checkMail, mailState } = require("../utils/mailCheck");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;
const GENDERS = ["Female", "Male", "Other", "Prefer not to say"];
const JOB_TYPES = ["Full-time", "Part-time", "Intern", "Contract"];

const text = (value) => String(value ?? "").trim();
const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, this computer's time
const isDate = (value) => !Number.isNaN(new Date(value).getTime());

const getAge = (dateOfBirth) => {
    const born = new Date(dateOfBirth);
    const now = new Date();
    const hadBirthday = now.getMonth() > born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() >= born.getDate());
    return now.getFullYear() - born.getFullYear() - (hadBirthday ? 0 : 1);
};

// ---------- Status: worked out from the documents, nobody chooses it ----------
const getStatus = (joiner) => {
    if (joiner.employeeId) return "Account created";
    const has = (type, status) => joiner.documents.some((doc) => doc.type === type && (!status || doc.verificationStatus === status));

    if (joiner.documents.some((doc) => doc.verificationStatus === "CorrectionRequired")) return "Correction needed";
    if (joiner.askedDocuments.every((type) => has(type, "Verified"))) return "Ready";
    if (joiner.askedDocuments.every((type) => has(type))) return "Received";
    return "Waiting";
};

const getPending = (joiner) => ({
    missing: joiner.askedDocuments.filter((type) => !joiner.documents.some((doc) => doc.type === type)),
    rejected: joiner.documents.filter((doc) => doc.verificationStatus === "CorrectionRequired")
});

const summary = (joiner) => {
    const status = getStatus(joiner);
    return {
        _id: joiner._id,
        name: joiner.name,
        personalEmail: joiner.personalEmail,
        experienceType: joiner.experienceType,
        dueDate: joiner.dueDate,
        status,
        late: (status === "Waiting" || status === "Correction needed") && joiner.dueDate < today(),
        received: joiner.askedDocuments.length - getPending(joiner).missing.length,
        asked: joiner.askedDocuments.length,
        toSort: joiner.unsorted.length,
        lastEmailedAt: joiner.lastEmailedAt,
        employeeId: joiner.employeeId
    };
};

// Never send the stored file names to the browser
const full = (joiner) => ({
    ...summary(joiner),
    askedDocuments: joiner.askedDocuments,
    allowedDocuments: getAllowedDocuments(joiner.experienceType),
    missing: joiner.employeeId ? [] : getPending(joiner).missing,
    documents: joiner.documents.map((doc) => {
        const { storedName, ...safe } = doc.toObject();
        return safe;
    }),
    details: joiner.details || {},
    mailNotes: joiner.mailNotes.map(({ at, text: note }) => ({ at, text: note })),
    unsorted: joiner.unsorted.map((file) => ({ _id: file._id, originalName: file.originalName, mimeType: file.mimeType, note: file.note }))
});

// ---------- Details typed by HR ----------
const cleanDetails = (body = {}) => ({
    phone: text(body.phone),
    dateOfBirth: text(body.dateOfBirth),
    gender: text(body.gender),
    street: text(body.street),
    city: text(body.city),
    state: text(body.state),
    postalCode: text(body.postalCode),
    country: text(body.country) || "India",
    emergencyName: text(body.emergencyName),
    emergencyRelationship: text(body.emergencyRelationship),
    emergencyPhone: text(body.emergencyPhone),
    department: text(body.department),
    designation: text(body.designation),
    salary: text(body.salary),
    joiningDate: text(body.joiningDate),
    employmentType: text(body.employmentType),
    manager: text(body.manager),
    workLocation: text(body.workLocation),
    experiences: (Array.isArray(body.experiences) ? body.experiences : []).slice(0, 20).map((item) => ({
        companyName: text(item?.companyName),
        designation: text(item?.designation),
        startDate: text(item?.startDate),
        endDate: item?.currentlyWorking ? "" : text(item?.endDate),
        currentlyWorking: Boolean(item?.currentlyWorking),
        responsibilities: text(item?.responsibilities)
    }))
});

// Returns a message if something is wrong. `complete` also checks that nothing is missing.
const detailsProblem = (d, experienceType, complete) => {
    if (d.phone && !PHONE_PATTERN.test(d.phone)) return "Enter a valid phone number.";
    if (d.emergencyPhone && !PHONE_PATTERN.test(d.emergencyPhone)) return "Enter a valid emergency contact phone number.";
    if (d.dateOfBirth && !(getAge(d.dateOfBirth) >= 18 && getAge(d.dateOfBirth) <= 100)) return "The date of birth must make the person 18 to 100 years old.";
    if (d.gender && !GENDERS.includes(d.gender)) return "Choose a gender from the list.";
    if (d.employmentType && !JOB_TYPES.includes(d.employmentType)) return "Choose an employment type from the list.";
    if (d.salary && !(Number(d.salary) >= 0)) return "Salary must be zero or more.";
    if (d.joiningDate && !isDate(d.joiningDate)) return "Enter a valid joining date.";
    const badDates = (d.experiences || []).some((item) =>
        (item.startDate && !isDate(item.startDate)) || (item.endDate && !isDate(item.endDate)) || (item.startDate && item.endDate && item.endDate < item.startDate)
    );
    if (badDates) return "Check the dates of the past jobs.";

    if (!complete) return null;

    const needed = {
        phone: "phone", dateOfBirth: "date of birth", street: "street", city: "city", state: "state", postalCode: "postal code",
        emergencyName: "emergency contact name", emergencyRelationship: "emergency contact relation", emergencyPhone: "emergency contact phone",
        department: "department", designation: "job title", joiningDate: "joining date", employmentType: "employment type"
    };
    const missing = Object.keys(needed).filter((key) => !d[key]).map((key) => needed[key]);
    if (missing.length) return `Fill in these details first: ${missing.join(", ")}.`;

    if (experienceType === "Experienced") {
        const jobs = d.experiences || [];
        if (!jobs.length || jobs.some((item) => !item.companyName || !item.designation || !item.startDate)) {
            return "Add the company, job title and start date of each past job.";
        }
    }
    return null;
};

// ---------- Handlers ----------

// Finds the new joiner for a handler, and reports errors in one place.
// `open` means: not allowed once the account exists.
const withJoiner = (handler, { open = true } = {}) => async (req, res) => {
    // if the request fails, remove any files that were just uploaded
    res.on("finish", () => {
        if (res.statusCode >= 400) removeUploadedFiles(req.files);
    });
    try {
        const joiner = mongoose.isValidObjectId(req.params.id) ? await NewJoiner.findById(req.params.id) : null;
        if (!joiner) return res.status(404).json({ message: "New joiner not found." });
        if (open && joiner.employeeId) return res.status(409).json({ message: "The account is already created." });
        await handler(req, res, joiner);
    } catch (error) {
        console.error("New joiner error:", error);
        res.status(500).json({ message: "Something went wrong. Please try again." });
    }
};

// Send an email and remember when it went out
const email = async (joiner, message) => {
    const mail = await sendMail(message);
    if (mail.sent) {
        joiner.lastEmailedAt = new Date();
        await joiner.save();
    }
    return mail;
};

const listJoiners = async (req, res) => {
    try {
        const joiners = await NewJoiner.find().sort({ createdAt: -1 });
        res.json({ joiners: joiners.map(summary) });
    } catch (error) {
        res.status(500).json({ message: "Unable to load new joiners." });
    }
};

const createJoiner = async (req, res) => {
    try {
        const name = text(req.body.name);
        const personalEmail = text(req.body.personalEmail).toLowerCase();
        const { experienceType, dueDate, documents } = req.body;

        if (name.length < 3) return res.status(400).json({ message: "Enter the full name (at least 3 characters)." });
        if (!EMAIL_PATTERN.test(personalEmail)) return res.status(400).json({ message: "Enter a valid personal email address." });
        if (!["Fresher", "Experienced"].includes(experienceType)) return res.status(400).json({ message: "Select Fresher or Experienced." });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !isDate(dueDate) || dueDate < today()) {
            return res.status(400).json({ message: "Choose a due date that is today or later." });
        }
        if (await NewJoiner.exists({ personalEmail, employeeId: null })) {
            return res.status(409).json({ message: "You are already collecting documents from this email." });
        }

        // HR chooses which documents to ask for
        const chosen = Array.isArray(documents) ? documents : [];
        const askedDocuments = getAllowedDocuments(experienceType).filter((type) => chosen.includes(type));
        if (!askedDocuments.length) return res.status(400).json({ message: "Tick at least one document to ask for." });

        const joiner = await NewJoiner.create({ name, personalEmail, experienceType, dueDate, askedDocuments });
        const mail = await email(joiner, requestEmail(joiner));
        res.status(201).json({ joiner: full(joiner), mail });
    } catch (error) {
        console.error("New joiner error:", error);
        res.status(500).json({ message: "Unable to add the new joiner." });
    }
};

const getJoiner = withJoiner(async (req, res, joiner) => {
    const suggestedEmail = joiner.employeeId ? "" : await suggestCompanyEmail(joiner.name);
    res.json({ joiner: full(joiner), suggestedEmail });
}, { open: false });

const saveDetails = withJoiner(async (req, res, joiner) => {
    const details = cleanDetails(req.body);
    const problem = detailsProblem(details, joiner.experienceType, false);
    if (problem) return res.status(400).json({ message: problem });

    joiner.details = details;
    await joiner.save();
    res.json({ message: "Details saved.", joiner: full(joiner) });
});

const uploadDocuments = withJoiner(async (req, res, joiner) => {
    const files = Object.values(req.files || {}).flat();
    if (!files.length) return res.status(400).json({ message: "Choose at least one file." });

    const allowed = getAllowedDocuments(joiner.experienceType);
    for (const file of files) {
        if (!allowed.includes(file.fieldname)) {
            return res.status(400).json({ message: `${LABELS[file.fieldname]} is not needed for a ${joiner.experienceType}.` });
        }
        if (!fileMatchesType(file.path, file.mimetype)) {
            return res.status(400).json({ message: `"${path.basename(file.originalname)}" is not a real PDF, JPG or PNG file.` });
        }
    }

    const replaced = [];
    for (const file of files) {
        replaced.push(...joiner.documents.filter((doc) => doc.type === file.fieldname).map((doc) => doc.storedName));
        joiner.documents = joiner.documents.filter((doc) => doc.type !== file.fieldname);
        joiner.documents.push({
            type: file.fieldname,
            originalName: path.basename(file.originalname),
            storedName: file.filename,
            mimeType: file.mimetype,
            size: file.size
        });
    }
    await joiner.save();
    replaced.forEach(deleteStoredFile); // only after the new ones are safely saved
    res.json({ message: `${files.length} file${files.length === 1 ? "" : "s"} uploaded.`, joiner: full(joiner) });
});

const reviewDocument = withJoiner(async (req, res, joiner) => {
    const { action } = req.body;
    const remark = text(req.body.remark);
    const document = joiner.documents.id(req.params.documentId);

    if (!document) return res.status(404).json({ message: "Document not found." });
    if (!["approve", "reject"].includes(action)) return res.status(400).json({ message: "Choose approve or reject." });
    if (action === "reject" && remark.length < 3) return res.status(400).json({ message: "Say why it is rejected." });

    document.verificationStatus = action === "approve" ? "Verified" : "CorrectionRequired";
    document.reviewRemark = action === "approve" ? "" : remark;
    await joiner.save();
    res.json({ joiner: full(joiner) });
});

const viewDocument = withJoiner(async (req, res, joiner) => {
    const document = joiner.documents.id(req.params.documentId);
    if (!document) return res.status(404).json({ message: "Document not found." });
    sendStoredDocument(res, document, req.query.download === "1");
}, { open: false });

const remind = withJoiner(async (req, res, joiner) => {
    const { missing, rejected } = getPending(joiner);
    if (!missing.length && !rejected.length) return res.status(409).json({ message: "Nothing is pending from this person." });

    const mail = await email(joiner, reminderEmail(joiner, getPending(joiner)));
    res.json({ joiner: full(joiner), mail });
});

const createJoinerAccount = withJoiner(async (req, res, joiner) => {
    if (getStatus(joiner) !== "Ready") return res.status(409).json({ message: "Approve all the required documents first." });

    const d = cleanDetails(joiner.details);
    const problem = detailsProblem(d, joiner.experienceType, true);
    if (problem) return res.status(400).json({ message: problem });

    const workEmail = text(req.body.workEmail).toLowerCase();
    if (!EMAIL_PATTERN.test(workEmail)) return res.status(400).json({ message: "Enter a valid company email id." });
    if (workEmail === joiner.personalEmail) return res.status(400).json({ message: "Enter the new company email id, not their personal email." });
    if (await User.exists({ email: workEmail }) || await Employee.exists({ email: workEmail })) {
        return res.status(409).json({ message: "Another account already uses this email." });
    }

    const { employee, temporaryPassword } = await createAccount({
        name: joiner.name,
        email: workEmail,
        age: getAge(d.dateOfBirth),
        phone: d.phone,
        dateOfBirth: new Date(d.dateOfBirth),
        gender: d.gender,
        address: { street: d.street, city: d.city, state: d.state, postalCode: d.postalCode, country: d.country },
        emergencyContact: { name: d.emergencyName, relationship: d.emergencyRelationship, phone: d.emergencyPhone },
        department: d.department,
        designation: d.designation,
        salary: d.salary ? Number(d.salary) : null,
        employmentDetails: { joiningDate: new Date(d.joiningDate), employmentType: d.employmentType, manager: d.manager, workLocation: d.workLocation },
        experienceType: joiner.experienceType,
        experiences: joiner.experienceType === "Experienced"
            ? d.experiences.map((item) => ({ ...item, endDate: item.endDate || undefined }))
            : [],
        documents: joiner.documents.map((doc) => doc.toObject())
    });

    joiner.unsorted.forEach((file) => deleteStoredFile(file.storedName));
    joiner.unsorted = [];

    // The files and details now belong to the employee record, so don't keep a second copy
    joiner.employeeId = employee._id;
    joiner.documents = [];
    joiner.details = {};
    await joiner.save();

    const mail = await email(joiner, accountEmail(joiner, workEmail, temporaryPassword));
    res.status(201).json({ joiner: full(joiner), mail, account: { email: workEmail, temporaryPassword } });
});

const cancelJoiner = withJoiner(async (req, res, joiner) => {
    // after the account is created the files belong to the employee, so keep them
    if (!joiner.employeeId) [...joiner.documents, ...joiner.unsorted].forEach((doc) => deleteStoredFile(doc.storedName));
    await joiner.deleteOne();
    res.json({ message: "Removed." });
}, { open: false });

// ---------- Automatic mail check ----------
// One button for everything that passed the check. HR still decides to press it.
const approveChecked = withJoiner(async (req, res, joiner) => {
    const ready = joiner.documents.filter((doc) => doc.autoChecked && doc.verificationStatus === "Pending");
    if (!ready.length) return res.status(409).json({ message: "There is nothing to approve together." });

    ready.forEach((doc) => { doc.verificationStatus = "Verified"; });
    await joiner.save();
    res.json({ message: `${ready.length} approved.`, joiner: full(joiner) });
});

const startMailCheck = (req, res) => {
    if (!process.env.MAIL_USER || !process.env.MAIL_PASSWORD) return res.status(400).json({ message: "Email is not set up yet." });
    const { id } = req.params; // set when HR checks one person only
    if (id && !mongoose.isValidObjectId(id)) return res.status(404).json({ message: "New joiner not found." });
    if (id && mailState.running) return res.status(409).json({ message: "A mail check is already running. Try again when it finishes." });
    if (!mailState.running) checkMail(id); // it takes minutes, so do not wait for it
    res.status(202).json({ running: true, text: "Checking mail..." });
};

const getMailCheck = (req, res) => res.json(mailState);

const viewUnsorted = withJoiner(async (req, res, joiner) => {
    const file = joiner.unsorted.id(req.params.fileId);
    if (!file) return res.status(404).json({ message: "File not found." });
    sendStoredDocument(res, file, false);
});

// HR says which document a waiting file is (or removes it, with no type)
const sortFile = withJoiner(async (req, res, joiner) => {
    const file = joiner.unsorted.id(req.params.fileId);
    const type = text(req.body.type);
    if (!file) return res.status(404).json({ message: "File not found." });
    if (type && !joiner.askedDocuments.includes(type)) return res.status(400).json({ message: "Choose one of the requested documents." });

    let replaced = [file.storedName];
    if (type) {
        replaced = joiner.documents.filter((doc) => doc.type === type).map((doc) => doc.storedName);
        joiner.documents = joiner.documents.filter((doc) => doc.type !== type);
        const { originalName, storedName, mimeType, size } = file;
        joiner.documents.push({ type, originalName, storedName, mimeType, size });
    }
    joiner.unsorted.pull(file._id);
    await joiner.save();
    replaced.forEach(deleteStoredFile);
    res.json({ joiner: full(joiner) });
});

module.exports = {
    startMailCheck, getMailCheck, viewUnsorted, sortFile, approveChecked,
    listJoiners, createJoiner, getJoiner, saveDetails, uploadDocuments,
    reviewDocument, viewDocument, remind, createJoinerAccount, cancelJoiner
};
