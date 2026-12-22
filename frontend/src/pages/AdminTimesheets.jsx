import { useEffect, useState } from "react";
import "./Onboarding.css";
import "./Timesheet.css";
import FilterBar, { rangePresets } from "../components/FilterBar";
import Pagination from "../components/Pagination";
import { PAGE_SIZE } from "../utils/usePages";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const EMPTY_FILTERS = { q: "", employeeId: "", department: "", project: "", from: "", to: "" };

function AdminTimesheets() {
    const token = localStorage.getItem("token");
    const auth = { Authorization: `Bearer ${token}` };
    const [employees, setEmployees] = useState([]);
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [projects, setProjects] = useState([]);
    const [entries, setEntries] = useState([]);
    const [totalHours, setTotalHours] = useState(0);
    const [page, setPage] = useState(1);
    const [count, setCount] = useState({ total: 0, pages: 1 });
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
        fetch(`${API}/timesheets/admin?${query()}&page=${page}&limit=${PAGE_SIZE}`, { headers: auth })
            .then(async (response) => {
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to load timesheets.");
                if (active) { setEntries(data.entries); setProjects(data.projects || []); setTotalHours(data.totalHours); setCount({ total: data.total, pages: data.pages }); setError(""); }
            })
            .catch((err) => active && setError(err.message));
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters, page]);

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

    const setFilter = (key, value) => {
        setFilters((previous) => ({ ...previous, [key]: value }));
        setPage(1);
    };

    return (
        <div className="onboarding-page">
            <div className="onboarding-header">
                <div>
                    <h1>Timesheets</h1>
                </div>
                <button type="button" className="primary-action" disabled={exporting} onClick={exportExcel}>{exporting ? "Exporting..." : "Export to Excel"}</button>
            </div>

            {error && <div className="onboarding-alert error">{error}</div>}

            <FilterBar
                values={filters}
                onChange={setFilter}
                onClear={() => { setFilters(EMPTY_FILTERS); setPage(1); }}
                presets={rangePresets()}
                summary={`${count.total} ${count.total === 1 ? "entry" : "entries"} · ${totalHours} hours (Excel export uses these filters)`}
                fields={[
                    { key: "q", type: "search", label: "Search", placeholder: "Task, project or notes" },
                    { key: "employeeId", type: "select", label: "Employee", allLabel: "All employees", options: employees.map((e) => ({ value: e._id, label: e.name })) },
                    { key: "department", type: "select", label: "Department", allLabel: "All departments", options: [...new Set(employees.map((e) => e.department).filter(Boolean))].sort() },
                    { key: "project", type: "select", label: "Project", allLabel: "All projects", options: projects.map((p) => (p ? { value: p, label: p } : { value: "__none__", label: "No project" })) },
                    { key: "from", type: "date", label: "From" },
                    { key: "to", type: "date", label: "To" }
                ]}
            />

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
                <div className="ts-total"><span>{count.total} {count.total === 1 ? "entry" : "entries"}</span><span>Total hours: {totalHours}</span></div>
                <Pagination page={page} pages={count.pages} total={count.total} onChange={setPage} />
            </section>
        </div>
    );
}

export default AdminTimesheets;
