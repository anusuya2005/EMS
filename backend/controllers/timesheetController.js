const { paging, pageCount } = require("../utils/paging");
const ExcelJS = require("exceljs");
const Timesheet = require("../models/Timesheet");
const Employee = require("../models/Employee");

const isValidDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMinutes = (time) => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
};

// Read + check the fields an employee sends. Returns { error } or { data }.
// Hours are worked out here from start/end time, never trusted from the browser.
const readEntry = (body) => {
    const date = body.date;
    const task = (body.task || "").trim();
    const startTime = String(body.startTime || "").trim();
    const endTime = String(body.endTime || "").trim();
    if (!TIME.test(startTime) || !TIME.test(endTime)) return { error: "Enter a valid start time and end time." };
    const minutes = toMinutes(endTime) - toMinutes(startTime);
    if (minutes <= 0) return { error: "End time must be after the start time." };
    if (minutes < 15) return { error: "A task must be at least 15 minutes long." };
    const hours = Math.round((minutes / 60) * 100) / 100;
    if (!isValidDate(date)) return { error: "Enter a valid date." };
    // allow up to tomorrow (UTC) so time zones never block "today"
    if (date > new Date(Date.now() + 86400000).toISOString().slice(0, 10)) {
        return { error: "You cannot add a timesheet for a future date." };
    }
    if (task.length < 3) return { error: "Describe the task (at least 3 characters)." };
    return { data: { date, task, startTime, endTime, hours, project: (body.project || "").trim(), notes: (body.notes || "").trim() } };
};

// Two tasks cannot be at the same time on the same day.
// Returns the clashing entry (or undefined). Old entries without times are skipped.
const findOverlap = async (employeeId, date, startTime, endTime, ignoreId) => {
    const rows = await Timesheet.find({ employeeId, date, startTime: { $ne: "" }, ...(ignoreId && { _id: { $ne: ignoreId } }) });
    const start = toMinutes(startTime);
    const end = toMinutes(endTime);
    return rows.find((row) => row.endTime && start < toMinutes(row.endTime) && end > toMinutes(row.startTime));
};

const overlapMessage = (row) =>
    `This time overlaps with "${row.task}" (${row.startTime} to ${row.endTime}). Please choose a different time.`;

// One day cannot exceed 24 hours in total
const dayTotalOk = async (employeeId, date, hours, ignoreId) => {
    const rows = await Timesheet.find({ employeeId, date, ...(ignoreId && { _id: { $ne: ignoreId } }) });
    return rows.reduce((sum, row) => sum + row.hours, 0) + hours <= 24;
};

const buildFilter = (query, employeeId) => {
    const filter = {};
    if (employeeId) filter.employeeId = employeeId;
    if (query.from || query.to) {
        filter.date = {};
        if (query.from) filter.date.$gte = query.from;
        if (query.to) filter.date.$lte = query.to;
    }
    return filter;
};

const badRange = (query) =>
    (query.from && !isValidDate(query.from)) || (query.to && !isValidDate(query.to));

// ---------- Employee ----------
const createEntry = async (req, res) => {
    try {
        const { error, data } = readEntry(req.body);
        if (error) return res.status(400).json({ message: error });
        const clash = await findOverlap(req.user.employeeId, data.date, data.startTime, data.endTime);
        if (clash) return res.status(409).json({ message: overlapMessage(clash) });
        if (!(await dayTotalOk(req.user.employeeId, data.date, data.hours))) {
            return res.status(400).json({ message: "Total hours for one day cannot exceed 24." });
        }
        const entry = await Timesheet.create({ ...data, employeeId: req.user.employeeId });
        return res.status(201).json({ message: "Timesheet entry added.", entry });
    } catch (err) {
        return res.status(500).json({ message: "Unable to add timesheet entry." });
    }
};

const getMyEntries = async (req, res) => {
    try {
        if (badRange(req.query)) return res.status(400).json({ message: "Invalid date range." });
        const entries = await Timesheet.find(buildFilter(req.query, req.user.employeeId)).sort({ date: -1, startTime: 1, createdAt: -1 });
        return res.json({ entries });
    } catch (err) {
        return res.status(500).json({ message: "Unable to load timesheet." });
    }
};

const updateEntry = async (req, res) => {
    try {
        const { error, data } = readEntry(req.body);
        if (error) return res.status(400).json({ message: error });
        // employeeId in the filter = an employee can only touch THEIR OWN rows
        const entry = await Timesheet.findOne({ _id: req.params.id, employeeId: req.user.employeeId });
        if (!entry) return res.status(404).json({ message: "Entry not found." });
        const clash = await findOverlap(req.user.employeeId, data.date, data.startTime, data.endTime, entry._id);
        if (clash) return res.status(409).json({ message: overlapMessage(clash) });
        if (!(await dayTotalOk(req.user.employeeId, data.date, data.hours, entry._id))) {
            return res.status(400).json({ message: "Total hours for one day cannot exceed 24." });
        }
        Object.assign(entry, data);
        await entry.save();
        return res.json({ message: "Timesheet entry updated.", entry });
    } catch (err) {
        return res.status(400).json({ message: "Unable to update entry." });
    }
};

const deleteEntry = async (req, res) => {
    try {
        const entry = await Timesheet.findOneAndDelete({ _id: req.params.id, employeeId: req.user.employeeId });
        if (!entry) return res.status(404).json({ message: "Entry not found." });
        return res.json({ message: "Timesheet entry deleted." });
    } catch (err) {
        return res.status(400).json({ message: "Unable to delete entry." });
    }
};

// ---------- Admin ----------
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Filters an admin can use: employee, department, project, text search, date range.
// The Excel export uses the very same filters, so the file matches the screen.
const buildAdminFilter = async (query, { withProject = true, withText = true } = {}) => {
    const filter = buildFilter(query, null);

    let employeeIds = null;
    if (query.employeeId) employeeIds = [String(query.employeeId)];
    if (query.department) {
        const inDepartment = (await Employee.find({
            department: new RegExp(`^${escapeRegex(String(query.department).trim())}$`, "i")
        }).distinct("_id")).map(String);
        employeeIds = employeeIds ? employeeIds.filter((id) => inDepartment.includes(id)) : inDepartment;
    }
    if (employeeIds) filter.employeeId = { $in: employeeIds };

    if (withProject && query.project) filter.project = query.project === "__none__" ? "" : String(query.project);
    if (withText && query.q) {
        const pattern = new RegExp(escapeRegex(String(query.q).trim().slice(0, 100)), "i");
        filter.$or = [{ task: pattern }, { project: pattern }, { notes: pattern }];
    }
    return filter;
};

// With a "page" it returns one page; without one (Excel export) it returns everything
const loadAdminRows = async (query, page) => {
    const filter = await buildAdminFilter(query);
    const find = Timesheet.find(filter).sort({ date: -1, startTime: 1, createdAt: -1 }).populate("employeeId", "name email department");
    const entries = await (page ? find.skip(page.skip).limit(page.limit) : find);
    return entries.map((e) => ({
        _id: e._id,
        employeeId: e.employeeId?._id,
        employeeName: e.employeeId?.name || "(deleted employee)",
        email: e.employeeId?.email || "",
        department: e.employeeId?.department || "",
        date: e.date, startTime: e.startTime, endTime: e.endTime,
        project: e.project, task: e.task, hours: e.hours, notes: e.notes
    }));
};

const getAllEntries = async (req, res) => {
    try {
        if (badRange(req.query)) return res.status(400).json({ message: "Invalid date range." });
        const page = req.query.page ? paging(req.query) : null;
        const entries = await loadAdminRows(req.query, page);
        // totals cover every matching entry, not only the page on screen
        const match = Timesheet.find(await buildAdminFilter(req.query)).cast(Timesheet);
        const [sum] = await Timesheet.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: 1 }, hours: { $sum: "$hours" } } }]);
        const total = sum?.total || 0;
        // project choices for the filter box (so picking one project doesn't hide the others)
        const projects = (await Timesheet.distinct("project", await buildAdminFilter(req.query, { withProject: false, withText: false }))).sort();
        return res.json({
            entries, projects, total,
            page: page?.page || 1,
            pages: page ? pageCount(total, page.limit) : 1,
            totalHours: Math.round((sum?.hours || 0) * 100) / 100
        });
    } catch (err) {
        return res.status(400).json({ message: "Unable to load timesheets." });
    }
};

// Cells starting with = + - @ can run as formulas in Excel. Neutralise them.
const safeCell = (value) => (typeof value === "string" && /^[=+\-@]/.test(value) ? `'${value}` : value);

const exportExcel = async (req, res) => {
    try {
        if (badRange(req.query)) return res.status(400).json({ message: "Invalid date range." });
        const rows = await loadAdminRows(req.query);
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Timesheets");
        sheet.columns = [
            { header: "Employee", key: "employeeName", width: 24 },
            { header: "Email", key: "email", width: 28 },
            { header: "Department", key: "department", width: 18 },
            { header: "Date", key: "date", width: 13 },
            { header: "Start", key: "startTime", width: 9 },
            { header: "End", key: "endTime", width: 9 },
            { header: "Project", key: "project", width: 20 },
            { header: "Task", key: "task", width: 40 },
            { header: "Hours", key: "hours", width: 9 },
            { header: "Notes", key: "notes", width: 40 }
        ];
        sheet.getRow(1).font = { bold: true };
        rows.forEach((row) => sheet.addRow({
            ...row,
            employeeName: safeCell(row.employeeName), project: safeCell(row.project),
            task: safeCell(row.task), notes: safeCell(row.notes)
        }));
        const total = sheet.addRow({ task: "Total hours", hours: rows.reduce((s, r) => s + r.hours, 0) });
        total.font = { bold: true };

        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="timesheets-${new Date().toISOString().slice(0, 10)}.xlsx"`);
        await workbook.xlsx.write(res);
        return res.end();
    } catch (err) {
        return res.status(500).json({ message: "Unable to export timesheets." });
    }
};

module.exports = { createEntry, getMyEntries, updateEntry, deleteEntry, getAllEntries, exportExcel };
