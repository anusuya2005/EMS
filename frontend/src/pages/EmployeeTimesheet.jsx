import { useEffect, useState, useCallback } from "react";
import { todayIso, niceDate } from "../utils/format";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const emptyForm = () => ({ date: todayIso(), startTime: "", endTime: "", project: "", task: "", notes: "" });
const round = (value) => Math.round(value * 100) / 100;

function EmployeeTimesheet() {
    const token = localStorage.getItem("token");
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
    const [month, setMonth] = useState(todayIso().slice(0, 7));
    const [entries, setEntries] = useState([]);
    const [search, setSearch] = useState("");
    const [form, setForm] = useState(emptyForm());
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
    const reset = () => { setForm(emptyForm()); setEditingId(null); };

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

    const total = round(entries.reduce((sum, entry) => sum + entry.hours, 0));
    const days = new Set(entries.map((entry) => entry.date)).size;
    const words = search.trim().toLowerCase();
    const shown = entries.filter((entry) => `${entry.task} ${entry.project || ""}`.toLowerCase().includes(words));

    return (
        <div className="dash emp emp-split">
            <header className="dash-header">
                <div>
                    <h1>Timesheet</h1>
                    <p>Task times on the same day cannot overlap</p>
                </div>
                <input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value || todayIso().slice(0, 7))} />
            </header>

            {error && <div className="emp-alert error">{error}</div>}
            {message && <div className="emp-alert ok">{message}</div>}

            <div className="summary">
                <div><span>Total hours</span><strong>{total}</strong><small>in this month</small></div>
                <div><span>Tasks</span><strong>{entries.length}</strong><small>added</small></div>
                <div><span>Days filled</span><strong>{days}</strong><small>with at least one task</small></div>
                <div><span>Average</span><strong>{days ? round(total / days) : 0}</strong><small>hours a day</small></div>
            </div>

            <div className="dash-grid">
                <div className="dash-main">
                    <section>
                        <div className="sec-head">
                            <h2>Tasks</h2>
                            <input type="search" placeholder="Search task or project" value={search} onChange={(e) => setSearch(e.target.value)} />
                        </div>
                        {shown.length === 0 ? <p className="dash-empty">{entries.length ? "No tasks match your search." : "No tasks added for this month."}</p> : (
                            <table className="data">
                                <thead><tr><th>Date</th><th>Time</th><th>Task</th><th>Project</th><th className="num">Hours</th><th /></tr></thead>
                                <tbody>
                                    {shown.map((entry) => (
                                        <tr key={entry._id}>
                                            <td data-label="Date">{niceDate(entry.date)}</td>
                                            <td data-label="Time">{entry.startTime ? `${entry.startTime} – ${entry.endTime}` : "—"}</td>
                                            <td data-label="Task">{entry.task}{entry.notes && <small>{entry.notes}</small>}</td>
                                            <td data-label="Project">{entry.project || "—"}</td>
                                            <td data-label="Hours" className="num">{entry.hours}</td>
                                            <td className="num">
                                                <button type="button" className="emp-link" onClick={() => edit(entry)}>Edit</button>
                                                <button type="button" className="emp-link danger" onClick={() => remove(entry)}>Delete</button>
                                            </td>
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
                            <h2>{editingId ? "Edit task" : "Add a task"}</h2>
                            {editingId && <button type="button" className="emp-link" onClick={reset}>Cancel</button>}
                        </div>
                        <form className="emp-form" onSubmit={save}>
                            <label className="wide">Task<input value={form.task} maxLength="200" onChange={(e) => update("task", e.target.value)} required /></label>
                            <label className="wide">Date<input type="date" max={todayIso()} value={form.date} onChange={(e) => update("date", e.target.value)} required /></label>
                            <label>From<input type="time" value={form.startTime} onChange={(e) => update("startTime", e.target.value)} required /></label>
                            <label>To<input type="time" value={form.endTime} min={form.startTime || undefined} onChange={(e) => update("endTime", e.target.value)} required /></label>
                            <label className="wide">Project (optional)<input value={form.project} maxLength="100" onChange={(e) => update("project", e.target.value)} /></label>
                            <label className="wide">Notes (optional)<textarea rows="2" maxLength="500" value={form.notes} onChange={(e) => update("notes", e.target.value)} /></label>
                            <button type="submit" className="btn wide" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Add task"}</button>
                        </form>
                    </section>
                </aside>
            </div>
        </div>
    );
}

export default EmployeeTimesheet;
