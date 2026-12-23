import { useCallback, useEffect, useState } from "react";
import { todayIso, niceDate, countDays } from "../utils/format";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const TYPES = ["Casual", "Sick", "Personal", "Other"];
const TABS = ["All", "Pending", "Approved", "Rejected"];
const DATE = { day: "numeric", month: "short", year: "numeric" };
const emptyForm = () => ({ leaveType: "Casual", startDate: "", endDate: "", reason: "" });

function EmployeeLeave() {
    const [leaves, setLeaves] = useState([]);
    const [form, setForm] = useState(emptyForm());
    const [tab, setTab] = useState("All");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const token = localStorage.getItem("token");

    const load = useCallback(async () => {
        try {
            const response = await fetch(`${API}/leave/my-requests`, { headers: { Authorization: `Bearer ${token}` } });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to load leave requests.");
            setLeaves(data.leaves || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => { load(); }, [load]);

    const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

    const submit = async (event) => {
        event.preventDefault();
        setError("");
        setMessage("");
        if (form.endDate < form.startDate) return setError("The end date cannot be before the start date.");
        if (form.reason.trim().length < 5) return setError("Write a reason of at least 5 letters.");

        try {
            setSaving(true);
            const response = await fetch(`${API}/leave`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ ...form, reason: form.reason.trim() })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Leave request failed.");
            setMessage(data.message || "Leave request sent.");
            setForm(emptyForm());
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const count = (status) => leaves.filter((leave) => leave.status === status).length;
    const approvedDays = leaves
        .filter((leave) => leave.status === "Approved" && leave.startDate.startsWith(todayIso().slice(0, 4)))
        .reduce((sum, leave) => sum + countDays(leave.startDate, leave.endDate), 0);
    const shown = tab === "All" ? leaves : leaves.filter((leave) => leave.status === tab);

    return (
        <div className="dash emp emp-split">
            <header className="dash-header">
                <div>
                    <h1>Leave</h1>
                    <p>Apply for leave and follow your requests</p>
                </div>
            </header>

            {error && <div className="emp-alert error">{error}</div>}
            {message && <div className="emp-alert ok">{message}</div>}

            <div className="summary">
                <div><span>Pending</span><strong>{count("Pending")}</strong><small>waiting for approval</small></div>
                <div><span>Approved</span><strong>{count("Approved")}</strong><small>requests</small></div>
                <div><span>Rejected</span><strong>{count("Rejected")}</strong><small>requests</small></div>
                <div><span>Days taken</span><strong>{approvedDays}</strong><small>approved this year</small></div>
            </div>

            <div className="dash-grid">
                <div className="dash-main">
                    <section>
                        <div className="sec-head">
                            <h2>My requests</h2>
                            <div className="emp-tabs">
                                {TABS.map((name) => (
                                    <button type="button" key={name} className={tab === name ? "on" : ""} onClick={() => setTab(name)}>{name}</button>
                                ))}
                            </div>
                        </div>
                        {loading ? <p className="dash-empty">Loading...</p> : shown.length === 0 ? <p className="dash-empty">No requests here.</p> : (
                            <table className="data">
                                <thead><tr><th>Type</th><th>From</th><th>To</th><th className="num">Days</th><th>Reason</th><th>Status</th></tr></thead>
                                <tbody>
                                    {shown.map((leave) => (
                                        <tr key={leave._id}>
                                            <td data-label="Type">{leave.leaveType}</td>
                                            <td data-label="From">{niceDate(leave.startDate, DATE)}</td>
                                            <td data-label="To">{niceDate(leave.endDate, DATE)}</td>
                                            <td data-label="Days" className="num">{countDays(leave.startDate, leave.endDate)}</td>
                                            <td data-label="Reason">{leave.reason}</td>
                                            <td data-label="Status"><span className={`state ${leave.status.toLowerCase()}`}>{leave.status}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </section>
                </div>

                <aside className="dash-side">
                    <section>
                        <div className="sec-head"><h2>Apply for leave</h2></div>
                        <form className="emp-form" onSubmit={submit}>
                            <label className="wide">Leave type
                                <select value={form.leaveType} onChange={(e) => update("leaveType", e.target.value)}>
                                    {TYPES.map((type) => <option key={type}>{type}</option>)}
                                </select>
                            </label>
                            <label>From<input type="date" value={form.startDate} onChange={(e) => update("startDate", e.target.value)} required /></label>
                            <label>To<input type="date" value={form.endDate} min={form.startDate || undefined} onChange={(e) => update("endDate", e.target.value)} required /></label>
                            <label className="wide">Reason<textarea rows="3" value={form.reason} onChange={(e) => update("reason", e.target.value)} required /></label>
                            <button type="submit" className="btn wide" disabled={saving}>{saving ? "Sending..." : "Send request"}</button>
                        </form>
                    </section>
                </aside>
            </div>
        </div>
    );
}

export default EmployeeLeave;
