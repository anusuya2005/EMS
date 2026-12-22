
import { useEffect, useMemo, useState } from "react";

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

    function formatDate(value) {
        if (!value) return "-";

        const date = value.slice(0, 10);
        const [year, month, day] = date.split("-");

        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        ).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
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

    // Allow another Check-In after the previous session is completed
    const canCheckIn = !isCurrentlyCheckedIn;
    const canCheckOut = isCurrentlyCheckedIn;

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

    const sortedAttendance = useMemo(() => {
        return [...attendance].sort((a, b) =>
            (b.date || "").localeCompare(a.date || "")
        );
    }, [attendance]);

    const totalWorkingMinutes = attendance.reduce(
        (total, record) => {
            const sessions = getSessions(record);
            return total + calculateCompletedMinutes(sessions);
        },
        0
    );

    const completedDays = attendance.filter(
        record => record.checkIn || getSessions(record).length > 0
    ).length;

    const recentAttendance = sortedAttendance.slice(0, 7);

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

    const employeeName = profile?.name || "Employee";
    const firstName = employeeName.split(" ")[0];

    const initials = employeeName
        .split(" ")
        .filter(Boolean)
        .map(part => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

    const firstSession = todaySessions[0];
    const latestSession = lastSession;

    return (
        <div className="employee-dashboard">

            {/* PAGE HEADING */}

            <div className="employee-dashboard-heading">
                <div>
                    <h1>Home</h1>
                </div>

                <div className="employee-dashboard-date">
                    <span>Today</span>
                    <strong>
                        {new Date(`${today}T00:00:00`).toLocaleDateString(
                            "en-IN",
                            {
                                day: "2-digit",
                                month: "long",
                                year: "numeric"
                            }
                        )}
                    </strong>
                </div>
            </div>

            {/* WELCOME BANNER */}

            {/* MESSAGES */}

            {error && (
                <div className="employee-dashboard-alert employee-alert-error">
                    <span>!</span>
                    {error}
                </div>
            )}

            {message && (
                <div className="employee-dashboard-alert employee-alert-success">
                    <span>✓</span>
                    {message}
                </div>
            )}

            {/* SUMMARY CARDS */}

            {/* MAIN CONTENT GRID */}

            <div className="employee-dashboard-main-grid">

                {/* ATTENDANCE */}

                <section className="employee-dashboard-panel employee-today-panel">

                    <div className="employee-panel-heading">
                        <div>
                            <h2>Today's Attendance</h2>
                        </div>

                    </div>

                    {isNonWorkingDay ? (
                        <div className="employee-holiday-message">
                            <div className="employee-holiday-symbol">★</div>
                            <h3>
                                {todayHoliday
                                    ? todayHoliday.name
                                    : "Weekend"}
                            </h3>
                            <p>
                                {todayHoliday
                                    ? "Today is a company holiday. Attendance is unavailable."
                                    : "Today is a weekend holiday. Attendance is unavailable."}
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="employee-attendance-time-grid">

                                <div className="employee-time-card">
                                    <span className="employee-time-label">
                                        FIRST CHECK IN
                                    </span>

                                    <strong>
                                        {formatTime(firstSession?.checkIn)}
                                    </strong>

                                    <span className="employee-time-description">
                                        Start of your workday
                                    </span>
                                </div>

                                <div className="employee-time-card">
                                    <span className="employee-time-label">
                                        LATEST CHECK OUT
                                    </span>

                                    <strong>
                                        {formatTime(latestSession?.checkOut)}
                                    </strong>

                                    <span className="employee-time-description">
                                        Last completed session
                                    </span>
                                </div>

                            </div>

                            {/* LIVE WORKING TIMER */}

                            <div className="employee-working-hours">
                                <div>
                                    <span>
                                        {isCurrentlyCheckedIn
                                            ? "Current working time"
                                            : "Total working time"}
                                    </span>

                                    <strong>
                                        {formatWorkingTime(todayWorkingMinutes)}
                                    </strong>
                                </div>

                                <span>
                                    {isCurrentlyCheckedIn
                                        ? "● Timer running"
                                        : "Timer paused"}
                                </span>
                            </div>

                            {/* DAILY TARGET */}

                            <div style={{
                                marginTop: "22px",
                                marginBottom: "22px"
                            }}>
                                <div style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    marginBottom: "10px",
                                    gap: "12px"
                                }}>
                                    <strong>Daily working target</strong>
                                    <span>
                                        {Math.round(targetProgress)}% of 8 hours
                                    </span>
                                </div>

                                <div style={{
                                    height: "10px",
                                    width: "100%",
                                    background: "#e8edf3",
                                    borderRadius: "20px",
                                    overflow: "hidden"
                                }}>
                                    <div style={{
                                        height: "100%",
                                        width: `${targetProgress}%`,
                                        background: "var(--accent)",
                                        borderRadius: "20px",
                                        transition: "width 0.3s ease"
                                    }} />
                                </div>

                                <p style={{
                                    marginTop: "8px",
                                    fontSize: "13px",
                                    color: "#64748b"
                                }}>
                                    {todayWorkingMinutes >= DAILY_TARGET_MINUTES
                                        ? "Daily working target completed."
                                        : `${formatWorkingTime(
                                            DAILY_TARGET_MINUTES - todayWorkingMinutes
                                        )} remaining to reach your daily target.`}
                                </p>
                            </div>

                            {/* CHECK IN / CHECK OUT BUTTONS */}

                            <div className="employee-attendance-actions">

                                <button
                                    type="button"
                                    className="employee-checkin-button"
                                    onClick={() => handleAttendanceAction("check-in")}
                                    disabled={actionLoading || !canCheckIn}
                                >
                                    {actionLoading && canCheckIn
                                        ? "Processing..."
                                        : "Check In"}
                                </button>

                                <button
                                    type="button"
                                    className="employee-checkout-button"
                                    onClick={() => handleAttendanceAction("check-out")}
                                    disabled={actionLoading || !canCheckOut}
                                >
                                    {actionLoading && canCheckOut
                                        ? "Processing..."
                                        : "Check Out"}
                                </button>

                            </div>

                            {/* SESSION HISTORY */}

                            <div style={{ marginTop: "28px" }}>
                                <h3 style={{
                                    fontSize: "16px",
                                    marginBottom: "14px"
                                }}>
                                    Today's Session History
                                </h3>

                                {todaySessions.length === 0 ? (
                                    <p style={{
                                        color: "#64748b",
                                        fontSize: "14px"
                                    }}>
                                        No working sessions recorded today.
                                    </p>
                                ) : (
                                    <div style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "10px"
                                    }}>
                                        {todaySessions.map((session, index) => {
                                            const isActive = !session.checkOut;

                                            const sessionMinutes =
                                                session.checkIn && session.checkOut
                                                    ? Math.max(
                                                        0,
                                                        (
                                                            new Date(session.checkOut).getTime() -
                                                            new Date(session.checkIn).getTime()
                                                        ) / 60000
                                                    )
                                                    : isActive
                                                        ? Math.max(
                                                            0,
                                                            (
                                                                currentTime -
                                                                new Date(session.checkIn).getTime()
                                                            ) / 60000
                                                        )
                                                        : 0;

                                            return (
                                                <div
                                                    key={index}
                                                    style={{
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        alignItems: "center",
                                                        padding: "13px 15px",
                                                        border: "1px solid #e2e8f0",
                                                        borderRadius: "9px",
                                                        gap: "12px",
                                                        flexWrap: "wrap"
                                                    }}
                                                >
                                                    <div>
                                                        <strong style={{
                                                            display: "block",
                                                            fontSize: "14px"
                                                        }}>
                                                            Session {index + 1}
                                                        </strong>

                                                        <span style={{
                                                            fontSize: "13px",
                                                            color: "#64748b"
                                                        }}>
                                                            {formatTime(session.checkIn)}
                                                            {" - "}
                                                            {session.checkOut
                                                                ? formatTime(session.checkOut)
                                                                : "In progress"}
                                                        </span>
                                                    </div>

                                                    <div style={{
                                                        textAlign: "right"
                                                    }}>
                                                        <strong style={{
                                                            display: "block",
                                                            fontSize: "14px"
                                                        }}>
                                                            {formatWorkingTime(sessionMinutes)}
                                                        </strong>

                                                        <span style={{
                                                            fontSize: "12px",
                                                            color: isActive ? "#16a34a" : "#64748b"
                                                        }}>
                                                            {isActive ? "Active" : "Completed"}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {todaySessions.length > 0 && !isCurrentlyCheckedIn && (
                                <p className="employee-attendance-complete">
                                    Checked out. Check in again if you resume work.
                                </p>
                            )}
                        </>
                    )}
                </section>

                {/* PROFILE */}

                <section className="employee-dashboard-panel employee-profile-panel">

                    <div className="employee-panel-heading">
                        <div>
                            <h2>My Profile</h2>
                        </div>
                    </div>

                    <div className="employee-profile-header">
                        <div className="employee-profile-avatar">
                            {initials || "E"}
                        </div>

                        <div>
                            <h3>{profile?.name || "-"}</h3>
                            <p>
                                {profile?.position ||
                                    profile?.designation ||
                                    "Employee"}
                            </p>
                        </div>
                    </div>

                    <div className="employee-profile-details">
                        <div>
                            <span>Email address</span>
                            <strong>{profile?.email || "-"}</strong>
                        </div>

                        <div>
                            <span>Department</span>
                            <strong>{profile?.department || "-"}</strong>
                        </div>

                        <div>
                            <span>Designation</span>
                            <strong>
                                {profile?.position ||
                                    profile?.designation ||
                                    "-"}
                            </strong>
                        </div>

                        <div>
                            <span>Phone number</span>
                            <strong>{profile?.phone || "-"}</strong>
                        </div>
                    </div>
                </section>
            </div>

            {/* BOTTOM GRID */}

            <div className="employee-dashboard-bottom-grid">

                {/* ATTENDANCE HISTORY */}

                <section className="employee-dashboard-panel employee-history-panel">

                    <div className="employee-panel-heading">
                        <div>
                            <h2>Attendance this month</h2>
                        </div>

                        <span className="employee-record-count">
                            {attendance.length} records
                        </span>
                    </div>

                    {recentAttendance.length === 0 ? (
                        <div className="employee-empty-state">
                            <span>◷</span>
                            <h3>No attendance records yet</h3>
                            <p>Your attendance history will appear here.</p>
                        </div>
                    ) : (
                        <div className="employee-history-table-wrapper">
                            <table className="employee-history-table">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Sessions</th>
                                        <th>First Check In</th>
                                        <th>Last Check Out</th>
                                        <th>Working Time</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {recentAttendance.map((record, index) => {
                                        const sessions = getSessions(record);

                                        const isToday =
                                            record.date?.slice(0, 10) === today;

                                        const active = Boolean(
                                            isToday &&
                                            sessions.length > 0 &&
                                            !sessions[sessions.length - 1].checkOut
                                        );

                                        const firstCheckIn = sessions[0]?.checkIn;

                                        const lastCompletedSession =
                                            [...sessions]
                                                .reverse()
                                                .find(session => session.checkOut);

                                        // Calculate live working time for today's active record.
                                        // Previous dates use their saved working time.
                                        const recentWorkingMinutes = active
                                            ? calculateCompletedMinutes(sessions) +
                                                Math.max(
                                                    0,
                                                    (
                                                        currentTime -
                                                        new Date(
                                                            sessions[sessions.length - 1].checkIn
                                                        ).getTime()
                                                    ) / 60000
                                                )
                                            : record.totalWorkingMinutes ?? 0;

                                        return (
                                            <tr key={record._id || index}>
                                                <td className="employee-history-date">
                                                    {formatDate(record.date)}
                                                </td>

                                                <td>
                                                    {sessions.length}
                                                </td>

                                                <td>
                                                    {formatTime(firstCheckIn)}
                                                </td>

                                                <td>
                                                    {formatTime(
                                                        lastCompletedSession?.checkOut
                                                    )}
                                                </td>

                                                <td>
                                                    <strong>
                                                        {formatWorkingTime(
                                                            recentWorkingMinutes
                                                        )}
                                                    </strong>

                                                    {active && (
                                                        <span style={{
                                                            display: "block",
                                                            fontSize: "11px",
                                                            color: "#16a34a",
                                                            marginTop: "3px"
                                                        }}>
                                                            Updating live
                                                        </span>
                                                    )}
                                                </td>

                                                <td>
                                                    <span className={`employee-history-status ${
                                                        active
                                                            ? "status-in-progress"
                                                            : sessions.length > 0
                                                                ? "status-completed"
                                                                : "status-pending"
                                                    }`}>
                                                        {active
                                                            ? "In progress"
                                                            : sessions.length > 0
                                                                ? "Completed"
                                                                : "Pending"}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                {/* HOLIDAYS */}

                <section className="employee-dashboard-panel employee-holidays-panel">

                    <div className="employee-panel-heading">
                        <div>
                            <h2>Upcoming Holidays</h2>
                        </div>
                    </div>

                    {upcomingHolidays.length === 0 ? (
                        <div className="employee-empty-state employee-holiday-empty">
                            <span>▣</span>
                            <p>No upcoming holidays listed.</p>
                        </div>
                    ) : (
                        <div className="employee-holiday-list">
                            {upcomingHolidays.map((holiday, index) => (
                                <div
                                    className="employee-holiday-item"
                                    key={holiday._id || index}
                                >
                                    <div className="employee-holiday-date">
                                        <strong>
                                            {new Date(
                                                `${holiday.date.slice(0, 10)}T00:00:00`
                                            ).getDate()}
                                        </strong>

                                        <span>
                                            {new Date(
                                                `${holiday.date.slice(0, 10)}T00:00:00`
                                            ).toLocaleDateString("en-IN", {
                                                month: "short"
                                            })}
                                        </span>
                                    </div>

                                    <div className="employee-holiday-info">
                                        <strong>{holiday.name}</strong>
                                        <span>
                                            {formatDate(holiday.date)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>

        </div>
    );
}

export default EmployeeDashboard;
