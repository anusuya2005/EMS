import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// Today's date in India, written as YYYY-MM-DD (the same format the server uses)
const todayText = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const shortDate = (value) => value
    ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
    : "—";

const clockTime = (value) => value
    ? new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })
    : "—";

const idOf = (value) => String(value && typeof value === "object" ? value._id : value || "");

function Dashboard() {
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const today = todayText();

    useEffect(() => {
        const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
        const get = async (path) => {
            const response = await fetch(`${API}${path}`, { headers });
            if (!response.ok) throw new Error("Could not load the dashboard. Reload the page to try again.");
            return response.json();
        };

        Promise.all([
            get("/employees"),
            get(`/attendance/admin?month=${today.slice(0, 7)}`),
            get("/leave/admin"),
            get("/users/admin/onboarding"),
            get("/company-holidays"),
            get("/timesheets/admin")
        ])
            .then(([employees, attendance, leave, onboarding, holidays, timesheets]) => setData({
                entries: timesheets.entries || [],
                employees: Array.isArray(employees) ? employees : employees.employees || [],
                attendance: attendance.attendance || [],
                leaves: leave.leaves || [],
                applications: onboarding.employees || [],
                holidays: holidays.holidays || []
            }))
            .catch((err) => setError(err.message));
    }, [today]);

    if (error) return <div className="dash"><p>{error}</p></div>;
    if (!data) return <div className="dash"><p>Loading…</p></div>;

    const { employees, attendance, leaves, applications, holidays, entries } = data;
    const pendingLeaves = leaves.filter((leave) => leave.status === "Pending");
    const toReview = applications.filter((employee) => employee.onboardingStatus === "Submitted");
    const holidayToday = holidays.find((holiday) => holiday.date?.slice(0, 10) === today);
    const upcoming = holidays
        .filter((holiday) => holiday.date?.slice(0, 10) >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3);
    const weekDay = new Date(`${today}T00:00:00Z`).getUTCDay();
    const dayOff = holidayToday ? holidayToday.name : weekDay === 0 || weekDay === 6 ? "Weekend" : "";

    // One row per employee: where are they today?
    const rows = employees.map((employee) => {
        const record = attendance.find((item) =>
            item.date?.slice(0, 10) === today && idOf(item.employeeId) === employee._id && item.status === "Present");
        const onLeave = leaves.find((leave) =>
            leave.status === "Approved" && idOf(leave.employeeId) === employee._id &&
            leave.startDate.slice(0, 10) <= today && leave.endDate.slice(0, 10) >= today);
        const status = record ? "Present" : onLeave ? "On leave" : dayOff ? "Day off" : "Not checked in";
        return { employee, record, status };
    });
    const count = (status) => rows.filter((row) => row.status === status).length;

    // Hours logged since Monday
    const monday = new Date(`${today}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((weekDay + 6) % 7));
    const weekHours = entries
        .filter((entry) => entry.date >= monday.toISOString().slice(0, 10) && entry.date <= today)
        .reduce((total, entry) => total + entry.hours, 0);

    // Head count and salary for each department
    const departments = Object.values(employees.reduce((all, employee) => {
        const name = employee.department?.trim() || "Not assigned";
        all[name] = all[name] || { name, people: 0, salary: 0 };
        all[name].people += 1;
        all[name].salary += Number(employee.salary) || 0;
        return all;
    }, {})).sort((a, b) => b.people - a.people);

    const rupees = (value) => `₹${value.toLocaleString("en-IN")}`;

    const summary = [
        { label: "Employees", value: employees.length, to: "/employees" },
        { label: "Present today", value: count("Present"), to: "/admin-attendance", tone: "green" },
        { label: "On leave today", value: count("On leave"), to: "/admin-leaves", tone: "amber" },
        { label: "Not checked in", value: count("Not checked in"), to: "/admin-attendance", tone: "red" },
        { label: "Hours logged this week", value: Math.round(weekHours * 100) / 100, to: "/admin-timesheets", tone: "blue" }
    ];

    return (
        <div className="dash">
            <header className="dash-header">
                <h1>Dashboard</h1>
                <span>
                    {new Date(`${today}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                </span>
            </header>

            <div className="dash-summary">
                {summary.map((item) => (
                    <Link key={item.label} to={item.to} className={`dash-figure ${item.tone || ""}`}>
                        <small>{item.label}</small>
                        <strong>{item.value}</strong>
                    </Link>
                ))}
            </div>

            <div className="dash-grid">
                <div className="dash-column">
                <section className="dash-box">
                    <div className="dash-box-head">
                        <h2>Attendance today</h2>
                        <span>
                            {dayOff
                                ? dayOff
                                : `${count("Present")} present, ${count("On leave")} on leave, ${count("Not checked in")} not checked in`}
                        </span>
                    </div>
                    <table className="dash-table">
                        <thead>
                            <tr><th>Employee</th><th>Department</th><th>In</th><th>Out</th><th>Status</th></tr>
                        </thead>
                        <tbody>
                            {rows.map(({ employee, record, status }) => (
                                <tr key={employee._id}>
                                    <td><Link to={`/employees/${employee._id}`}>{employee.name}</Link></td>
                                    <td>{employee.department || "—"}</td>
                                    <td>{clockTime(record?.sessions?.[0]?.checkIn || record?.checkIn)}</td>
                                    <td>{clockTime(record?.checkOut)}</td>
                                    <td><span className={`dash-status ${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span></td>
                                </tr>
                            ))}
                            {rows.length === 0 && <tr><td colSpan="5">No employees yet.</td></tr>}
                        </tbody>
                    </table>
                </section>

                <section className="dash-box">
                    <div className="dash-box-head">
                        <h2>Latest timesheet entries</h2>
                        <Link to="/admin-timesheets">All timesheets</Link>
                    </div>
                    {entries.length === 0 ? <p className="dash-empty">No entries yet.</p> : (
                        <table className="dash-table">
                            <thead>
                                <tr><th>Employee</th><th>Date</th><th>Project</th><th>Task</th><th>Hours</th></tr>
                            </thead>
                            <tbody>
                                {entries.slice(0, 6).map((entry) => (
                                    <tr key={entry._id}>
                                        <td>{entry.employeeName}</td>
                                        <td>{shortDate(entry.date)}</td>
                                        <td>{entry.project || "—"}</td>
                                        <td>{entry.task}</td>
                                        <td>{entry.hours}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </section>
                </div>

                <aside>
                    <section className="dash-box">
                        <div className="dash-box-head">
                            <h2>Leave to approve ({pendingLeaves.length})</h2>
                            <Link to="/admin-leaves">All requests</Link>
                        </div>
                        {pendingLeaves.length === 0 ? <p className="dash-empty">Nothing waiting.</p> : (
                            <ul className="dash-list">
                                {pendingLeaves.slice(0, 5).map((leave) => (
                                    <li key={leave._id}>
                                        <span>{leave.employeeId?.name || "Unknown"} · {leave.leaveType}</span>
                                        <small>{shortDate(leave.startDate)} – {shortDate(leave.endDate)}</small>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className="dash-box">
                        <div className="dash-box-head">
                            <h2>Onboarding to review ({toReview.length})</h2>
                            <Link to="/admin-onboarding">Open</Link>
                        </div>
                        {toReview.length === 0 ? <p className="dash-empty">Nothing waiting.</p> : (
                            <ul className="dash-list">
                                {toReview.slice(0, 5).map((employee) => (
                                    <li key={employee._id}>
                                        <span>{employee.name}</span>
                                        <small>Sent {shortDate(employee.onboardingSubmittedAt)}</small>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className="dash-box">
                        <div className="dash-box-head">
                            <h2>Departments</h2>
                            <span>{rupees(departments.reduce((total, item) => total + item.salary, 0))} salary</span>
                        </div>
                        <ul className="dash-list">
                            {departments.map((item) => (
                                <li key={item.name} className="dash-dept">
                                    <span>{item.name}</span>
                                    <small>{item.people} · {rupees(item.salary)}</small>
                                    <i style={{ width: `${(item.people / employees.length) * 100}%` }} />
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="dash-box">
                        <div className="dash-box-head">
                            <h2>Next holidays</h2>
                            <Link to="/company-holidays">Edit</Link>
                        </div>
                        {upcoming.length === 0 ? <p className="dash-empty">None added.</p> : (
                            <ul className="dash-list">
                                {upcoming.map((holiday) => (
                                    <li key={holiday._id}>
                                        <span>{holiday.name}</span>
                                        <small>{shortDate(holiday.date)}</small>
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

export default Dashboard;
