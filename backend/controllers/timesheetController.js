const ExcelJS = require("exceljs");
const Timesheet = require("../models/Timesheet");
const Employee = require("../models/Employee");

const isValidDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
};

// Read + check the fields an employee sends. Returns { error } or { data }.
const readEntry = (body) => {
    const date = body.date;
    const task = (body.task || "").trim();
    const hours = Number(body.hours);
    if (!isValidDate(date)) return { error: "Enter a valid date." };
    // allow up to tomorrow (UTC) so time zones never block "today"
    if (date > new Date(Date.now() + 86400000).toISOString().slice(0, 10)) {
        return { error: "You cannot add a timesheet for a future date." };
    }
    if (task.length < 3) return { error: "Describe the task (at least 3 characters)." };
    if (!Number.isFinite(hours) || hours < 0.25 || hours > 24) return { error: "Hours must be between 0.25 and 24." };
    return { data: { date, task, hours, project: (body.project || "").trim(), notes: (body.notes || "").trim() } };
};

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
        const entries = await Timesheet.find(buildFilter(req.query, req.user.employeeId)).sort({ date: -1, createdAt: -1 });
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
const loadAdminRows = async (query) => {
    const filter = buildFilter(query, query.employeeId || null);
    const entries = await Timesheet.find(filter).sort({ date: -1, createdAt: -1 }).populate("employeeId", "name email department");
    return entries.map((e) => ({
        _id: e._id,
        employeeId: e.employeeId?._id,
        employeeName: e.employeeId?.name || "(deleted employee)",
        email: e.employeeId?.email || "",
        department: e.employeeId?.department || "",
        date: e.date, project: e.project, task: e.task, hours: e.hours, notes: e.notes
    }));
};

const getAllEntries = async (req, res) => {
    try {
        if (badRange(req.query)) return res.status(400).json({ message: "Invalid date range." });
        const entries = await loadAdminRows(req.query);
        return res.json({ entries, totalHours: entries.reduce((s, e) => s + e.hours, 0) });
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
