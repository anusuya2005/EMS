const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const NewJoiner = require("../models/NewJoiner");
const { uploadDirectory, fileMatchesType } = require("../middleware/documentUpload");
const { filePathOf, deleteStoredFile } = require("./documentFiles");
const { LABELS } = require("./documentRules");
const { decide } = require("./documentCheck");
const { checkReplyEmail } = require("./emails");
const { sendMail } = require("./mailer");
const { askGemma } = require("./gemma");
const { readMailFrom } = require("./mailInbox");
const { readDetails } = require("./replyDetails");
const { pdfToPicture } = require("./pdfImage");

const MAX_AUTO_MAILS = 2; // after this, HR takes over, so nobody is mailed again and again
const EXTENSIONS = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png" };
const state = { running: false, at: null, text: "Mail has not been checked yet." };

// Save one attachment and let Gemma look at it. Nothing is written to the database here.
const lookAt = async (file, joiner, ask) => {
    const name = path.basename(file.name).slice(0, 120);
    if (!file.data) return { action: "bad", name, note: "it is larger than 5 MB" };

    const storedName = `${crypto.randomUUID()}${EXTENSIONS[file.mimeType]}`;
    fs.writeFileSync(path.join(uploadDirectory, storedName), file.data);
    const stored = { originalName: name, storedName, mimeType: file.mimeType, size: file.data.length };

    if (!fileMatchesType(filePathOf(storedName), file.mimeType)) {
        deleteStoredFile(storedName);
        return { action: "bad", name, note: "it is not a real PDF, JPG or PNG file" };
    }
    const pdf = file.mimeType === "application/pdf";
    let picture = filePathOf(storedName);
    if (pdf) {
        try {
            picture = await pdfToPicture(picture);
        } catch {
            return { action: "hr", name, stored, note: "This PDF could not be opened (it may have a password). Please check it yourself." };
        }
    }
    try {
        const answer = await ask(picture);
        const result = decide(answer, joiner, name);
        if (answer.model) result.note += ` Read by ${answer.model}.`;
        if (!pdf) return { name, stored, ...result };
        // Only page 1 of a PDF is seen, so a PDF is never sent back automatically
        return result.action === "resend"
            ? { action: "hr", name, stored, note: `Page 1 of this PDF looked unclear to Gemma. Please check it yourself.` }
            : { name, stored, ...result, note: `${result.note} (page 1 of the PDF)` };
    } catch (error) {
        deleteStoredFile(storedName);
        throw error;
    } finally {
        if (pdf) fs.rmSync(picture, { force: true }); // the temporary picture
    }
};

// One mail: check every file, then save the results and reply if something is wrong
const handleMail = async (joinerId, mail, { ask = askGemma, send = sendMail } = {}) => {
    let joiner = await NewJoiner.findById(joinerId);
    if (!joiner || joiner.employeeId) return null;

    const results = [];
    try {
        for (const file of mail.files) results.push(await lookAt(file, joiner, ask));
    } catch (error) {
        results.forEach((result) => result.stored && deleteStoredFile(result.stored.storedName));
        throw error; // the mail is not marked as done, so it is tried again later
    }

    // Gemma takes minutes, and HR may have changed things meanwhile, so read again
    joiner = await NewJoiner.findById(joinerId);
    if (!joiner || joiner.employeeId) {
        results.forEach((result) => result.stored && deleteStoredFile(result.stored.storedName));
        return null;
    }

    const problems = [];
    const notes = [];
    const replaced = [];

    // Fill only the boxes that are still empty, so nothing HR typed is changed
    const details = joiner.details || {};
    const filled = Object.entries(readDetails(mail.text)).filter(([key]) => !details[key]);
    if (filled.length) {
        joiner.details = { ...details, ...Object.fromEntries(filled) };
        notes.push(`Filled ${filled.length} ${filled.length === 1 ? "detail" : "details"} from their reply. Please check them.`);
    }
    for (const result of results) {
        const label = LABELS[result.type];
        const approved = joiner.documents.some((doc) => doc.type === result.type && doc.verificationStatus === "Verified");
        if (result.action === "save" && !approved) {
            replaced.push(...joiner.documents.filter((doc) => doc.type === result.type).map((doc) => doc.storedName));
            joiner.documents = joiner.documents.filter((doc) => doc.type !== result.type);
            joiner.documents.push({ type: result.type, ...result.stored, autoChecked: Boolean(result.passed) });
            notes.push(`${label} saved from "${result.name}". ${result.note}`);
        } else if (result.action === "save" || result.action === "hr") {
            const note = approved ? `A new copy of ${label}, which you already approved.` : result.note;
            joiner.unsorted.push({ ...result.stored, note });
            notes.push(`"${result.name}" is waiting for you. ${note}`);
        } else {
            if (result.stored) replaced.push(result.stored.storedName);
            problems.push(`${label || result.name}: ${result.note}`);
            notes.push(`"${result.name}" not accepted: ${result.note}.`);
        }
    }
    if (!mail.files.length && !filled.length) notes.push("A mail arrived with no documents attached.");

    // ask for what is missing only when no file is still waiting for HR, or it may be that one
    const missing = mail.files.length && !joiner.unsorted.length
        ? joiner.askedDocuments.filter((type) => !joiner.documents.some((doc) => doc.type === type))
        : [];
    let message = null;
    if (problems.length || missing.length) {
        if (joiner.autoMails < MAX_AUTO_MAILS) {
            const sent = await send(checkReplyEmail(joiner, problems, missing));
            if (sent.sent) {
                joiner.autoMails += 1;
                joiner.lastEmailedAt = new Date();
                notes.push("A mail asking for the documents again was sent.");
            } else {
                notes.push("The reply mail could not be sent. Use Send reminder.");
            }
            message = sent.message;
        } else {
            notes.push(`${MAX_AUTO_MAILS} automatic mails were already sent. Please contact this person yourself.`);
        }
    }

    joiner.mailSeen.push(mail.id);
    joiner.mailNotes = [...joiner.mailNotes, ...notes.map((text) => ({ at: new Date(), text }))].slice(-30);
    await joiner.save();
    replaced.forEach(deleteStoredFile);
    return { notes, message };
};

// With an id, only that one person's mail is checked
const checkMail = async (onlyId) => {
    if (state.running) return;
    state.running = true;
    try {
        let count = 0;
        let problem = "";
        const joiners = await NewJoiner.find(onlyId ? { _id: onlyId, employeeId: null } : { employeeId: null });
        for (const joiner of joiners) {
            try { // one person's problem must not stop the others
                const mails = await readMailFrom(joiner.personalEmail, joiner.createdAt, new Set(joiner.mailSeen));
                for (const mail of mails) {
                    await handleMail(joiner._id, mail);
                    count += 1;
                }
            } catch (error) {
                console.error("Mail check:", error.message);
                problem = `Could not finish for ${joiner.name}: ${error.responseText || error.message}`;
            }
        }
        state.text = [count ? `${count} new mail${count === 1 ? "" : "s"} checked.` : "No new mails.", problem].filter(Boolean).join(" ");
    } catch (error) {
        console.error("Mail check:", error.message);
        state.text = `The mail check stopped: ${error.message}`;
    } finally {
        state.running = false;
        state.at = new Date();
    }
};

// Off unless MAIL_CHECK_MINUTES is set in backend/.env
const startMailTimer = () => {
    const minutes = Number(process.env.MAIL_CHECK_MINUTES);
    if (minutes > 0 && process.env.MAIL_USER) setInterval(checkMail, minutes * 60000);
};

module.exports = { checkMail, handleMail, startMailTimer, mailState: state };
