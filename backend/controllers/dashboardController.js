// The server does the counting, so the browser only receives a small summary,
// whether the company has 5 employees or 5000.
const Employee = require("../models/Employee");
const Attendance = require("../models/Attendance");
const Leave = require("../models/Leave");
const Timesheet = require("../models/Timesheet");
const CompanyHoliday = require("../models/CompanyHoliday");

const SHOW = 5; // how many names each list shows

const indiaDay = (value = new Date()) => new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const addDays = (day, amount) => {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + amount);
    return date.toISOString().slice(0, 10);
};
const weekDayOf = (day) => new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
const approved = (employee) => !employee.onboardingStatus || employee.onboardingStatus === "Approved";

const hoursBetween = async (from, to) => {
    const [result] = await Timesheet.aggregate([
        { $match: { date: { $gte: from, $lte: to } } },
        { $group: { _id: null, hours: { $sum: "$hours" } } }
    ]);
    return Math.round((result?.hours || 0) * 100) / 100;
};

const getSummary = async (req, res) => {
    try {
        const today = indiaDay();
        const [employees, holidays] = await Promise.all([
            Employee.find().select("name department salary onboardingStatus onboardingSubmittedAt createdAt employmentDetails.joiningDate").lean(),
            CompanyHoliday.find().select("name date").sort({ date: 1 }).lean()
        ]);

        // ---------- working days ----------
        const holidayOn = (day) => holidays.find((holiday) => holiday.date === day);
        const isDayOff = (day) => weekDayOf(day) === 0 || weekDayOf(day) === 6 || Boolean(holidayOn(day));
        let lastWorkDay = addDays(today, -1);
        while (isDayOff(lastWorkDay)) lastWorkDay = addDays(lastWorkDay, -1);
        const monday = addDays(today, -((weekDayOf(today) + 6) % 7));

        const [present, leaves, pendingLeaves, pendingLeaveCount, weekHours, lastWeekHours, logged] = await Promise.all([
            Attendance.find({ date: today, status: "Present" }).select("employeeId").lean(),
            Leave.find({ status: "Approved", startDate: { $lte: today }, endDate: { $gte: lastWorkDay } }).select("employeeId startDate endDate").lean(),
            Leave.find({ status: "Pending" }).sort({ startDate: 1 }).limit(SHOW).populate("employeeId", "name").lean(),
            Leave.countDocuments({ status: "Pending" }),
            hoursBetween(monday, addDays(monday, 6)),
            hoursBetween(addDays(monday, -7), addDays(monday, -1)),
            Timesheet.distinct("employeeId", { date: lastWorkDay })
        ]);

        // Sets make "is this person in the list?" fast, even with thousands of people
        const presentIds = new Set(present.map((record) => String(record.employeeId)));
        const onLeave = (day) => new Set(
            leaves.filter((leave) => leave.startDate <= day && leave.endDate >= day).map((leave) => String(leave.employeeId)));
        const leaveToday = onLeave(today);
        const leaveLastDay = onLeave(lastWorkDay);
        const loggedIds = new Set(logged.map(String));

        // ---------- one row per department ----------
        const departments = {};
        const onLeaveNames = [];
        let presentCount = 0;
        let leaveCount = 0;

        employees.forEach((employee) => {
            const name = employee.department?.trim() || "Not assigned";
            const row = departments[name] || (departments[name] = { name, people: 0, present: 0, onLeave: 0 });
            row.people += 1;

            if (presentIds.has(String(employee._id))) {
                row.present += 1;
                presentCount += 1;
            } else if (leaveToday.has(String(employee._id))) {
                row.onLeave += 1;
                leaveCount += 1;
                onLeaveNames.push(employee.name);
            }
        });

        // ---------- things to chase ----------
        const submitted = employees.filter((employee) => employee.onboardingStatus === "Submitted");
        const incomplete = employees.filter((employee) => approved(employee) && (!employee.department || !employee.salary));
        const missing = employees.filter((employee) =>
            approved(employee) &&
            indiaDay(employee.employmentDetails?.joiningDate || employee.createdAt || 0) <= lastWorkDay &&
            !leaveLastDay.has(String(employee._id)) &&
            !loggedIds.has(String(employee._id)));
        const brief = (employee) => ({ _id: employee._id, name: employee.name });

        res.json({
            today,
            dayOff: holidayOn(today)?.name || (isDayOff(today) ? "Weekend" : ""),
            lastWorkDay,
            totals: {
                employees: employees.length,
                onboarding: employees.filter((employee) => !approved(employee)).length,
                present: presentCount,
                onLeave: leaveCount,
                weekHours,
                lastWeekHours
            },
            onLeaveNames: onLeaveNames.slice(0, 2),
            departments: Object.values(departments).sort((a, b) => b.people - a.people),
            pendingLeaves: pendingLeaves.map((leave) => ({
                _id: leave._id, name: leave.employeeId?.name || "Unknown", leaveType: leave.leaveType,
                startDate: leave.startDate, endDate: leave.endDate, reason: leave.reason
            })),
            pendingLeaveCount,
            submitted: submitted.slice(0, SHOW).map((employee) => ({ ...brief(employee), sentOn: employee.onboardingSubmittedAt })),
            submittedCount: submitted.length,
            incomplete: incomplete.slice(0, SHOW).map((employee) => ({
                ...brief(employee),
                missing: [!employee.department && "No department", !employee.salary && "No salary"].filter(Boolean).join(", ")
            })),
            incompleteCount: incomplete.length,
            missingTimesheets: missing.slice(0, SHOW).map(brief),
            missingCount: missing.length,
            upcomingHolidays: holidays.filter((holiday) => holiday.date >= today).slice(0, 3)
        });
    } catch (error) {
        console.error("Dashboard summary failed:", error.message);
        res.status(500).json({ message: "Unable to load the dashboard." });
    }
};

module.exports = { getSummary };
