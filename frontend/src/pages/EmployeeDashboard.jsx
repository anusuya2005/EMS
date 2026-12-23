
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const DAILY_TARGET_MINUTES = 480;

function EmployeeDashboard() {
    const [profile, setProfile] = useState(null);
    const [attendance, setAttendance] = useState([]);
    const [holidays, setHolidays] = useState([]);

    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [currentTime, setCurrentTime] = useState(Date.now());

    const token = localStorage.getItem("token");

    function getToday() {
        return new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date());
    }

    function formatTime(value) {
        if (!value) return "-";

        return new Date(value).toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    }

    function formatWorkingTime(minutes) {
        if (minutes == null || !Number.isFinite(minutes)) {
            return "-";
        }

        const safeMinutes = Math.max(0, Math.floor(minutes));
        const hours = Math.floor(safeMinutes / 60);
        const remainingMinutes = safeMinutes % 60;

        return `${hours}h ${remainingMinutes}m`;
    }

    function getSessions(record) {
        if (!record) return [];

        if (
            Array.isArray(record.sessions) &&
            record.sessions.length > 0
        ) {
            return record.sessions;
        }

        // Support older attendance records
        if (record.checkIn) {
            return [{
                checkIn: record.checkIn,
                checkOut: record.checkOut || null
            }];
        }

        return [];
    }

    function calculateCompletedMinutes(sessions) {
        return sessions.reduce((total, session) => {
            if (!session.checkIn || !session.checkOut) {
                return total;
            }

            const start = new Date(session.checkIn).getTime();
            const end = new Date(session.checkOut).getTime();

            if (end > start) {
                return total + Math.floor((end - start) / 60000);
            }

            return total;
        }, 0);
    }

    async function fetchDashboardData() {
        const headers = {
            Authorization: `Bearer ${token}`
        };

        const today = getToday();
        const month = today.slice(0, 7);

        const [
            profileResponse,
            attendanceResponse,
            holidayResponse
        ] = await Promise.all([
            fetch(`${API}/users/my-profile`, { headers }),
            fetch(`${API}/attendance/my-attendance?month=${month}`, { headers }),
            fetch(`${API}/company-holidays`, { headers })
        ]);

        if (
            !profileResponse.ok ||
            !attendanceResponse.ok ||
            !holidayResponse.ok
        ) {
            throw new Error("Unable to load dashboard information.");
        }

        const [
            profileData,
            attendanceData,
            holidayData
        ] = await Promise.all([
            profileResponse.json(),
            attendanceResponse.json(),
            holidayResponse.json()
        ]);

        setProfile(
            profileData.employee ||
            profileData.profile ||
            profileData
        );

        setAttendance(attendanceData.attendance || []);
        setHolidays(holidayData.holidays || []);
    }

    useEffect(() => {
        let active = true;

        async function loadDashboard() {
            try {
                setLoading(true);
                setError("");

                await fetchDashboardData();
            } catch (err) {
                if (active) {
                    setError(err.message || "Unable to load dashboard.");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadDashboard();

        return () => {
            active = false;
        };
    }, []);

    // Update the live timer every second
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(Date.now());
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    const today = getToday();

    const todayRecord = attendance.find(
        record => record.date?.slice(0, 10) === today
    );

    const todaySessions = getSessions(todayRecord);

    const lastSession =
        todaySessions.length > 0
            ? todaySessions[todaySessions.length - 1]
            : null;

    const isCurrentlyCheckedIn = Boolean(
        lastSession && !lastSession.checkOut
    );

    const todayDay = new Date(`${today}T00:00:00Z`).getUTCDay();
    const isWeekend = todayDay === 0 || todayDay === 6;

    const todayHoliday = holidays.find(
        holiday => holiday.date?.slice(0, 10) === today
    );

    const isNonWorkingDay = isWeekend || Boolean(todayHoliday);


    // Completed sessions plus the currently active session
    const completedTodayMinutes =
        calculateCompletedMinutes(todaySessions);

    const activeSessionMinutes = isCurrentlyCheckedIn
        ? Math.max(
            0,
            (
                currentTime -
                new Date(lastSession.checkIn).getTime()
            ) / 60000
        )
        : 0;

    const todayWorkingMinutes =
        completedTodayMinutes + activeSessionMinutes;

    const targetProgress = Math.min(
        100,
        (todayWorkingMinutes / DAILY_TARGET_MINUTES) * 100
    );

    const monthMinutes = attendance.reduce((total, record) => total + calculateCompletedMinutes(getSessions(record)), 0);
    const daysPresent = attendance.filter(record => record.checkIn || getSessions(record).length > 0).length;
    const upcomingHolidays = [...holidays]
        .filter(holiday => holiday.date?.slice(0, 10) >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3);

    async function handleAttendanceAction(action) {
        try {
            setActionLoading(true);
            setError("");
            setMessage("");

            const response = await fetch(
                `${API}/attendance/${action}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Attendance action failed."
                );
            }

            setMessage(
                action === "check-in"
                    ? "Checked in."
                    : "Checked out."
            );

            await fetchDashboardData();
            setCurrentTime(Date.now());

        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setActionLoading(false);
        }
    }

    if (loading) {
        return (
            <div className="employee-dashboard-loading">
                <div className="employee-dashboard-spinner"></div>
                <p>Loading…</p>
            </div>
        );
    }

    if (error && !profile) {
        return (
            <div className="employee-dashboard-error">
                <h2>Unable to load dashboard</h2>
                <p>{error}</p>
                <button onClick={() => window.location.reload()}>
                    Try again
                </button>
            </div>
        );
    }

    const firstName = (profile?.name || "there").split(" ")[0];
    const shortDay = (date) => new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

    let statusText = "You have not checked in today";
    if (isCurrentlyCheckedIn) statusText = `Checked in at ${formatTime(lastSession.checkIn)}`;
    else if (lastSession) statusText = `Checked out at ${formatTime(lastSession.checkOut)}`;

    return (
        <div className="emp-page">
            <div className="emp-head">
                <h1>Hello, {firstName}</h1>
                <span>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</span>
            </div>

            {error && <div className="emp-alert error">{error}</div>}
            {message && <div className="emp-alert ok">{message}</div>}

            <section className="emp-card">
                <div className="emp-today">
                    <div>
                        <p className="emp-muted">{statusText}</p>
                        <p className="emp-big">{formatWorkingTime(todayWorkingMinutes)}</p>
                        <p className="emp-muted">worked today, out of 8 hours</p>
                    </div>
                    <button type="button" className={`emp-btn big ${isCurrentlyCheckedIn ? "" : "primary"}`} disabled={actionLoading}
                        onClick={() => handleAttendanceAction(isCurrentlyCheckedIn ? "check-out" : "check-in")}>
                        {actionLoading ? "Please wait..." : isCurrentlyCheckedIn ? "Check out" : "Check in"}
                    </button>
                </div>
                <div className="emp-progress"><div style={{ width: `${targetProgress}%` }} /></div>
                {todaySessions.length > 1 && (
                    <p className="emp-muted">
                        {todaySessions.map(session => `${formatTime(session.checkIn)} to ${session.checkOut ? formatTime(session.checkOut) : "now"}`).join("  •  ")}
                    </p>
                )}
                {(todayHoliday || isWeekend) && (
                    <p className="emp-muted">Today is {todayHoliday ? `a holiday: ${todayHoliday.name}` : "a weekend"}.</p>
                )}
            </section>

            <div className="emp-two">
                <section className="emp-card">
                    <h2>This month</h2>
                    <div className="emp-line"><span>Days present</span><strong>{daysPresent}</strong></div>
                    <div className="emp-line"><span>Hours worked</span><strong>{formatWorkingTime(monthMinutes)}</strong></div>
                    <Link to="/attendance-calendar">Open calendar</Link>
                </section>
                <section className="emp-card">
                    <h2>Next holidays</h2>
                    {upcomingHolidays.length === 0 ? <p className="emp-muted">None added yet.</p> : upcomingHolidays.map(holiday => (
                        <div className="emp-line" key={holiday._id || holiday.date}><span>{holiday.name}</span><strong>{shortDay(holiday.date)}</strong></div>
                    ))}
                </section>
            </div>
        </div>
    );
}

export default EmployeeDashboard;
