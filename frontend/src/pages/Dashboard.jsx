import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { startDate } from "../utils/startDate";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// ---------- small helpers ----------
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });
const idOf = (value) => (value && typeof value === "object" ? value._id : value);
const dayText = (date) => date.toISOString().slice(0, 10);
const addDays = (day, amount) => {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + amount);
    return dayText(date);
};
const weekDayOf = (day) => new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
const format = (value, options) =>
    value ? new Date(value).toLocaleDateString("en-IN", options) : "";
const shortDate = (value) => format(value, { day: "numeric", month: "short" });
const clockTime = (value) =>
    value ? new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }) : "—";
const round = (value) => Math.round(value * 100) / 100;
const initials = (name = "") => name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
// The same name always gets the same soft colour
const tint = (name = "") => `av-${[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 5}`;

const Person = ({ employee }) => (
    <span className="person">
        <span className={`person-mark ${tint(employee.name)}`}>{initials(employee.name)}</span>
        <Link to={`/employees/${employee._id}`}>{employee.name}</Link>
    </span>
);

function Dashboard() {
    // Today's date in India, like 2026-12-22
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [version, setVersion] = useState(0); // change this number to load the data again
    const [asking, setAsking] = useState(null); // the leave waiting for a "yes"
    const [notice, setNotice] = useState("");

    useEffect(() => {
        const get = async (path) => {
            const response = await fetch(`${API}${path}`, { headers: authHeaders() });
            if (!response.ok) throw new Error("Could not load the dashboard. Please refresh the page.");
            return response.json();
        };

        Promise.all([
            get("/employees"),
            get(`/attendance/admin?month=${today.slice(0, 7)}`),
            get("/leave/admin"),
            get("/users/admin/onboarding"),
            get("/company-holidays"),
            get(`/timesheets/admin?from=${addDays(today, -21)}`) // only the last three weeks
        ])
            .then(([employees, attendance, leave, onboarding, holidays, timesheets]) => {
                setData({
                    employees,
                    attendance: attendance.attendance || [],
                    leaves: leave.leaves || [],
                    applications: onboarding.employees || [],
                    holidays: holidays.holidays || [],
                    entries: timesheets.entries || []
                });
            })
            .catch((err) => setError(err.message));
    }, [today, version]);

    // Approve or reject a leave request without leaving the dashboard
    const reviewLeave = async ({ id, status }) => {
        setAsking(null);
        try {
            const response = await fetch(`${API}/leave/${id}/status`, {
                method: "PATCH",
                headers: { ...authHeaders(), "Content-Type": "application/json" },
                body: JSON.stringify({ status })
            });
            const body = await response.json();
            if (!response.ok) throw new Error(body.message || "Could not update the request.");
            setNotice(`Leave ${status.toLowerCase()}.`);
        } catch (err) {
            setNotice(err.message);
        }
        setVersion((number) => number + 1);
    };

    if (error) return <div className="dash"><p>{error}</p></div>;
    if (!data) return <div className="dash"><p>Loading…</p></div>;

    const { employees, attendance, leaves, applications, holidays, entries } = data;

    // ---------- working days ----------
    const holidayOn = (day) => holidays.find((holiday) => holiday.date?.slice(0, 10) === day);
    const isDayOff = (day) => weekDayOf(day) === 0 || weekDayOf(day) === 6 || Boolean(holidayOn(day));
    const dayOff = holidayOn(today)?.name || (isDayOff(today) ? "Weekend" : "");
    let lastWorkDay = addDays(today, -1);
    while (isDayOff(lastWorkDay)) lastWorkDay = addDays(lastWorkDay, -1);

    // ---------- where is everyone today? ----------
    const leaveOn = (employee, day) =>
        leaves.find((leave) =>
            leave.status === "Approved" && idOf(leave.employeeId) === employee._id &&
            leave.startDate.slice(0, 10) <= day && leave.endDate.slice(0, 10) >= day);

    const order = { Present: 0, "On leave": 1, "Not checked in": 2, "Day off": 2 };
    const rows = employees
        .map((employee) => {
            const record = attendance.find((item) =>
                item.date?.slice(0, 10) === today && idOf(item.employeeId) === employee._id && item.status === "Present");
            const status = record ? "Present" : leaveOn(employee, today) ? "On leave" : dayOff ? "Day off" : "Not checked in";
            return { employee, record, status };
        })
        .sort((a, b) => order[a.status] - order[b.status]);
    const count = (status) => rows.filter((row) => row.status === status).length;
    const onLeaveNames = rows.filter((row) => row.status === "On leave").map((row) => row.employee.name);

    // ---------- timesheets ----------
    const monday = addDays(today, -((weekDayOf(today) + 6) % 7));
    const hoursBetween = (from, to) =>
        round(entries.filter((entry) => entry.date >= from && entry.date <= to).reduce((total, entry) => total + entry.hours, 0));
    const weekTotal = hoursBetween(monday, addDays(monday, 6));
    const lastWeekTotal = hoursBetween(addDays(monday, -7), addDays(monday, -1));

    // Who worked on the last working day but has not filled in a timesheet?
    const approved = (employee) => !employee.onboardingStatus || employee.onboardingStatus === "Approved";
    const missing = employees.filter((employee) =>
        approved(employee) &&
        startDate(employee) <= lastWorkDay &&
        !leaveOn(employee, lastWorkDay) &&
        !entries.some((entry) => entry.employeeId === employee._id && entry.date === lastWorkDay));

    // ---------- things the admin has to do ----------
    const pendingLeaves = leaves.filter((leave) => leave.status === "Pending");
    const tasks = [
        ...pendingLeaves.map((leave) => ({
            key: leave._id,
            leaveId: leave._id,
            title: `${leave.employeeId?.name || "Unknown"} asked for ${leave.leaveType.toLowerCase()} leave`,
            detail: `${shortDate(leave.startDate)} to ${shortDate(leave.endDate)}${leave.reason ? ` · ${leave.reason}` : ""}`
        })),
        ...applications.filter((item) => item.onboardingStatus === "Submitted").map((item) => ({
            key: item._id,
            title: `${item.name} sent onboarding details`,
            detail: `Sent ${shortDate(item.onboardingSubmittedAt)}`,
            to: "/admin-onboarding", action: "Review"
        })),
        ...employees.filter((item) => approved(item) && (!item.department || !Number(item.salary))).map((item) => ({
            key: `missing-${item._id}`,
            title: `${item.name}'s record is incomplete`,
            detail: [!item.department && "No department", !Number(item.salary) && "No salary"].filter(Boolean).join(", "),
            to: `/employees/${item._id}`, action: "Open"
        }))
    ];

    // ---------- small lists ----------
    const onboardingCount = employees.filter((employee) => !approved(employee)).length;
    const departments = {};
    employees.forEach((employee) => {
        const name = employee.department?.trim() || "Not assigned";
        departments[name] = (departments[name] || 0) + 1;
    });
    const upcoming = holidays
        .filter((holiday) => holiday.date?.slice(0, 10) >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3);

    return (
        <div className="dash">
            <header className="dash-header">
                <div>
                    <h1>Dashboard</h1>
                    <p>
                        {format(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                        {dayOff && ` · ${dayOff}`}
                    </p>
                </div>
                <Link to="/add-employee" className="btn">Add employee</Link>
            </header>

            {/* Four numbers; each one opens its page */}
            <nav className="summary" aria-label="Today at a glance">
                <Link to="/employees">
                    <span>Employees</span>
                    <strong>{employees.length}</strong>
                    <small>{onboardingCount ? `${onboardingCount} still onboarding` : "All onboarded"}</small>
                </Link>
                <Link to="/admin-attendance">
                    <span>Present today</span>
                    <strong>{count("Present")}</strong>
                    <small>{dayOff ? "Day off" : `${count("Not checked in")} not checked in`}</small>
                </Link>
                <Link to="/admin-leaves">
                    <span>On leave today</span>
                    <strong>{onLeaveNames.length}</strong>
                    <small>{onLeaveNames.length ? onLeaveNames.slice(0, 2).join(", ") : "No one"}</small>
                </Link>
                <Link to="/admin-timesheets">
                    <span>Hours this week</span>
                    <strong>{weekTotal}</strong>
                    <small>{lastWeekTotal} last week</small>
                </Link>
            </nav>

            <div className="dash-grid">
                <div className="dash-main">
                    <section>
                        <div className="sec-head">
                            <h2>Needs your action {tasks.length > 0 && <span>{tasks.length}</span>}</h2>
                        </div>
                        {notice && <p className="dash-notice" role="status">{notice}</p>}
                        {tasks.length === 0 ? <p className="dash-empty">Nothing is waiting for you.</p> : (
                            <ul className="todo">
                                {tasks.slice(0, 6).map((task) => (
                                    <li key={task.key}>
                                        <div><strong>{task.title}</strong><small>{task.detail}</small></div>
                                        {!task.leaveId ? <Link to={task.to}>{task.action}</Link>
                                            : asking?.id === task.leaveId ? (
                                                // second click, so nothing is approved by mistake
                                                <span className="todo-buttons">
                                                    <button type="button" className="yes" onClick={() => reviewLeave(asking)}>
                                                        Confirm {asking.status === "Approved" ? "approve" : "reject"}
                                                    </button>
                                                    <button type="button" onClick={() => setAsking(null)}>Cancel</button>
                                                </span>
                                            ) : (
                                                <span className="todo-buttons">
                                                    <button type="button" className="yes" onClick={() => setAsking({ id: task.leaveId, status: "Approved" })}>Approve</button>
                                                    <button type="button" onClick={() => setAsking({ id: task.leaveId, status: "Rejected" })}>Reject</button>
                                                </span>
                                            )}
                                    </li>
                                ))}
                            </ul>
                        )}
                        {tasks.length > 6 && <p className="dash-empty">And {tasks.length - 6} more.</p>}
                    </section>

                    <section>
                        <div className="sec-head">
                            <h2>Today's attendance</h2>
                            <Link to="/admin-attendance">View records</Link>
                        </div>
                        <table className="dash-table">
                            <thead>
                                <tr><th>Employee</th><th>In</th><th>Out</th><th>Status</th></tr>
                            </thead>
                            <tbody>
                                {rows.slice(0, 5).map(({ employee, record, status }) => (
                                    <tr key={employee._id}>
                                        <td><Person employee={employee} /></td>
                                        <td>{clockTime(record?.sessions?.[0]?.checkIn || record?.checkIn)}</td>
                                        <td>{clockTime(record?.checkOut)}</td>
                                        <td><span className={`state ${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span></td>
                                    </tr>
                                ))}
                                {rows.length === 0 && <tr><td colSpan="4">No employees yet.</td></tr>}
                            </tbody>
                        </table>
                        {rows.length > 5 && <p className="dash-more">{rows.length - 5} more in <Link to="/admin-attendance">attendance records</Link></p>}
                    </section>
                </div>

                <aside className="dash-side">
                    <section>
                        <div className="sec-head">
                            <h2>Missing timesheets {missing.length > 0 && <span>{missing.length}</span>}</h2>
                            <Link to="/admin-timesheets">All entries</Link>
                        </div>
                        <p className="dash-empty">For {format(lastWorkDay, { weekday: "long", day: "numeric", month: "short" })}</p>
                        {missing.length === 0 ? <p className="dash-empty">Everyone has filled it in.</p> : (
                            <ul className="holidays">
                                {missing.slice(0, 5).map((employee) => (
                                    <li key={employee._id}><Person employee={employee} /></li>
                                ))}
                            </ul>
                        )}
                        {missing.length > 5 && <p className="dash-empty">And {missing.length - 5} more.</p>}
                    </section>

                    <section>
                        <div className="sec-head"><h2>Upcoming holidays</h2><Link to="/company-holidays">Manage</Link></div>
                        {upcoming.length === 0 ? <p className="dash-empty">None added.</p> : (
                            <ul className="holidays">
                                {upcoming.map((holiday) => (
                                    <li key={holiday._id}>
                                        <time>{shortDate(holiday.date)}</time>
                                        <span>{holiday.name}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section>
                        <div className="sec-head"><h2>Departments</h2></div>
                        <table className="mini">
                            <tbody>
                                {Object.entries(departments).sort((a, b) => b[1] - a[1]).map(([name, people]) => (
                                    <tr key={name}><td>{name}</td><td>{people}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </section>
                </aside>
            </div>
        </div>
    );
}

export default Dashboard;
