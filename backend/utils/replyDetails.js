// Reads the "Label: value" lines a new joiner types in their reply.
// Plain text matching, no AI. HR still checks every value.

const FIELDS = [
    ["phone", "phone number|phone|mobile number|mobile"],
    ["dateOfBirth", "date of birth[^:]*|dob"],
    ["gender", "gender"],
    ["street", "street|current address|address"],
    ["city", "city"],
    ["state", "state"],
    ["postalCode", "pin code|pincode|postal code"],
    ["emergencyName", "emergency contact name"],
    ["emergencyRelationship", "relation to you|relation|relationship"],
    ["emergencyPhone", "emergency contact phone|emergency contact number"]
];
const GENDERS = ["Female", "Male", "Other", "Prefer not to say"];
const PHONE = /^[0-9+\-\s()]{7,20}$/;

// 25/08/2001 or 2001-08-25 -> 2001-08-25, anything else -> ""
const toDate = (value) => {
    const found = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    const [year, month, day] = found ? [found[3], found[2], found[1]] : (value.match(/^(\d{4})-(\d{2})-(\d{2})$/) || []).slice(1);
    if (!year) return "";
    const date = new Date(Date.UTC(year, month - 1, day));
    const real = date.getUTCMonth() === month - 1 && date.getUTCDate() === Number(day);
    return real ? date.toISOString().slice(0, 10) : "";
};

const clean = (key, value) => {
    if (key === "dateOfBirth") return toDate(value);
    if (key === "gender") return GENDERS.find((item) => item.toLowerCase() === value.toLowerCase()) || "";
    if (key === "phone" || key === "emergencyPhone") return PHONE.test(value) ? value : "";
    return value.slice(0, 150);
};

const readDetails = (text = "") => {
    const found = {};
    for (const raw of String(text).slice(0, 20000).split(/\r?\n/)) {
        const line = raw.replace(/^[>\s*]+/, "").trim(); // quoted lines start with ">"
        for (const [key, labels] of FIELDS) {
            const match = line.match(new RegExp(`^(?:${labels})\\*?\\s*:\\s*(.+)$`, "i"));
            const value = match && clean(key, match[1].replace(/\*/g, "").trim());
            if (value && !found[key]) found[key] = value;
        }
    }
    return found;
};

module.exports = { readDetails };
