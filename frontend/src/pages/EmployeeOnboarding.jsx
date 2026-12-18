import { useEffect, useState } from "react";
import "./Onboarding.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
// Which documents to show. These rules MUST match backend/utils/documentRules.js
// (the backend re-checks them, so they cannot be skipped).
const getDocumentFields = (experienceType) => {
    const fields = [
        { key: "aadhaar", label: "Aadhaar", required: true },
        { key: "pan", label: "PAN", required: true },
        { key: "resume", label: "Resume", required: true },
        { key: "educationCertificate", label: "Education certificate", required: true }
    ];
    if (experienceType === "Experienced") {
        fields.push(
            { key: "experienceCertificate", label: "Experience certificate", required: true },
            { key: "relievingLetter", label: "Relieving letter", required: false }
        );
    }
    return fields;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];

function EmployeeOnboarding() {
    const token = localStorage.getItem("token");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [employee, setEmployee] = useState(null);
    const [files, setFiles] = useState({});
    const [form, setForm] = useState({
        name: "", age: "", phone: "", dateOfBirth: "", gender: "",
        street: "", city: "", state: "", postalCode: "", country: "India",
        emergencyName: "", emergencyRelationship: "", emergencyPhone: "",
        experienceType: "Fresher", experiences: []
    });

    useEffect(() => {
        loadOnboarding();
    }, []);

    const loadOnboarding = async () => {
        try {
            const response = await fetch(`${API}/users/my-onboarding`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to load onboarding.");
            setEmployee(data);
            setForm({
                name: data.name || "", age: data.age || "", phone: data.phone || "",
                dateOfBirth: data.dateOfBirth ? data.dateOfBirth.slice(0, 10) : "",
                gender: data.gender || "", street: data.address?.street || "",
                city: data.address?.city || "", state: data.address?.state || "",
                postalCode: data.address?.postalCode || "", country: data.address?.country || "India",
                emergencyName: data.emergencyContact?.name || "",
                emergencyRelationship: data.emergencyContact?.relationship || "",
                emergencyPhone: data.emergencyContact?.phone || "",
                experienceType: data.experienceType === "NotSelected" ? "Fresher" : data.experienceType,
                experiences: (data.experiences || []).map((item) => ({
                    companyName: item.companyName || "",
                    designation: item.designation || "",
                    startDate: item.startDate ? item.startDate.slice(0, 10) : "",
                    endDate: item.endDate ? item.endDate.slice(0, 10) : "",
                    currentlyWorking: Boolean(item.currentlyWorking),
                    responsibilities: item.responsibilities || ""
                }))
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
    const updateExperience = (index, key, value) => {
        setForm((previous) => ({
            ...previous,
            experiences: previous.experiences.map((item, i) => i === index ? { ...item, [key]: value } : item)
        }));
    };
    const addExperience = () => update("experiences", [...form.experiences, {
        companyName: "", designation: "", startDate: "", endDate: "", currentlyWorking: false, responsibilities: ""
    }]);
    const removeExperience = (index) => update("experiences", form.experiences.filter((_, i) => i !== index));

    const submit = async (shouldSubmit) => {
        setError("");
        setMessage("");

        // Check the chosen files before sending anything
        for (const file of Object.values(files)) {
            if (!file) continue;
            if (!ALLOWED_TYPES.includes(file.type)) {
                setError(`"${file.name}" must be a PDF, JPG or PNG file.`);
                return;
            }
            if (file.size > MAX_FILE_SIZE) {
                setError(`"${file.name}" is larger than 5 MB.`);
                return;
            }
        }

        // Submitting needs every required document (already uploaded OR chosen now)
        if (shouldSubmit) {
            const missing = getDocumentFields(form.experienceType).filter((item) =>
                item.required && !files[item.key] && !employee.documents?.some((doc) => doc.type === item.key)
            );
            if (missing.length > 0) {
                setError(`Please upload the required documents: ${missing.map((item) => item.label).join(", ")}.`);
                return;
            }
        }

        const body = new FormData();
        Object.entries(form).forEach(([key, value]) => {
            if (key === "experiences") body.append(key, JSON.stringify(value));
            else body.append(key, value ?? "");
        });
        Object.entries(files).forEach(([key, file]) => {
            if (file) body.append(key, file);
        });
        body.append("submit", shouldSubmit ? "true" : "false");

        try {
            setSaving(true);
            const response = await fetch(`${API}/users/my-onboarding`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}` },
                body
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to save onboarding.");
            setEmployee(data.employee);
            setFiles({});
            setMessage(data.message);
            if (shouldSubmit) {
                setForm((previous) => ({ ...previous }));
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const status = employee?.onboardingStatus || "NotStarted";
    const locked = status === "Submitted" || status === "Approved";
    const statusLabel = {
        NotStarted: "Not started",
        InProgress: "In progress",
        Submitted: "Under Admin review",
        CorrectionRequired: "Corrections required",
        Approved: "Approved"
    }[status] || status;

    if (loading) return <div className="onboarding-page"><p>Loading onboarding form...</p></div>;
    if (!employee) return <div className="onboarding-page"><div className="onboarding-alert error">{error || "Unable to load employee details."}</div></div>;

    return (
        <div className="onboarding-page">
            <div className="onboarding-header">
                <div>
                    <span className="onboarding-eyebrow">EMPLOYEE ONBOARDING</span>
                    <h1>Complete your employee profile</h1>
                    <p>Provide your personal information, previous experience and required documents.</p>
                </div>
                <span className={`onboarding-status status-${status.toLowerCase()}`}>{statusLabel}</span>
            </div>

            {employee.onboardingRemarks && status === "CorrectionRequired" && (
                <div className="onboarding-alert warning"><strong>Admin's correction request:</strong> {employee.onboardingRemarks}</div>
            )}
            {error && <div className="onboarding-alert error">{error}</div>}
            {message && <div className="onboarding-alert success">{message}</div>}

            {status === "Approved" ? (
                <section className="onboarding-card approved-card">
                    <div className="approved-mark">✓</div>
                    <h2>Your onboarding is approved</h2>
                    <p>Your employee account is now enabled. Sign out and sign in again if the portal has not yet updated your access.</p>
                </section>
            ) : status === "Submitted" ? (
                <section className="onboarding-card review-card">
                    <div className="review-symbol">⌛</div>
                    <h2>Your details have been submitted</h2>
                    <p>Your onboarding is waiting for Admin review. You cannot edit the form while it is under review.</p>
                    <p className="muted">Submitted on: {employee.onboardingSubmittedAt ? new Date(employee.onboardingSubmittedAt).toLocaleString() : "—"}</p>
                </section>
            ) : (
                <>
                    <section className="onboarding-card">
                        <div className="onboarding-section-title"><span>01</span><div><h2>Personal information</h2><p>Enter your basic contact and identity details.</p></div></div>
                        <div className="onboarding-grid">
                            <label>Full name<input value={form.name} onChange={(e) => update("name", e.target.value)} required /></label>
                            <label>Age<input type="number" min="18" max="100" value={form.age} onChange={(e) => update("age", e.target.value)} required /></label>
                            <label>Phone number<input value={form.phone} onChange={(e) => update("phone", e.target.value)} required /></label>
                            <label>Date of birth<input type="date" value={form.dateOfBirth} onChange={(e) => update("dateOfBirth", e.target.value)} required /></label>
                            <label>Gender<select value={form.gender} onChange={(e) => update("gender", e.target.value)}><option value="">Select</option><option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option></select></label>
                        </div>
                    </section>

                    <section className="onboarding-card">
                        <div className="onboarding-section-title"><span>02</span><div><h2>Residential address</h2><p>Enter your current residential address.</p></div></div>
                        <div className="onboarding-grid">
                            <label className="wide">Street address<input value={form.street} onChange={(e) => update("street", e.target.value)} required /></label>
                            <label>City<input value={form.city} onChange={(e) => update("city", e.target.value)} required /></label>
                            <label>State<input value={form.state} onChange={(e) => update("state", e.target.value)} required /></label>
                            <label>Postal code<input value={form.postalCode} onChange={(e) => update("postalCode", e.target.value)} required /></label>
                            <label>Country<input value={form.country} onChange={(e) => update("country", e.target.value)} required /></label>
                        </div>
                    </section>

                    <section className="onboarding-card">
                        <div className="onboarding-section-title"><span>03</span><div><h2>Emergency contact</h2><p>Provide someone the company can contact in an emergency.</p></div></div>
                        <div className="onboarding-grid">
                            <label>Contact name<input value={form.emergencyName} onChange={(e) => update("emergencyName", e.target.value)} required /></label>
                            <label>Relationship<input value={form.emergencyRelationship} onChange={(e) => update("emergencyRelationship", e.target.value)} required /></label>
                            <label>Contact phone<input value={form.emergencyPhone} onChange={(e) => update("emergencyPhone", e.target.value)} required /></label>
                        </div>
                    </section>

                    <section className="onboarding-card">
                        <div className="onboarding-section-title"><span>04</span><div><h2>Previous experience</h2><p>Select your employment background.</p></div></div>
                        <div className="experience-choice">
                            <label><input type="radio" checked={form.experienceType === "Fresher"} onChange={() => update("experienceType", "Fresher")} /> Fresher</label>
                            <label><input type="radio" checked={form.experienceType === "Experienced"} onChange={() => update("experienceType", "Experienced")} /> Experienced</label>
                        </div>
                        {form.experienceType === "Experienced" && (
                            <div className="experience-list">
                                {form.experiences.map((item, index) => (
                                    <div className="experience-item" key={index}>
                                        <div className="experience-item-heading"><strong>Previous company {index + 1}</strong><button type="button" className="text-danger" onClick={() => removeExperience(index)}>Remove</button></div>
                                        <div className="onboarding-grid">
                                            <label>Company name<input value={item.companyName} onChange={(e) => updateExperience(index, "companyName", e.target.value)} required /></label>
                                            <label>Designation<input value={item.designation} onChange={(e) => updateExperience(index, "designation", e.target.value)} required /></label>
                                            <label>Start date<input type="date" value={item.startDate} onChange={(e) => updateExperience(index, "startDate", e.target.value)} required /></label>
                                            <label>End date<input type="date" value={item.endDate} disabled={item.currentlyWorking} onChange={(e) => updateExperience(index, "endDate", e.target.value)} /></label>
                                            <label className="checkbox-field"><input type="checkbox" checked={item.currentlyWorking} onChange={(e) => updateExperience(index, "currentlyWorking", e.target.checked)} /> Currently working here</label>
                                            <label className="wide">Responsibilities<textarea value={item.responsibilities} onChange={(e) => updateExperience(index, "responsibilities", e.target.value)} rows="2" /></label>
                                        </div>
                                    </div>
                                ))}
                                <button type="button" className="secondary-action" onClick={addExperience}>+ Add previous company</button>
                            </div>
                        )}
                    </section>

                    <section className="onboarding-card">
                        <div className="onboarding-section-title"><span>05</span><div><h2>Upload documents</h2><p>Accepted formats: PDF, JPG and PNG. Maximum 5 MB per file.</p></div></div>
                        <div className="privacy-note">Identity documents are sensitive. Upload only documents requested by your employer. Do not type your Aadhaar or PAN numbers into any other field.</div>
                        <div className="document-upload-grid">
                            {getDocumentFields(form.experienceType).map((item) => {
                                const existing = employee.documents?.find((doc) => doc.type === item.key);
                                return (
                                    <label className="document-upload-item" key={item.key}>
                                        <span>{item.label} {item.required ? <b className="doc-required">Required</b> : <b className="doc-optional">Optional</b>}</span>
                                        {existing && <small>Uploaded: {existing.originalName} · {existing.verificationStatus}</small>}
                                        <input type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={locked} onChange={(e) => setFiles((previous) => ({ ...previous, [item.key]: e.target.files?.[0] || null }))} />
                                        {files[item.key] && <small>Selected: {files[item.key].name}</small>}
                                    </label>
                                );
                            })}
                        </div>
                        {employee.documents?.length > 0 && (
                            <div className="uploaded-documents"><strong>Previously uploaded documents</strong>{employee.documents.map((doc) => <div key={doc._id}>{doc.originalName} <span>{doc.verificationStatus}</span></div>)}</div>
                        )}
                    </section>

                    <div className="onboarding-actions">
                        <button type="button" className="secondary-action" disabled={saving} onClick={() => submit(false)}>{saving ? "Saving..." : "Save as draft"}</button>
                        <button type="button" className="primary-action" disabled={saving} onClick={() => submit(true)}>{saving ? "Submitting..." : "Submit for Admin approval"}</button>
                    </div>
                    <p className="onboarding-footnote">You can use attendance, leave and other employee work features only after Admin approves your onboarding.</p>
                </>
            )}
        </div>
    );
}

export default EmployeeOnboarding;
