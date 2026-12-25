// What to do with one file, from Gemma's answer. Gemma only reads; these rules decide.

// "Marksheet" does not say which one, so look at the file name too
const whichDocument = (gemmaType, fileName, asked) => {
    if (gemmaType === "Aadhaar") return "aadhaar";
    if (gemmaType === "PAN") return "pan";
    if (gemmaType === "Experience letter") return /reliev/i.test(fileName) ? "relievingLetter" : "experienceCertificate";
    if (gemmaType !== "Marksheet") return null;

    if (/10th|tenth|sslc/i.test(fileName)) return "tenthMarksheet";
    if (/12th|twelfth|hsc|puc/i.test(fileName)) return "twelfthMarksheet";
    if (/degree|semester|diploma|graduation/i.test(fileName)) return "educationCertificate";
    const possible = ["tenthMarksheet", "twelfthMarksheet", "educationCertificate"].filter((type) => asked.includes(type));
    return possible.length === 1 ? possible[0] : null;
};

const words = (name) => String(name).toLowerCase().split(/[^a-z]+/).filter((word) => word.length > 1);
// "R Kumar" and "Ravi Kumar" are treated as the same person
const sameName = (a, b) => {
    const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
    return short.length > 0 && short.every((word) => long.includes(word));
};

// action: "save" (HR still approves), "resend" (ask the person again) or "hr" (HR looks)
const decide = (answer, joiner, fileName) => {
    const type = whichDocument(answer.type, fileName, joiner.askedDocuments);

    // photos, resumes and so on are unknown to Gemma, so never send those back automatically
    if (!type || !joiner.askedDocuments.includes(type)) {
        return { action: "hr", note: answer.type === "Other" || !answer.type
            ? "Gemma does not know this kind of document."
            : `Looks like ${answer.type}, but it is not clear which requested document it is.` };
    }
    if (answer.readable !== true) return { action: "resend", type, note: "the picture is blurry or part of it is cut off" };
    if (answer.name && !sameName(answer.name, joiner.name)) {
        return { action: "save", type, note: `Please check the name: the document reads "${String(answer.name).slice(0, 60)}".` };
    }
    // "passed" = type, clarity and name all fine, so HR may approve these together
    return { action: "save", type, passed: Boolean(answer.name), note: "Gemma: right type and readable." };
};

module.exports = { decide, whichDocument, sameName };
