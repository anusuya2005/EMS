import { useEffect, useState, useCallback } from "react";
import "./Onboarding.css";
import "./Timesheet.css";
import FilterBar from "../components/FilterBar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// today as YYYY-MM-DD in the user's own time zone
const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const emptyForm = () => ({ date: today(), startTime: "", endTime: "", project: "", task: "", notes: "" });

// minutes between "HH:MM" and "HH:MM" (0 if not valid yet)
const minutesBetween = (start, end) => {
    if (!start || !end) return 0;
    const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    return Math.max(0, toMin(end) - toMin(start));
};

function EmployeeTimesheet() {
    const token = localStorage.getItem("token");
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
    const [month, setMonth] = useState(today().slice(0, 7));
    const [entries, setEntries] = useState([]);
    const [tsFilters, setTsFilters] = useState({ q: "", project: "" });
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
            setForm(emptyForm());
            setEditingId(null);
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

    const total = entries.reduce((sum, entry) => sum + entry.hours, 0);

    const shownEntries = entries.filter((entry) => {
        const search = tsFilters.q.trim().toLowerCase();
        return (!search || (entry.task || "").toLowerCase().includes(search) || (entry.project || "").toLowerCase().includes(search)) &&
            (!tsFilters.project || entry.project === tsFilters.project);
    });

    return (
        <div className="onboarding-page">
            <div className="onboarding-header">
                <div>
                    <span className="onboarding-eyebrow">TIMESHEET</span>
                    <h1>My timesheet</h1>
                    <p>Add each task with its start and end time. Two tasks cannot be at the same time on the same day.</p>
                </div>
            </div>

            {error && <div className="onboarding-alert error">{error}</div>}
            {message && <div className="onboarding-alert success">{message}</div>}

            <form className="onboarding-card" onSubmit={save}>
                <div className="onboarding-section-title"><div><h2>{editingId ? "Edit entry" : "Add a task"}</h2></div></div>
                <div className="onboarding-grid">
                    <label>Date<input type="date" max={today()} value={form.date} onChange={(e) => update("date", e.target.value)} required /></label>
                    <label>Start time<input type="time" value={form.startTime} onChange={(e) => update("startTime", e.target.value)} required /></label>
                    <label>End time<input type="time" value={form.endTime} min={form.startTime || undefined} onChange={(e) => update("endTime", e.target.value)} required /></label>
                    <label>Project (optional)<input value={form.project} maxLength="100" onChange={(e) => update("project", e.target.value)} /></label>
                    <label>Task<input value={form.task} maxLength="200" onChange={(e) => update("task", e.target.value)} required /></label>
                    <label className="wide">Notes (optional)<textarea rows="2" maxLength="500" value={form.notes} onChange={(e) => update("notes", e.target.value)} /></label>
                </div>
                {minutesBetween(form.startTime, form.endTime) > 0 && (
                    <p className="ts-empty" style={{ textAlign: "left", margin: "10px 0 0" }}>
                        Duration: {Math.floor(minutesBetween(form.startTime, form.endTime) / 60)}h {minutesBetween(form.startTime, form.endTime) % 60}m
                    </p>
                )}
                <div className="onboarding-actions">
                    {editingId && <button type="button" className="secondary-action" onClick={() => { setEditingId(null); setForm(emptyForm()); }}>Cancel edit</button>}
                    <button type="submit" className="primary-action" disabled={saving}>{saving ? "Saving..." : editingId ? "Update entry" : "Add entry"}</button>
                </div>
            </form>

            <section className="onboarding-card">
                <FilterBar
                    values={{ month, ...tsFilters }}
                    onChange={(key, value) => key === "month" ? setMonth(value || today().slice(0, 7)) : setTsFilters((previous) => ({ ...previous, [key]: value }))}
                    onClear={() => { setMonth(today().slice(0, 7)); setTsFilters({ q: "", project: "" }); }}
                    summary={`${shownEntries.length} of ${entries.length} entries`}
                    fields={[
                        { key: "month", type: "month", label: "Month" },
                        { key: "q", type: "search", label: "Search", placeholder: "Task or project" },
                        { key: "project", type: "select", label: "Project", allLabel: "All projects", options: [...new Set(entries.map((e) => e.project).filter(Boolean))].sort() }
                    ]}
                />
                {entries.length === 0 ? <p className="ts-empty">No entries for this month.</p> : shownEntries.length === 0 ? <p className="ts-empty">No entries match these filters.</p> : (
                    <div className="ts-table-wrap">
                        <table className="ts-table">
                            <thead><tr><th>Date</th><th>Time</th><th>Project</th><th>Task</th><th className="num">Hours</th><th /></tr></thead>
                            <tbody>
                                {shownEntries.map((entry) => (
                                    <tr key={entry._id}>
                                        <td>{entry.date}</td>
                                        <td>{entry.startTime ? `${entry.startTime} – ${entry.endTime}` : "—"}</td>
                                        <td>{entry.project || "—"}</td>
                                        <td>{entry.task}{entry.notes && <div style={{ color: "#738096", fontSize: 12 }}>{entry.notes}</div>}</td>
                                        <td className="num">{entry.hours}</td>
                                        <td><div className="ts-row-actions"><button type="button" onClick={() => edit(entry)}>Edit</button><button type="button" className="danger" onClick={() => remove(entry)}>Delete</button></div></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <div className="ts-total"><span>Total hours this month</span><span>{total}</span></div>
            </section>
        </div>
    );
}

export default EmployeeTimesheet;
