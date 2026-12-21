import { useEffect, useState } from "react";
import "./Onboarding.css";
import DocumentList from "../components/DocumentList";
import FilterBar from "../components/FilterBar";

const EMPTY_QUEUE_FILTERS = { status: "", q: "", experience: "", waiting: "" };
const DAY = 86400000;

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function AdminOnboarding() {
    const token = localStorage.getItem("token");
    const [employees, setEmployees] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [remarks, setRemarks] = useState("");
    const [employment, setEmployment] = useState({
        department: "", designation: "", joiningDate: "",
        employmentType: "Full-time", manager: "", workLocation: "", salary: ""
    });

    useEffect(() => { loadEmployees(); }, []);

    const loadEmployees = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${API}/users/admin/onboarding`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to load onboarding list.");
            setEmployees(data.employees || []);
            setSelected((current) => current ? (data.employees || []).find((item) => item._id === current._id) || null : null);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const chooseEmployee = (employee) => {
        setSelected(employee);
        setError("");
        setMessage("");
        setRemarks(employee.onboardingRemarks || "");
        setEmployment({
            department: employee.department || "",
            designation: employee.designation || "",
            joiningDate: employee.employmentDetails?.joiningDate ? employee.employmentDetails.joiningDate.slice(0, 10) : "",
            employmentType: employee.employmentDetails?.employmentType || "Full-time",
            manager: employee.employmentDetails?.manager || "",
            workLocation: employee.employmentDetails?.workLocation || "",
            salary: employee.salary ?? ""
        });
    };

    const updateEmployment = (key, value) => setEmployment((previous) => ({ ...previous, [key]: value }));

    const review = async (status) => {
        if (!selected) return;
        setError("");
        setMessage("");
        if (status === "CorrectionRequired" && remarks.trim().length < 5) {
            setError("Enter a clear correction message (at least 5 characters).");
            return;
        }
        try {
            setSaving(true);
            const response = await fetch(`${API}/users/admin/onboarding/${selected._id}/review`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    status,
                    remarks,
                    ...employment,
                    salary: employment.salary === "" ? "" : Number(employment.salary)
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to update onboarding.");
            setMessage(data.message);
            await loadEmployees();
            const updated = (await fetch(`${API}/users/admin/onboarding`, {
                headers: { Authorization: `Bearer ${token}` }
            })).json();
            const result = await updated;
            const refreshed = (result.employees || []).find((item) => item._id === selected._id);
            if (refreshed) chooseEmployee(refreshed);
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const statusText = (status) => ({
        Submitted: "Pending review",
        CorrectionRequired: "Correction required",
        Approved: "Approved",
        InProgress: "In progress",
        NotStarted: "Not started"
    }[status] || status);

    // ---- Filters for the applications list ----
    const [queueFilters, setQueueFilters] = useState(EMPTY_QUEUE_FILTERS);
    const setQueueFilter = (key, value) => setQueueFilters((previous) => ({ ...previous, [key]: value }));

    const queueTabs = [
        { value: "", label: "All", count: employees.length },
        ...["Submitted", "CorrectionRequired", "InProgress", "NotStarted", "Approved"].map((value) => ({
            value, label: statusText(value), count: employees.filter((e) => e.onboardingStatus === value).length
        }))
    ];

    const visibleEmployees = employees.filter((employee) => {
        const search = queueFilters.q.trim().toLowerCase();
        const matchesSearch = !search ||
            (employee.name || "").toLowerCase().includes(search) ||
            (employee.email || "").toLowerCase().includes(search);
        const matchesStatus = !queueFilters.status || employee.onboardingStatus === queueFilters.status;
        const matchesExperience = !queueFilters.experience || employee.experienceType === queueFilters.experience;
        // "Waiting" = how long ago the employee submitted and is still waiting for the admin
        const waitingDays = queueFilters.waiting ? Number(queueFilters.waiting) : 0;
        const matchesWaiting = !waitingDays || (
            employee.onboardingStatus === "Submitted" && employee.onboardingSubmittedAt &&
            Date.now() - new Date(employee.onboardingSubmittedAt).getTime() >= waitingDays * DAY
        );
        return matchesSearch && matchesStatus && matchesExperience && matchesWaiting;
    });

    if (loading) return <div className="onboarding-page"><p>Loading employee onboarding...</p></div>;

    return (
        <div className="onboarding-page admin-onboarding-page">
            <div className="onboarding-header">
                <div>
                    <span className="onboarding-eyebrow">ADMINISTRATION</span>
                    <h1>Employee onboarding</h1>
                    <p>Review employee details and documents, add employment information, then approve or request corrections.</p>
                </div>
                <button type="button" className="secondary-action" onClick={loadEmployees}>Refresh</button>
            </div>

            {error && <div className="onboarding-alert error">{error}</div>}
            {message && <div className="onboarding-alert success">{message}</div>}

            <div className="admin-onboarding-layout">
                <aside className="onboarding-card onboarding-queue">
                    <div className="queue-heading"><h2>Applications</h2><span>{visibleEmployees.length}</span></div>
                    <FilterBar
                        tabs={queueTabs}
                        tabKey="status"
                        values={queueFilters}
                        onChange={setQueueFilter}
                        onClear={() => setQueueFilters(EMPTY_QUEUE_FILTERS)}
                        fields={[
                            { key: "q", type: "search", label: "Search", placeholder: "Name or email" },
                            { key: "experience", type: "select", label: "Experience", allLabel: "Any", options: ["Fresher", "Experienced"] },
                            { key: "waiting", type: "select", label: "Waiting for review", allLabel: "Any time", options: [{ value: "1", label: "1 day or more" }, { value: "3", label: "3 days or more" }, { value: "7", label: "7 days or more" }] }
                        ]}
                    />
                    {employees.length === 0 ? <p className="muted">No submitted onboarding applications yet.</p> : visibleEmployees.length === 0 ? <p className="muted">No applications match these filters.</p> : visibleEmployees.map((employee) => (
                        <button type="button" key={employee._id} className={`queue-employee ${selected?._id === employee._id ? "selected" : ""}`} onClick={() => chooseEmployee(employee)}>
                            <span className="queue-avatar">{employee.name?.charAt(0)?.toUpperCase() || "E"}</span>
                            <span className="queue-employee-info"><strong>{employee.name}</strong><small>{employee.email}</small><em>{statusText(employee.onboardingStatus)}</em></span>
                        </button>
                    ))}
                </aside>

                <main className="onboarding-review-content">
                    {!selected ? (
                        <section className="onboarding-card empty-review"><div className="review-symbol">☷</div><h2>Select an application</h2><p>Choose an employee from the list to review their onboarding details.</p></section>
                    ) : (
                        <>
                            <section className="onboarding-card">
                                <div className="review-employee-heading">
                                    <div className="review-avatar">{selected.name?.charAt(0)?.toUpperCase()}</div>
                                    <div><h2>{selected.name}</h2><p>{selected.email}</p><span className={`onboarding-status status-${selected.onboardingStatus.toLowerCase()}`}>{statusText(selected.onboardingStatus)}</span></div>
                                </div>
                                <div className="review-details-grid">
                                    <div><small>Age</small><strong>{selected.age || "—"}</strong></div>
                                    <div><small>Date of birth</small><strong>{selected.dateOfBirth ? new Date(selected.dateOfBirth).toLocaleDateString() : "—"}</strong></div>
                                    <div><small>Gender</small><strong>{selected.gender || "—"}</strong></div>
                                    <div><small>Phone</small><strong>{selected.phone || "—"}</strong></div>
                                    <div className="full"><small>Address</small><strong>{[selected.address?.street, selected.address?.city, selected.address?.state, selected.address?.postalCode, selected.address?.country].filter(Boolean).join(", ") || "—"}</strong></div>
                                    <div><small>Emergency contact</small><strong>{selected.emergencyContact?.name || "—"}</strong></div>
                                    <div><small>Emergency phone</small><strong>{selected.emergencyContact?.phone || "—"}</strong></div>
                                    <div><small>Experience type</small><strong>{selected.experienceType}</strong></div>
                                </div>
                            </section>

                            <section className="onboarding-card">
                                <div className="onboarding-section-title"><span>01</span><div><h2>Previous employment</h2><p>Information provided by the employee.</p></div></div>
                                {selected.experienceType === "Experienced" && selected.experiences?.length ? selected.experiences.map((item, index) => (
                                    <div className="review-experience" key={item._id || index}>
                                        <strong>{item.companyName}</strong><span>{item.designation}</span>
                                        <small>{item.startDate ? new Date(item.startDate).toLocaleDateString() : "—"} – {item.currentlyWorking ? "Present" : item.endDate ? new Date(item.endDate).toLocaleDateString() : "—"}</small>
                                        {item.responsibilities && <p>{item.responsibilities}</p>}
                                    </div>
                                )) : <p className="muted">Employee has selected Fresher.</p>}
                            </section>

                            <section className="onboarding-card">
                                <div className="onboarding-section-title"><span>02</span><div><h2>Uploaded documents</h2><p>Open each document to verify it before approval.</p></div></div>
                                <DocumentList
                                    documents={selected.documents}
                                    urlFor={(doc) => `${API}/users/admin/onboarding/${selected._id}/documents/${doc._id}`}
                                />
                            </section>

                            {selected.onboardingStatus === "Submitted" && (
                                <>
                                    <section className="onboarding-card">
                                        <div className="onboarding-section-title"><span>03</span><div><h2>Employment details</h2><p>Admin completes these details before approving the employee.</p></div></div>
                                        <div className="onboarding-grid">
                                            <label>Department<input value={employment.department} onChange={(e) => updateEmployment("department", e.target.value)} placeholder="e.g. IT" /></label>
                                            <label>Designation<input value={employment.designation} onChange={(e) => updateEmployment("designation", e.target.value)} placeholder="e.g. Software Trainee" /></label>
                                            <label>Joining date<input type="date" value={employment.joiningDate} onChange={(e) => updateEmployment("joiningDate", e.target.value)} /></label>
                                            <label>Employment type<select value={employment.employmentType} onChange={(e) => updateEmployment("employmentType", e.target.value)}><option>Full-time</option><option>Part-time</option><option>Intern</option><option>Contract</option></select></label>
                                            <label>Reporting manager<input value={employment.manager} onChange={(e) => updateEmployment("manager", e.target.value)} /></label>
                                            <label>Work location<input value={employment.workLocation} onChange={(e) => updateEmployment("workLocation", e.target.value)} placeholder="e.g. Chennai / Remote" /></label>
                                            <label>Monthly salary (₹)<input type="number" min="0" value={employment.salary} onChange={(e) => updateEmployment("salary", e.target.value)} /></label>
                                        </div>
                                    </section>
                                    <section className="onboarding-card">
                                        <label className="admin-remarks-label">Correction message (required only when requesting corrections)<textarea rows="3" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Explain exactly what the employee needs to correct..." /></label>
                                        <div className="review-actions">
                                            <button type="button" className="correction-action" disabled={saving || selected.onboardingStatus === "Approved"} onClick={() => review("CorrectionRequired")}>{saving ? "Saving..." : "Request corrections"}</button>
                                            <button type="button" className="primary-action" disabled={saving} onClick={() => review("Approved")}>{saving ? "Approving..." : "Approve onboarding"}</button>
                                        </div>
                                    </section>
                                </>
                            )}
                            {selected.onboardingStatus === "Approved" && <div className="onboarding-alert success">This employee's onboarding has been approved.</div>}
                            {selected.onboardingStatus === "CorrectionRequired" && <div className="onboarding-alert warning">Waiting for the employee to correct and resubmit. You can review again after they submit.</div>}
                        </>
                    )}
                </main>
            </div>
        </div>
    );
}

export default AdminOnboarding;
