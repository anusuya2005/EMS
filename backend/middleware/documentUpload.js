const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// Private folder. It is NOT served by express.static, so nobody can open
// files by typing a URL. Files are only sent through our protected API.
const uploadDirectory = path.join(__dirname, "..", "private-uploads");
fs.mkdirSync(uploadDirectory, { recursive: true });

// Allowed types and the extension WE choose (we never trust the user's file name)
const allowedTypes = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/png": ".png"
};

const storage = multer.diskStorage({
    destination: (req, file, callback) => callback(null, uploadDirectory),
    filename: (req, file, callback) => {
        callback(null, `${crypto.randomUUID()}${allowedTypes[file.mimetype]}`);
    }
});

const documentUpload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 6
    },
    fileFilter: (req, file, callback) => {
        if (!allowedTypes[file.mimetype]) {
            return callback(new Error("Only PDF, JPG and PNG documents are allowed."));
        }
        callback(null, true);
    }
}).fields([
    { name: "aadhaar", maxCount: 1 },
    { name: "pan", maxCount: 1 },
    { name: "resume", maxCount: 1 },
    { name: "educationCertificate", maxCount: 1 },
    { name: "experienceCertificate", maxCount: 1 },
    { name: "relievingLetter", maxCount: 1 }
]);

// Same upload, but with a readable message when a file is refused
const handleDocumentUpload = (req, res, next) => {
    documentUpload(req, res, (error) => {
        if (error) {
            return res.status(400).json({
                message: error.code === "LIMIT_FILE_SIZE"
                    ? "Each document must be 5 MB or smaller."
                    : error.message || "Document upload failed."
            });
        }
        next();
    });
};

// The browser's "mimetype" can be faked. So we also look at the first bytes
// of the saved file (its "magic number") to confirm it really is that type.
const fileMatchesType = (filePath, mimetype) => {
    const buffer = Buffer.alloc(8);
    const fd = fs.openSync(filePath, "r");
    try {
        fs.readSync(fd, buffer, 0, 8, 0);
    } finally {
        fs.closeSync(fd);
    }
    if (mimetype === "application/pdf") return buffer.subarray(0, 4).toString() === "%PDF";
    if (mimetype === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (mimetype === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    return false;
};

// Delete files multer saved (used when a request is rejected)
const removeUploadedFiles = (files) => {
    Object.values(files || {}).flat().forEach((file) => {
        try { fs.unlinkSync(file.path); } catch { /* already gone */ }
    });
};

module.exports = { documentUpload, handleDocumentUpload, uploadDirectory, fileMatchesType, removeUploadedFiles };
