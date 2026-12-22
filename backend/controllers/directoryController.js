// The employee directory: the database searches, sorts and returns ONE page.
const Employee = require("../models/Employee");
const { serializeEmployee } = require("../utils/serializeEmployee");
const { paging, pageCount, escapeRegex } = require("../utils/paging");

const SORT_FIELDS = ["name", "age", "salary"];
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));

// Turns the filter boxes on the screen into a database query
const buildFilter = (query, { withStatus = true } = {}) => {
    const all = [];
    const text = String(query.q || "").trim().slice(0, 100);

    if (text) {
        const pattern = new RegExp(escapeRegex(text), "i");
        all.push({ $or: [{ name: pattern }, { email: pattern }, { designation: pattern }, { department: pattern }] });
    }
    if (query.department === "__none__") all.push({ department: { $in: ["", null] } });
    else if (query.department) all.push({ department: new RegExp(`^${escapeRegex(String(query.department).trim())}$`, "i") });

    // Records made before onboarding existed have no status, so they count as approved
    if (withStatus && query.status) {
        all.push({ onboardingStatus: query.status === "Approved" ? { $in: ["Approved", null] } : String(query.status) });
    }
    if (query.employmentType) all.push({ "employmentDetails.employmentType": String(query.employmentType) });
    if (query.experience) all.push({ experienceType: String(query.experience) });

    const joined = {};
    if (isDate(query.joinedFrom)) joined.$gte = new Date(`${query.joinedFrom}T00:00:00Z`);
    if (isDate(query.joinedTo)) joined.$lte = new Date(`${query.joinedTo}T23:59:59Z`);
    if (Object.keys(joined).length) all.push({ "employmentDetails.joiningDate": joined });

    if (Number(query.minSalary) > 0) all.push({ salary: { $gte: Number(query.minSalary) } });
    if (query.maxSalary && Number.isFinite(Number(query.maxSalary))) all.push({ salary: { $not: { $gt: Number(query.maxSalary) } } });

    return all.length ? { $and: all } : {};
};

const listEmployees = async (req, res) => {
    try {
        const { page, limit, skip } = paging(req.query);
        const filter = buildFilter(req.query);
        const sortField = SORT_FIELDS.includes(req.query.sort) ? req.query.sort : "name";
        const direction = req.query.order === "desc" ? -1 : 1;

        const [employees, total, statuses, departments] = await Promise.all([
            Employee.find(filter).collation({ locale: "en" }).sort({ [sortField]: direction, _id: 1 }).skip(skip).limit(limit),
            Employee.countDocuments(filter),
            // numbers for the status tabs
            Employee.aggregate([
                { $match: buildFilter(req.query, { withStatus: false }) },
                { $group: { _id: { $ifNull: ["$onboardingStatus", "Approved"] }, count: { $sum: 1 } } }
            ]),
            Employee.distinct("department")
        ]);

        res.json({
            employees: employees.map(serializeEmployee),
            total,
            page,
            pages: pageCount(total, limit),
            statusCounts: Object.fromEntries(statuses.map((item) => [item._id, item.count])),
            departments: departments.filter(Boolean).sort()
        });
    } catch (error) {
        res.status(500).json({ message: "Unable to load employees." });
    }
};

module.exports = { listEmployees };
