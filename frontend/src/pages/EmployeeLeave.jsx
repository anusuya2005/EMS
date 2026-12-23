import { useCallback, useEffect, useState } from "react";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const TYPES = ["Casual", "Sick", "Personal", "Other"];
const emptyForm = () => ({ leaveType: "Casual", startDate: "", endDate: "", reason: "" });

const niceDay = (date) => new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const countDays = (start, end) => Math.round((new Date(end) - new Date(start)) / 86400000) + 1;

function EmployeeLeave() {
    const [leaves, setLeaves] = useState([]);
    const [form, setForm] = useState(emptyForm());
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

    return (
        <div className="emp-page">
            <div className="emp-head"><h1>Leave</h1></div>

            {error && <div className="emp-alert error">{error}</div>}
            {message && <div className="emp-alert ok">{message}</div>}

            <form className="emp-card" onSubmit={submit}>
                <h2>Ask for leave</h2>
                <div className="emp-form">
                    <label>Type
                        <select value={form.leaveType} onChange={(e) => update("leaveType", e.target.value)}>
                            {TYPES.map((type) => <option key={type}>{type}</option>)}
                        </select>
                    </label>
                    <label>From<input type="date" value={form.startDate} onChange={(e) => update("startDate", e.target.value)} required /></label>
                    <label>To<input type="date" value={form.endDate} min={form.startDate || undefined} onChange={(e) => update("endDate", e.target.value)} required /></label>
                    <label className="wide">Reason<input value={form.reason} onChange={(e) => update("reason", e.target.value)} required /></label>
                </div>
                <div className="emp-actions">
                    <span />
                    <button type="submit" className="emp-btn primary" disabled={saving}>{saving ? "Sending..." : "Send request"}</button>
                </div>
            </form>

            <section className="emp-card">
                <h2>My requests</h2>
                {loading ? <p className="emp-muted">Loading...</p> : leaves.length === 0 ? <p className="emp-muted">You have not asked for leave yet.</p> : (
                    leaves.map((leave) => (
                        <div className="emp-item" key={leave._id}>
                            <div>
                                <p>
                                    <strong>{niceDay(leave.startDate)}{leave.endDate !== leave.startDate && ` to ${niceDay(leave.endDate)}`}</strong>
                                </p>
                                <p>{leave.leaveType} · {countDays(leave.startDate, leave.endDate)} day(s) · {leave.reason}</p>
                            </div>
                            <span className={`emp-tag ${leave.status.toLowerCase()}`}>{leave.status}</span>
                        </div>
                    ))
                )}
            </section>
        </div>
    );
}

export default EmployeeLeave;
