import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./Onboarding.css";
import FilterBar from "../components/FilterBar";
import Pagination from "../components/Pagination";
import { usePages } from "../utils/usePages";
import { api } from "../utils/api";
import { DOCUMENT_LABELS } from "../components/DocumentList";
import { MailResult, StatusBadge } from "../components/JoinerParts";

const REQUIRED = ["aadhaar", "pan", "resume", "educationCertificate"];
const STATUSES = ["Waiting", "Received", "Correction needed", "Ready", "Account created"];
const inDays = (days) => new Date(Date.now() + days * 86400000).toLocaleDateString("en-CA");
const emptyForm = () => ({ name: "", personalEmail: "", experienceType: "Fresher", dueDate: inDays(7), relievingLetter: false });
const niceDate = (date) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function NewJoiners() {
    const [joiners, setJoiners] = useState([]);
    const [oldForm, setOldForm] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [form, setForm] = useState(null); // null = the "add" form is closed
    const [saving, setSaving] = useState(false);
    const [mail, setMail] = useState(null);
    const [filters, setFilters] = useState({ status: "", q: "" });

    const load = () => api("/admin/new-joiners")
        .then((data) => {
            setJoiners(data.joiners);
            setOldForm(data.oldForm);
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));

    useEffect(() => { load(); }, []);

    const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

    const asked = form && [...REQUIRED, ...(form.experienceType === "Experienced" ? ["experienceCertificate"] : [])];

    const send = async (event) => {
        event.preventDefault();
        setError("");
        setSaving(true);
        try {
            const data = await api("/admin/new-joiners", {
                method: "POST",
                body: { ...form, documents: form.relievingLetter ? ["relievingLetter"] : [] }
            });
            setMail(data.mail);
            setForm(null);
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const tabs = [
        { value: "", label: "All", count: joiners.length },
        ...STATUSES.map((status) => ({ value: status, label: status, count: joiners.filter((j) => j.status === status).length })),
        { value: "late", label: "Late", count: joiners.filter((j) => j.late).length }
    ];

    const search = filters.q.trim().toLowerCase();
    const visible = joiners.filter((joiner) =>
        (!filters.status || (filters.status === "late" ? joiner.late : joiner.status === filters.status)) &&
        (!search || joiner.name.toLowerCase().includes(search) || joiner.personalEmail.includes(search))
    );
    const { shown, pager } = usePages(visible, JSON.stringify(filters));

    return (
        <div className="onboarding-page">
            <div className="onboarding-header">
                <div>
                    <h1>New joiners</h1>
                    <p>Collect documents first. Create the account when everything is approved.</p>
                </div>
                {!form && <button type="button" className="primary-action" onClick={() => { setForm(emptyForm()); setMail(null); }}>Add new joiner</button>}
            </div>

            {error && <div className="onboarding-alert error">{error}</div>}
            {oldForm > 0 && (
                <div className="onboarding-alert warning">
                    {oldForm} {oldForm === 1 ? "account is" : "accounts are"} still on the old onboarding form. <Link to="/admin-onboarding">View</Link>
                </div>
            )}
            <MailResult mail={mail} onClose={() => setMail(null)} />

            {form && (
                <form className="onboarding-card" onSubmit={send}>
                    <div className="onboarding-section-title"><div><h2>Add new joiner</h2><p>They get an email listing the documents to send.</p></div></div>
                    <div className="onboarding-grid">
                        <label>Full name<input value={form.name} onChange={(e) => update("name", e.target.value)} required minLength={3} /></label>
                        <label>Personal email<input type="email" value={form.personalEmail} onChange={(e) => update("personalEmail", e.target.value)} required placeholder="name@gmail.com" /></label>
                        <label>Experience
                            <select value={form.experienceType} onChange={(e) => update("experienceType", e.target.value)}>
                                <option>Fresher</option>
                                <option>Experienced</option>
                            </select>
                        </label>
                        <label>Send documents by<input type="date" value={form.dueDate} min={inDays(0)} onChange={(e) => update("dueDate", e.target.value)} required /></label>
                    </div>

                    <fieldset className="nj-documents">
                        <legend>Documents to ask for</legend>
                        {asked.map((type) => (
                            <label key={type} className="checkbox-field">
                                <input type="checkbox" checked disabled /> {DOCUMENT_LABELS[type]}
                            </label>
                        ))}
                        {form.experienceType === "Experienced" && (
                            <label className="checkbox-field">
                                <input type="checkbox" checked={form.relievingLetter} onChange={(e) => update("relievingLetter", e.target.checked)} /> Relieving letter (optional)
                            </label>
                        )}
                    </fieldset>

                    <div className="onboarding-actions">
                        <button type="button" className="secondary-action" onClick={() => setForm(null)}>Cancel</button>
                        <button type="submit" className="primary-action" disabled={saving}>{saving ? "Sending..." : "Send request"}</button>
                    </div>
                </form>
            )}

            <section className="onboarding-card">
                <FilterBar
                    tabs={tabs}
                    tabKey="status"
                    values={filters}
                    onChange={(key, value) => setFilters((previous) => ({ ...previous, [key]: value }))}
                    onClear={() => setFilters({ status: "", q: "" })}
                    fields={[{ key: "q", type: "search", label: "Search", placeholder: "Name or email" }]}
                />

                {loading ? <p className="muted">Loading...</p> : visible.length === 0 ? (
                    <p className="muted">{joiners.length ? "No one matches these filters." : "No new joiners yet."}</p>
                ) : (
                    <div className="nj-table-wrap">
                        <table className="nj-table">
                            <thead><tr><th>Name</th><th>Experience</th><th>Documents</th><th>Due date</th><th>Status</th><th></th></tr></thead>
                            <tbody>
                                {shown.map((joiner) => (
                                    <tr key={joiner._id}>
                                        <td><strong>{joiner.name}</strong><small>{joiner.personalEmail}</small></td>
                                        <td data-label="Experience">{joiner.experienceType}</td>
                                        <td data-label="Documents">{joiner.employeeId ? "Moved to employee" : `${joiner.received} of ${joiner.asked}`}</td>
                                        <td data-label="Due date">{niceDate(joiner.dueDate)}</td>
                                        <td data-label="Status"><StatusBadge joiner={joiner} /></td>
                                        <td><Link to={`/new-joiners/${joiner._id}`}>Open</Link></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination {...pager} />
            </section>
        </div>
    );
}

export default NewJoiners;
