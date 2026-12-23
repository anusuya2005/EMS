import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { startDate } from "../utils/startDate";
import { todayIso, niceDate, clock, hoursText, countDays } from "../utils/format";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const STATUS_CLASS = { Present: "present", Absent: "absent", "On leave": "on-leave" };

// one day can have many check-ins; older records have only one
const sessionsOf = (record) => (record?.sessions?.length ? record.sessions : record?.checkIn ? [record] : []);

// finished sessions, plus the running one when "now" is given
const minutesOf = (sessions, now) => sessions.reduce((total, { checkIn, checkOut }) => {
    const end = checkOut ? new Date(checkOut).getTime() : now;
    return end ? total + Math.max(0, Math.floor((end - new Date(checkIn).getTime()) / 60000)) : total;
}, 0);

// "1h 05m 09s", so you can see the clock running
const timerText = (sessions, now) => {
    const seconds = sessions.reduce((total, { checkIn, checkOut }) =>
        total + Math.max(0, Math.floor(((checkOut ? new Date(checkOut).getTime() : now) - new Date(checkIn).getTime()) / 1000)), 0);
    const two = (value) => String(value).padStart(2, "0");
    return `${Math.floor(seconds / 3600)}h ${two(Math.floor(seconds / 60) % 60)}m ${two(seconds % 60)}s`;
};

function EmployeeDashboard() {
    const token = localStorage.getItem("token");
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const sending = useRef(false);
    const [now, setNow] = useState(Date.now());
    const today = todayIso();
    const month = today.slice(0, 7);

    const load = useCallback(async () => {
        const get = async (path) => {
            const response = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
            const body = await response.json();
            if (!response.ok) throw new Error(body.message || "Unable to load your dashboard.");
            return body;
        };
        try {
            const [profile, attendance, holidays, leaves, tasks] = await Promise.all([
                get("/users/my-profile"),
                get(`/attendance/my-attendance?month=${month}`),
                get("/company-holidays"),
                get("/leave/my-requests"),
                get(`/timesheets/my?from=${month}-01&to=${month}-31`)
            ]);
            setData({
                profile,
                records: attendance.attendance || [],
                holidays: holidays.holidays || [],
                leaves: leaves.leaves || [],
                tasks: tasks.entries || []
            });
            setNow(Date.now());
        } catch (err) {
            setError(err.message);
        }
    }, [token, month]);

    useEffect(() => { load(); }, [load]);

    // keeps today's working time moving
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    const mark = async (action) => {
        // a fast double click must not send two requests
        if (sending.current) return;
        sending.current = true;
        setError("");
        setMessage("");
        setBusy(true);
        try {
            const response = await fetch(`${API}/attendance/${action}`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
            const body = await response.json();
            if (!response.ok) throw new Error(body.message || "Attendance action failed.");
            await load();
            setMessage(`You ${action === "check-in" ? "checked in" : "checked out"} at ${clock(Date.now())}.`);
        } catch (err) {
            setError(err.message);
        } finally {
            sending.current = false;
            setBusy(false);
        }
    };

    if (!data) {
        return (
            <div className="dash emp">
                {error ? <div className="emp-alert error">{error}</div> : <p className="dash-empty">Loading...</p>}
            </div>
        );
    }

    const { profile, records, holidays, leaves, tasks } = data;
    const recordOn = new Map(records.map((record) => [record.date.slice(0, 10), record]));
    const holidayDates = new Set(holidays.map((holiday) => holiday.date.slice(0, 10)));
    const joined = startDate(profile);

    // working days of this month so far: no weekends, holidays or days before joining
    const workingDays = [];
    for (let day = 1; day <= Number(today.slice(8)); day++) {
        const date = `${month}-${String(day).padStart(2, "0")}`;
        const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
        if (weekday !== 0 && weekday !== 6 && !holidayDates.has(date) && date >= joined) workingDays.push(date);
    }

    const todaySessions = sessionsOf(recordOn.get(today));
    const last = todaySessions.at(-1);
    const checkedIn = Boolean(last && !last.checkOut);

    const presentDates = records.filter((record) => sessionsOf(record).length).map((record) => record.date.slice(0, 10));
    const monthMinutes = records.reduce((sum, record) => sum + minutesOf(sessionsOf(record), record.date.slice(0, 10) === today ? now : 0), 0);

    const pending = leaves.filter((leave) => leave.status === "Pending").length;
    const approvedDays = leaves
        .filter((leave) => leave.status === "Approved" && leave.startDate.startsWith(today.slice(0, 4)))
        .reduce((sum, leave) => sum + countDays(leave.startDate, leave.endDate), 0);
    const onLeave = (date) => leaves.some((leave) =>
        leave.status === "Approved" && date >= leave.startDate.slice(0, 10) && date <= leave.endDate.slice(0, 10));

    const punch = checkedIn
        ? { style: "in", title: "Checked in", note: `Working since ${clock(last.checkIn)}` }
        : last
            ? { style: "out", title: "Checked out", note: `You checked out at ${clock(last.checkOut)}` }
            : { style: "idle", title: "Not checked in", note: "You have not started today" };
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    const holidayToday = holidays.find((holiday) => holiday.date.slice(0, 10) === today);
    const closed = weekday === 0 || weekday === 6 ? "It is the weekend, so check in is closed."
        : holidayToday ? `${holidayToday.name} is a holiday, so check in is closed.`
            : onLeave(today) ? "You are on approved leave today, so check in is closed." : "";
    const absent = workingDays.filter((date) => date < today && !presentDates.includes(date) && !onLeave(date)).length;

    const toggle = () => {
        if (!checkedIn) return mark("check-in");
        // ask first, so one wrong click does not end your day
        if (window.confirm(`Check out now? You have worked ${hoursText(minutesOf(todaySessions, now))} today.`)) mark("check-out");
    };

    // newest 7 days for the attendance table
    const rows = [...new Set([...workingDays, ...presentDates])].sort().reverse().slice(0, 7).map((date) => {
        const sessions = sessionsOf(recordOn.get(date));
        const status = sessions.length ? "Present" : onLeave(date) ? "On leave" : date === today ? "Not checked in" : "Absent";
        return {
            date,
            status,
            checkIn: sessions[0]?.checkIn,
            checkOut: sessions.at(-1)?.checkOut,
            worked: sessions.length ? hoursText(minutesOf(sessions, date === today ? now : 0)) : "—"
        };
    });

    const recentTasks = [...tasks].sort((a, b) => `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`)).slice(0, 5);
    const nextHolidays = holidays
        .filter((holiday) => holiday.date.slice(0, 10) >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 4);

    return (
        <div className="dash emp">
            <header className="dash-header">
                <div>
                    <h1>Dashboard</h1>
                    <p>
                        {[niceDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), profile.designation, profile.department].filter(Boolean).join(" · ")}
                    </p>
                </div>
            </header>

            {error && <div className="emp-alert error">{error}</div>}
            {message && <div className="emp-alert ok" role="status">{message}</div>}

            <section className={`punch ${punch.style}`} aria-label="Today's attendance">
                <div className="punch-status">
                    <span>Your status today</span>
                    <strong>{punch.title}</strong>
                    <small>{closed && !checkedIn ? closed : punch.note}</small>
                </div>
                <div><span>First check in</span><strong>{clock(todaySessions[0]?.checkIn)}</strong></div>
                <div><span>Last check out</span><strong>{checkedIn ? "—" : clock(last?.checkOut)}</strong></div>
                <div><span>Worked today</span><strong>{timerText(todaySessions, now)}</strong></div>
                <button type="button" className={`btn big ${checkedIn ? "stop" : ""}`} disabled={busy || (!checkedIn && Boolean(closed))} onClick={toggle}>
                    {busy ? "Please wait..." : checkedIn ? "Check out" : last ? "Check in again" : "Check in"}
                </button>
                {todaySessions.length > 1 && (
                    <p>
                        Today's sessions: {todaySessions.map((session) => `${clock(session.checkIn)} to ${session.checkOut ? clock(session.checkOut) : "now"}`).join("  •  ")}
                    </p>
                )}
            </section>

            <nav className="summary" aria-label="Your month at a glance">
                <Link to="/attendance-calendar">
                    <span>Days present</span>
                    <strong>{presentDates.length}</strong>
                    <small>of {workingDays.length} working days this month</small>
                </Link>
                <Link to="/attendance-calendar">
                    <span>Absent days</span>
                    <strong>{absent}</strong>
                    <small>before today, this month</small>
                </Link>
                <Link to="/attendance-calendar">
                    <span>Hours this month</span>
                    <strong>{hoursText(monthMinutes)}</strong>
                    <small>{hoursText(presentDates.length ? monthMinutes / presentDates.length : 0)} a day on average</small>
                </Link>
                <Link to="/my-leave">
                    <span>Pending leave</span>
                    <strong>{pending}</strong>
                    <small>{approvedDays} days approved this year</small>
                </Link>
            </nav>

            <div className="dash-grid">
                <div className="dash-main">
                    <section>
                        <div className="sec-head">
                            <h2>Attendance</h2>
                            <Link to="/attendance-calendar">View calendar</Link>
                        </div>
                        <table className="data">
                            <thead><tr><th>Date</th><th>Check in</th><th>Check out</th><th>Hours</th><th>Status</th></tr></thead>
                            <tbody>
                                {rows.map((row) => (
                                    <tr key={row.date}>
                                        <td data-label="Date">{row.date === today ? "Today" : niceDate(row.date, { weekday: "short", day: "numeric", month: "short" })}</td>
                                        <td data-label="Check in">{clock(row.checkIn)}</td>
                                        <td data-label="Check out">{clock(row.checkOut)}</td>
                                        <td data-label="Hours">{row.worked}</td>
                                        <td data-label="Status"><span className={`state ${STATUS_CLASS[row.status] || ""}`}>{row.status}</span></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {rows.length === 0 && <p className="dash-empty">No working days yet this month.</p>}
                    </section>

                    <section>
                        <div className="sec-head">
                            <h2>Recent tasks</h2>
                            <Link to="/my-timesheet">Add task</Link>
                        </div>
                        {recentTasks.length === 0 ? <p className="dash-empty">No tasks added this month.</p> : (
                            <table className="data">
                                <thead><tr><th>Date</th><th>Task</th><th>Project</th><th className="num">Hours</th></tr></thead>
                                <tbody>
                                    {recentTasks.map((task) => (
                                        <tr key={task._id}>
                                            <td data-label="Date">{niceDate(task.date)}</td>
                                            <td data-label="Task">{task.task}</td>
                                            <td data-label="Project">{task.project || "—"}</td>
                                            <td data-label="Hours" className="num">{task.hours}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </section>
                </div>

                <aside className="dash-side">
                    <section>
                        <div className="sec-head">
                            <h2>Leave requests</h2>
                            <Link to="/my-leave">Apply</Link>
                        </div>
                        {leaves.length === 0 ? <p className="dash-empty">You have not asked for leave.</p> : (
                            <ul className="todo">
                                {leaves.slice(0, 3).map((leave) => (
                                    <li key={leave._id}>
                                        <div>
                                            <strong>{leave.leaveType} leave</strong>
                                            <small>{niceDate(leave.startDate)}{leave.endDate !== leave.startDate && ` – ${niceDate(leave.endDate)}`}</small>
                                        </div>
                                        <span className={`state ${leave.status.toLowerCase()}`}>{leave.status}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section>
                        <div className="sec-head"><h2>Upcoming holidays</h2></div>
                        {nextHolidays.length === 0 ? <p className="dash-empty">None added yet.</p> : (
                            <ul className="holidays">
                                {nextHolidays.map((holiday) => (
                                    <li key={holiday._id || holiday.date}>
                                        <time>{niceDate(holiday.date)}</time>
                                        <div>
                                            <strong>{holiday.name}</strong>
                                            <small>{niceDate(holiday.date, { weekday: "long" })}</small>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </aside>
            </div>
        </div>
    );
}

export default EmployeeDashboard;
