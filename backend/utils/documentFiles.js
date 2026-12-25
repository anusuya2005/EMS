const fs = require("fs");
const path = require("path");
const { uploadDirectory } = require("../middleware/documentUpload");

// basename() stops a bad stored name from leaving the private folder
const filePathOf = (storedName) => path.join(uploadDirectory, path.basename(storedName));

const deleteStoredFile = (storedName) => {
    try { fs.unlinkSync(filePathOf(storedName)); } catch { /* already gone */ }
};

// Send one private document to someone who is allowed to see it
const sendStoredDocument = (res, document, download) => {
    const filePath = filePathOf(document.storedName);
    if (!fs.existsSync(filePath)) return res.status(404).json({ message: "Stored document file was not found." });

    res.setHeader("Content-Type", document.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(document.originalName)}`);
    return res.sendFile(filePath);
};

module.exports = { filePathOf, deleteStoredFile, sendStoredDocument };
