import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// ---------- small helpers ----------
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });
const format = (value, options) =>
    value ? new Date(value).toLocaleDateString("en-IN", options) : "";
const shortDate = (value) => format(value, { day: "numeric", month: "short" });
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
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [version, setVersion] = useState(0); // change this number to load the data again
    const [asking, setAsking] = useState(null); // the leave waiting for a "yes"
    const [notice, setNotice] = useState("");

    // One small request: the server has already done the counting
    useEffect(() => {
        fetch(`${API}/admin/dashboard`, { headers: authHeaders() })
            .then((response) => {
                if (!response.ok) throw new Error("Could not load the dashboard. Please refresh the page.");
                return response.json();
            })
            .then(setData)
            .catch((err) => setError(err.message));
    }, [version]);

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

    const { today, dayOff, lastWorkDay, totals, departments } = data;

    // ---------- things the admin has to do ----------
    const tasks = [
        ...data.pendingLeaves.map((leave) => ({
            key: leave._id,
            leaveId: leave._id,
            title: `${leave.name} asked for ${leave.leaveType.toLowerCase()} leave`,
            detail: `${shortDate(leave.startDate)} to ${shortDate(leave.endDate)}${leave.reason ? ` · ${leave.reason}` : ""}`
        })),
        ...data.submitted.map((item) => ({
            key: item._id,
            title: `${item.name} sent onboarding details`,
            detail: item.sentOn ? `Sent ${shortDate(item.sentOn)}` : "Waiting for your review",
            to: "/admin-onboarding", action: "Review"
        })),
        ...data.incomplete.map((item) => ({
            key: `missing-${item._id}`,
            title: `${item.name}'s record is incomplete`,
            detail: item.missing,
            to: `/employees/${item._id}`, action: "Open"
        }))
    ];
    const taskCount = data.pendingLeaveCount + data.submittedCount + data.incompleteCount;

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
                    <strong>{totals.employees}</strong>
                    <small>{totals.onboarding ? `${totals.onboarding} still onboarding` : "All onboarded"}</small>
                </Link>
                <Link to="/admin-attendance">
                    <span>Present today</span>
                    <strong>{totals.present}</strong>
                    <small>{dayOff ? "Day off" : `${totals.employees - totals.present - totals.onLeave} not checked in`}</small>
                </Link>
                <Link to="/admin-leaves">
                    <span>On leave today</span>
                    <strong>{totals.onLeave}</strong>
                    <small>{totals.onLeave ? data.onLeaveNames.join(", ") : "No one"}</small>
                </Link>
                <Link to="/admin-timesheets">
                    <span>Hours this week</span>
                    <strong>{totals.weekHours}</strong>
                    <small>{totals.lastWeekHours} last week</small>
                </Link>
            </nav>

            <div className="dash-grid">
                <div className="dash-main">
                    <section>
                        <div className="sec-head">
                            <h2>Needs your action {taskCount > 0 && <span>{taskCount}</span>}</h2>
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
                        {taskCount > 6 && (
                            <p className="dash-more">
                                And {taskCount - Math.min(tasks.length, 6)} more in <Link to="/admin-leaves">leave requests</Link>,{" "}
                                <Link to="/admin-onboarding">onboarding</Link> and <Link to="/employees">employees</Link>.
                            </p>
                        )}
                    </section>

                    {/* With many employees, a row per department is more useful than a list of names */}
                    <section>
                        <div className="sec-head">
                            <h2>Departments today</h2>
                            <Link to="/admin-attendance">View records</Link>
                        </div>
                        <table className="dept-table">
                            <thead>
                                <tr><th>Department</th><th>People</th><th>Present</th><th>On leave</th></tr>
                            </thead>
                            <tbody>
                                {departments.map((row) => (
                                    <tr key={row.name}>
                                        <td>
                                            <Link to={`/employees?department=${encodeURIComponent(row.name === "Not assigned" ? "__none__" : row.name)}`}>
                                                {row.name}
                                            </Link>
                                        </td>
                                        <td>{row.people}</td>
                                        <td>{row.present}</td>
                                        <td>{row.onLeave}</td>
                                    </tr>
                                ))}
                                {departments.length === 0 && <tr><td colSpan="4">No employees yet.</td></tr>}
                            </tbody>
                        </table>
                    </section>
                </div>

                <aside className="dash-side">
                    <section>
                        <div className="sec-head">
                            <h2>Missing timesheets {data.missingCount > 0 && <span>{data.missingCount}</span>}</h2>
                            <Link to="/admin-timesheets">All entries</Link>
                        </div>
                        <p className="dash-empty">For {format(lastWorkDay, { weekday: "long", day: "numeric", month: "short" })}</p>
                        {data.missingCount === 0 ? <p className="dash-empty">Everyone has filled it in.</p> : (
                            <ul className="holidays">
                                {data.missingTimesheets.map((employee) => (
                                    <li key={employee._id}><Person employee={employee} /></li>
                                ))}
                            </ul>
                        )}
                        {data.missingCount > data.missingTimesheets.length && (
                            <p className="dash-empty">And {data.missingCount - data.missingTimesheets.length} more.</p>
                        )}
                    </section>

                    <section>
                        <div className="sec-head"><h2>Upcoming holidays</h2><Link to="/company-holidays">Manage</Link></div>
                        {data.upcomingHolidays.length === 0 ? <p className="dash-empty">None added.</p> : (
                            <ul className="holidays">
                                {data.upcomingHolidays.map((holiday) => (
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
