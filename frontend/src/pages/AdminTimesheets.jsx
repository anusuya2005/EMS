import { useEffect, useState } from "react";
import "./Onboarding.css";
import "./Timesheet.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function AdminTimesheets() {
    const token = localStorage.getItem("token");
    const auth = { Authorization: `Bearer ${token}` };
    const [employees, setEmployees] = useState([]);
    const [filters, setFilters] = useState({ employeeId: "", from: "", to: "" });
    const [entries, setEntries] = useState([]);
    const [totalHours, setTotalHours] = useState(0);
    const [error, setError] = useState("");
    const [exporting, setExporting] = useState(false);

    const query = () => {
        const params = new URLSearchParams();
        Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
        return params.toString();
    };

    useEffect(() => {
        fetch(`${API}/users`, { headers: auth }).then((r) => r.json()).then((d) => setEmployees(d.employees || [])).catch(() => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        let active = true;
        fetch(`${API}/timesheets/admin?${query()}`, { headers: auth })
            .then(async (response) => {
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to load timesheets.");
                if (active) { setEntries(data.entries); setTotalHours(data.totalHours); setError(""); }
            })
            .catch((err) => active && setError(err.message));
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters]);

    const exportExcel = async () => {
        try {
            setExporting(true);
            const response = await fetch(`${API}/timesheets/admin/export?${query()}`, { headers: auth });
            if (!response.ok) throw new Error((await response.json()).message || "Export failed.");
            const blobUrl = URL.createObjectURL(await response.blob());
            const link = window.document.createElement("a");
            link.href = blobUrl;
            link.download = `timesheets-${new Date().toISOString().slice(0, 10)}.xlsx`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        } catch (err) {
            setError(err.message);
        } finally {
            setExporting(false);
        }
    };

    const setFilter = (key, value) => setFilters((previous) => ({ ...previous, [key]: value }));

    return (
        <div className="onboarding-page">
            <div className="onboarding-header">
                <div>
                    <span className="onboarding-eyebrow">ADMINISTRATION</span>
                    <h1>Employee timesheets</h1>
                    <p>View all employee timesheets and export them to Excel.</p>
                </div>
                <button type="button" className="primary-action" disabled={exporting} onClick={exportExcel}>{exporting ? "Exporting..." : "Export to Excel"}</button>
            </div>

            {error && <div className="onboarding-alert error">{error}</div>}

            <section className="onboarding-card">
                <div className="ts-filters">
                    <label>Employee
                        <select value={filters.employeeId} onChange={(e) => setFilter("employeeId", e.target.value)}>
                            <option value="">All employees</option>
                            {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name}</option>)}
                        </select>
                    </label>
                    <label>From<input type="date" value={filters.from} onChange={(e) => setFilter("from", e.target.value)} /></label>
                    <label>To<input type="date" value={filters.to} onChange={(e) => setFilter("to", e.target.value)} /></label>
                </div>
            </section>

            <section className="onboarding-card">
                {entries.length === 0 ? <p className="ts-empty">No timesheet entries found.</p> : (
                    <div className="ts-table-wrap">
                        <table className="ts-table">
                            <thead><tr><th>Employee</th><th>Date</th><th>Time</th><th>Project</th><th>Task</th><th className="num">Hours</th></tr></thead>
                            <tbody>
                                {entries.map((entry) => (
                                    <tr key={entry._id}>
                                        <td>{entry.employeeName}<div style={{ color: "#738096", fontSize: 12 }}>{entry.department}</div></td>
                                        <td>{entry.date}</td>
                                        <td>{entry.startTime ? `${entry.startTime} – ${entry.endTime}` : "—"}</td>
                                        <td>{entry.project || "—"}</td>
                                        <td>{entry.task}{entry.notes && <div style={{ color: "#738096", fontSize: 12 }}>{entry.notes}</div>}</td>
                                        <td className="num">{entry.hours}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <div className="ts-total"><span>{entries.length} {entries.length === 1 ? "entry" : "entries"}</span><span>Total hours: {totalHours}</span></div>
            </section>
        </div>
    );
}

export default AdminTimesheets;
