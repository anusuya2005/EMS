import { useEffect, useState, useCallback } from "react";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// today as YYYY-MM-DD in the user's own time zone
const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const emptyForm = () => ({ date: today(), startTime: "", endTime: "", project: "", task: "", notes: "" });
const niceDay = (date) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

function EmployeeTimesheet() {
    const token = localStorage.getItem("token");
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
    const [month, setMonth] = useState(today().slice(0, 7));
    const [entries, setEntries] = useState([]);
    const [form, setForm] = useState(emptyForm());
    const [showNotes, setShowNotes] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        try {
            const response = await fetch(`${API}/timesheets/my?from=${month}-01&to=${month}-31`, { headers: { Authorization: `Bearer ${token}` } });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to load timesheet.");
            setEntries(data.entries);
        } catch (err) {
            setError(err.message);
        }
    }, [month, token]);

    useEffect(() => { load(); }, [load]);

    const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
    const reset = () => { setForm(emptyForm()); setEditingId(null); setShowNotes(false); };

    const save = async (event) => {
        event.preventDefault();
        setError(""); setMessage("");
        try {
            setSaving(true);
            const response = await fetch(`${API}/timesheets${editingId ? `/${editingId}` : ""}`, {
                method: editingId ? "PUT" : "POST", headers, body: JSON.stringify(form)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to save.");
            setMessage(data.message);
            reset();
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const edit = (entry) => {
        setEditingId(entry._id);
        setForm({ date: entry.date, startTime: entry.startTime || "", endTime: entry.endTime || "", project: entry.project, task: entry.task, notes: entry.notes });
        setShowNotes(Boolean(entry.notes));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const remove = async (entry) => {
        if (!window.confirm("Delete this timesheet entry?")) return;
        setError(""); setMessage("");
        try {
            const response = await fetch(`${API}/timesheets/${entry._id}`, { method: "DELETE", headers });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to delete.");
            setMessage(data.message);
            await load();
        } catch (err) {
            setError(err.message);
        }
    };

    const total = Math.round(entries.reduce((sum, entry) => sum + entry.hours, 0) * 100) / 100;

    return (
        <div className="emp-page">
            <div className="emp-head"><h1>Timesheet</h1></div>

            {error && <div className="emp-alert error">{error}</div>}
            {message && <div className="emp-alert ok">{message}</div>}

            <form className="emp-card" onSubmit={save}>
                <h2>{editingId ? "Edit task" : "Add a task"}</h2>
                <div className="emp-form">
                    <label className="wide">What did you work on?<input value={form.task} maxLength="200" onChange={(e) => update("task", e.target.value)} required /></label>
                    <label>Date<input type="date" max={today()} value={form.date} onChange={(e) => update("date", e.target.value)} required /></label>
                    <label>From<input type="time" value={form.startTime} onChange={(e) => update("startTime", e.target.value)} required /></label>
                    <label>To<input type="time" value={form.endTime} min={form.startTime || undefined} onChange={(e) => update("endTime", e.target.value)} required /></label>
                    <label>Project (optional)<input value={form.project} maxLength="100" onChange={(e) => update("project", e.target.value)} /></label>
                    {showNotes && <label className="wide">Note<input value={form.notes} maxLength="500" onChange={(e) => update("notes", e.target.value)} /></label>}
                </div>
                <div className="emp-actions">
                    {showNotes ? <span /> : <button type="button" className="emp-link" onClick={() => setShowNotes(true)}>+ Add a note</button>}
                    <div className="emp-side">
                        {editingId && <button type="button" className="emp-btn" onClick={reset}>Cancel</button>}
                        <button type="submit" className="emp-btn primary" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Add task"}</button>
                    </div>
                </div>
            </form>

            <section className="emp-card">
                <div className="emp-head">
                    <h2>{total} hours this month</h2>
                    <input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value || today().slice(0, 7))} />
                </div>
                {entries.length === 0 ? <p className="emp-muted">No tasks added for this month.</p> : entries.map((entry) => (
                    <div className="emp-item" key={entry._id}>
                        <div>
                            <p><strong>{entry.task}</strong>{entry.project && ` · ${entry.project}`}</p>
                            <p>{niceDay(entry.date)}{entry.startTime && ` · ${entry.startTime} to ${entry.endTime}`} · {entry.hours}h</p>
                            {entry.notes && <p>{entry.notes}</p>}
                        </div>
                        <div className="emp-side">
                            <button type="button" className="emp-link" onClick={() => edit(entry)}>Edit</button>
                            <button type="button" className="emp-link danger" onClick={() => remove(entry)}>Delete</button>
                        </div>
                    </div>
                ))}
            </section>
        </div>
    );
}

export default EmployeeTimesheet;
