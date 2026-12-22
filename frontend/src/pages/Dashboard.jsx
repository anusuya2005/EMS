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

const initials = (name = "") => name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

// Same name always gets the same soft colour
const tint = (name = "") => `av-${[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 5}`;

const Person = ({ name, to }) => (
    <span className="person">
        <span className={`person-mark ${tint(name)}`}>{initials(name)}</span>
        {to ? <Link to={to}>{name}</Link> : <span>{name}</span>}
    </span>
);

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
    const holidayToday = holidays.find((holiday) => holiday.date?.slice(0, 10) === today);
    const weekDay = new Date(`${today}T00:00:00Z`).getUTCDay();
    const dayOff = holidayToday ? holidayToday.name : weekDay === 0 || weekDay === 6 ? "Weekend" : "";
    const upcoming = holidays
        .filter((holiday) => holiday.date?.slice(0, 10) >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3);

    // ---- Where is everyone today? ----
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

    // ---- Timesheet hours, Monday to Sunday ----
    const monday = new Date(`${today}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((weekDay + 6) % 7));
    const week = Array.from({ length: 7 }, (_, index) => {
        const day = new Date(monday);
        day.setUTCDate(monday.getUTCDate() + index);
        return day.toISOString().slice(0, 10);
    });
    const round = (value) => Math.round(value * 100) / 100;
    const hoursFor = (employee, day) => round(entries
        .filter((entry) => entry.date === day && entry.employeeName === employee.name)
        .reduce((total, entry) => total + entry.hours, 0));
    // Saturday and Sunday only appear if someone logged work on them
    const days = week.filter((day, index) => index < 5 || entries.some((entry) => entry.date === day));
    const weekTotal = round(entries
        .filter((entry) => week.includes(entry.date))
        .reduce((total, entry) => total + entry.hours, 0));

    // ---- One list of things the admin has to deal with ----
    const tasks = [
        ...leaves.filter((leave) => leave.status === "Pending").map((leave) => ({
            key: leave._id,
            title: `${leave.employeeId?.name || "Unknown"} asked for ${leave.leaveType.toLowerCase()} leave`,
            detail: `${shortDate(leave.startDate)} to ${shortDate(leave.endDate)}`,
            to: "/admin-leaves", action: "Review"
        })),
        ...applications.filter((item) => item.onboardingStatus === "Submitted").map((item) => ({
            key: item._id,
            title: `${item.name} sent onboarding details`,
            detail: `Sent ${shortDate(item.onboardingSubmittedAt)}`,
            to: "/admin-onboarding", action: "Check"
        })),
        ...employees.filter((item) => !item.department || !Number(item.salary)).map((item) => ({
            key: `missing-${item._id}`,
            title: `${item.name}'s record is incomplete`,
            detail: [!item.department && "No department", !Number(item.salary) && "No salary"].filter(Boolean).join(", "),
            to: `/employees/${item._id}`, action: "Open"
        }))
    ];

    const departments = Object.values(employees.reduce((all, employee) => {
        const name = employee.department?.trim() || "Not assigned";
        all[name] = all[name] || { name, people: 0, salary: 0 };
        all[name].people += 1;
        all[name].salary += Number(employee.salary) || 0;
        return all;
    }, {})).sort((a, b) => b.people - a.people);
    const rupees = (value) => `₹${value.toLocaleString("en-IN")}`;
    const dayName = (day, options) => new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", options);

    return (
        <div className="dash">
            <header className="dash-header">
                <div>
                    <h1>Dashboard</h1>
                    <p>
                        {dayName(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                        {dayOff && ` · ${dayOff}`}
                    </p>
                </div>
                <Link to="/add-employee" className="btn">Add employee</Link>
            </header>

            {/* The four numbers an admin checks first */}
            <nav className="summary" aria-label="Today at a glance">
                <Link to="/employees">
                    <span>Employees</span>
                    <strong>{employees.length}</strong>
                    <small>View all</small>
                </Link>
                <Link to="/admin-attendance">
                    <span>Present today</span>
                    <strong>{count("Present")}</strong>
                    <small>{dayOff ? "Day off" : `${count("Not checked in")} not checked in`}</small>
                </Link>
                <Link to="/admin-leaves">
                    <span>On leave today</span>
                    <strong>{count("On leave")}</strong>
                    <small>{leaves.filter((leave) => leave.status === "Pending").length} waiting for approval</small>
                </Link>
                <Link to="/admin-timesheets">
                    <span>Hours this week</span>
                    <strong>{weekTotal}</strong>
                    <small>From timesheets</small>
                </Link>
            </nav>

            <div className="dash-grid">
                <div className="dash-main">
                    <section>
                        <div className="sec-head">
                            <h2>Today's attendance</h2>
                            <Link to="/admin-attendance">View records</Link>
                        </div>
                        <table className="dash-table">
                            <thead>
                                <tr><th>Employee</th><th>Department</th><th>In</th><th>Out</th><th>Status</th></tr>
                            </thead>
                            <tbody>
                                {rows.map(({ employee, record, status }) => (
                                    <tr key={employee._id}>
                                        <td><Person name={employee.name} to={`/employees/${employee._id}`} /></td>
                                        <td>{employee.department || "—"}</td>
                                        <td>{clockTime(record?.sessions?.[0]?.checkIn || record?.checkIn)}</td>
                                        <td>{clockTime(record?.checkOut)}</td>
                                        <td><span className={`state ${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span></td>
                                    </tr>
                                ))}
                                {rows.length === 0 && <tr><td colSpan="5">No employees yet.</td></tr>}
                            </tbody>
                        </table>
                    </section>

                    <section>
                        <div className="sec-head">
                            <h2>Hours this week</h2>
                            <Link to="/admin-timesheets">All entries</Link>
                        </div>
                        <table className="dash-table week">
                            <thead>
                                <tr>
                                    <th>Employee</th>
                                    {days.map((day) => (
                                        <th key={day} className={day === today ? "is-today" : ""}>{dayName(day, { weekday: "short", day: "numeric" })}</th>
                                    ))}
                                    <th>Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {employees.map((employee) => (
                                    <tr key={employee._id}>
                                        <td><Person name={employee.name} /></td>
                                        {days.map((day) => {
                                            const hours = hoursFor(employee, day);
                                            return (
                                                <td key={day} className={day === today ? "is-today" : ""}>
                                                    {hours ? <b style={{ "--fill": Math.min(hours / 8, 1) }}>{hours}</b> : <em>–</em>}
                                                </td>
                                            );
                                        })}
                                        <td><strong>{round(days.reduce((total, day) => total + hoursFor(employee, day), 0))}</strong></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </section>
                </div>

                <aside className="dash-side">
                    <section>
                        <div className="sec-head"><h2>Needs attention {tasks.length > 0 && <span>{tasks.length}</span>}</h2></div>
                        {tasks.length === 0 ? <p className="dash-empty">Nothing needs your attention.</p> : (
                            <ul className="todo">
                                {tasks.slice(0, 6).map((task) => (
                                    <li key={task.key}>
                                        <div><strong>{task.title}</strong><small>{task.detail}</small></div>
                                        <Link to={task.to}>{task.action}</Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section>
                        <div className="sec-head"><h2>Departments</h2></div>
                        <table className="mini">
                            <tbody>
                                {departments.map((item) => (
                                    <tr key={item.name}><td>{item.name}</td><td>{item.people}</td><td>{rupees(item.salary)}</td></tr>
                                ))}
                                <tr className="total">
                                    <td>Total</td><td>{employees.length}</td>
                                    <td>{rupees(departments.reduce((total, item) => total + item.salary, 0))}</td>
                                </tr>
                            </tbody>
                        </table>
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
                </aside>
            </div>
        </div>
    );
}

export default Dashboard;
