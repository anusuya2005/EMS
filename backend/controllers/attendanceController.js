
const Attendance = require("../models/Attendance");
const CompanyHoliday = require("../models/CompanyHoliday");
const Leave = require("../models/Leave");

const DAILY_TARGET_MINUTES = 480;

// Get today's date in Indian Standard Time
const getISTDate = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const values = {};

    parts.forEach(part => {
        values[part.type] = part.value;
    });

    return `${values.year}-${values.month}-${values.day}`;
};

const isValidMonth = (month) => {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(month || "");
};

const getMonthDateRange = (month) => {
    const [year, monthNumber] = month.split("-").map(Number);

    const lastDay = new Date(
        Date.UTC(year, monthNumber, 0)
    ).getUTCDate();

    return {
        startDate: `${month}-01`,
        endDate: `${month}-${String(lastDay).padStart(2, "0")}`
    };
};

const isWeekend = (date) => {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    return weekday === 0 || weekday === 6;
};

// Convert old attendance records into session format.
// This preserves existing attendance history.
const normalizeSessions = (attendance) => {
    if (!attendance.sessions || attendance.sessions.length === 0) {
        if (attendance.checkIn) {
            attendance.sessions = [{
                checkIn: attendance.checkIn,
                checkOut: attendance.checkOut || null
            }];
        } else {
            attendance.sessions = [];
        }
    }
};

// Calculate total completed working minutes
const calculateWorkingMinutes = (sessions) => {
    let totalMilliseconds = 0;

    sessions.forEach(session => {
        if (session.checkIn && session.checkOut) {
            totalMilliseconds +=
                new Date(session.checkOut).getTime() -
                new Date(session.checkIn).getTime();
        }
    });

    return Math.floor(totalMilliseconds / 60000);
};

// Employee check-in
const checkIn = async (req, res) => {
    try {
        const employeeId = req.user.employeeId;
        const today = getISTDate();

        if (!employeeId) {
            return res.status(400).json({
                message: "Employee account is not linked."
            });
        }

        // Prevent weekend check-in
        if (isWeekend(today)) {
            return res.status(403).json({
                message: "Check-in is not allowed on Saturdays and Sundays."
            });
        }

        // Prevent company holiday check-in
        const companyHoliday = await CompanyHoliday.findOne({
            date: today
        });

        if (companyHoliday) {
            return res.status(403).json({
                message: `Today is a company holiday: ${companyHoliday.name}.`
            });
        }

        // Prevent check-in during approved leave
        const approvedLeave = await Leave.findOne({
            employeeId,
            status: "Approved",
            startDate: { $lte: today },
            endDate: { $gte: today }
        });

        if (approvedLeave) {
            return res.status(403).json({
                message: "Check-in is not allowed because you are on approved leave today."
            });
        }

        let attendance = await Attendance.findOne({
            employeeId,
            date: today
        });

        const checkInTime = new Date();

        // First check-in of the day
        if (!attendance) {
            attendance = await Attendance.create({
                employeeId,
                date: today,
                checkIn: checkInTime,
                checkOut: null,
                sessions: [{
                    checkIn: checkInTime,
                    checkOut: null
                }],
                totalWorkingMinutes: 0,
                status: "Present"
            });

            return res.status(201).json({
                message: "Check-in successful. Your working time has started.",
                attendance,
                dailyTargetMinutes: DAILY_TARGET_MINUTES
            });
        }

        // Support records created before session tracking
        normalizeSessions(attendance);

        const lastSession =
            attendance.sessions[attendance.sessions.length - 1];

        // Prevent another check-in while already working
        if (lastSession && !lastSession.checkOut) {
            return res.status(409).json({
                message: "You are already checked in. Please check out first."
            });
        }

        // Start another working session
        attendance.sessions.push({
            checkIn: checkInTime,
            checkOut: null
        });

        attendance.checkOut = null;

        // Preserve the first check-in
        if (!attendance.checkIn) {
            attendance.checkIn = checkInTime;
        }

        attendance.totalWorkingMinutes =
            calculateWorkingMinutes(attendance.sessions);

        await attendance.save();

        return res.status(200).json({
            message: "Check-in successful. Your working time has resumed.",
            attendance,
            dailyTargetMinutes: DAILY_TARGET_MINUTES
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Attendance record already exists. Please try again."
            });
        }

        return res.status(500).json({
            message: error.message
        });
    }
};

// Employee check-out
const checkOut = async (req, res) => {
    try {
        const employeeId = req.user.employeeId;
        const today = getISTDate();

        const attendance = await Attendance.findOne({
            employeeId,
            date: today
        });

        if (!attendance) {
            return res.status(400).json({
                message: "Please check in before checking out."
            });
        }

        // Support old attendance records
        normalizeSessions(attendance);

        const lastSession =
            attendance.sessions[attendance.sessions.length - 1];

        // No active session
        if (!lastSession || lastSession.checkOut) {
            return res.status(409).json({
                message: "You are not currently checked in."
            });
        }

        const checkOutTime = new Date();

        if (checkOutTime < new Date(lastSession.checkIn)) {
            return res.status(400).json({
                message: "Check-out time cannot be before check-in time."
            });
        }

        // Close the active session
        lastSession.checkOut = checkOutTime;

        // Update the latest check-out
        attendance.checkOut = checkOutTime;

        // Recalculate all completed working sessions
        attendance.totalWorkingMinutes =
            calculateWorkingMinutes(attendance.sessions);

        await attendance.save();

        return res.status(200).json({
            message: "Check-out successful. Your working session has ended.",
            attendance,
            dailyTargetMinutes: DAILY_TARGET_MINUTES
        });

    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

// Employee monthly attendance
const getMyMonthlyAttendance = async (req, res) => {
    try {
        const month = req.query.month;

        if (!isValidMonth(month)) {
            return res.status(400).json({
                message: "Please provide a valid month in YYYY-MM format."
            });
        }

        const { startDate, endDate } = getMonthDateRange(month);

        const attendance = await Attendance.find({
            employeeId: req.user.employeeId,
            date: {
                $gte: startDate,
                $lte: endDate
            }
        }).sort({ date: 1 });

        return res.status(200).json({
            month,
            totalRecords: attendance.length,
            dailyTargetMinutes: DAILY_TARGET_MINUTES,
            attendance
        });

    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

// Admin monthly attendance
const getAllAttendance = async (req, res) => {
    try {
        const month = req.query.month;

        if (!isValidMonth(month)) {
            return res.status(400).json({
                message: "Please provide a valid month in YYYY-MM format."
            });
        }

        const { startDate, endDate } = getMonthDateRange(month);

        const attendance = await Attendance.find({
            date: {
                $gte: startDate,
                $lte: endDate
            }
        })
            .populate("employeeId", "name email department")
            .sort({ date: 1 });

        return res.status(200).json({
            month,
            totalRecords: attendance.length,
            dailyTargetMinutes: DAILY_TARGET_MINUTES,
            attendance
        });

    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

module.exports = {
    checkIn,
    checkOut,
    getMyMonthlyAttendance,
    getAllAttendance
};
