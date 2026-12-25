import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import "./Onboarding.css";
import DocumentList, { DOCUMENT_LABELS } from "../components/DocumentList";
import { MailResult, StatusBadge } from "../components/JoinerParts";
import MailCheckCard from "../components/MailCheckCard";
import { api, apiUrl } from "../utils/api";

const DEPARTMENTS = ["IT", "HR", "Finance", "Marketing", "Sales", "Operations"];
const EMPTY_JOB = { companyName: "", designation: "", startDate: "", endDate: "", currentlyWorking: false, responsibilities: "" };
const EMPTY_DETAILS = {
    phone: "", dateOfBirth: "", gender: "", street: "", city: "", state: "", postalCode: "", country: "India",
    emergencyName: "", emergencyRelationship: "", emergencyPhone: "",
    department: "", designation: "", salary: "", joiningDate: "", employmentType: "Full-time", manager: "", workLocation: "",
    experiences: []
};

// Pick a document type from the file name. HR can change it before uploading.
const guessType = (fileName) => {
    const name = fileName.toLowerCase();
    if (/aadh?aa?r/.test(name)) return "aadhaar";
    if (/(^|[^a-z])pan([^a-z]|$)/.test(name)) return "pan";
    if (/resume|(^|[^a-z])cv([^a-z]|$)/.test(name)) return "resume";
    if (/relieving/.test(name)) return "relievingLetter";
    if (/experience/.test(name)) return "experienceCertificate";
    if (/salary|pay ?slip/.test(name)) return "salarySlips";
    if (/form[ _-]?16/.test(name)) return "form16";
    if (/10th|tenth|sslc/.test(name)) return "tenthMarksheet";
    if (/12th|twelfth|hsc/.test(name)) return "twelfthMarksheet";
    if (/offer/.test(name)) return "offerLetter";
    if (/medical|fitness/.test(name)) return "medicalCertificate";
    if (/police|(^|[^a-z])pcc([^a-z]|$)/.test(name)) return "policeVerification";
    if (/photo/.test(name)) return "passportPhoto";
    if (/passport/.test(name)) return "passport";
    if (/address|electricity/.test(name)) return "addressProof";
    if (/cheque|passbook/.test(name)) return "cancelledCheque";
    if (/education|degree|mark ?sheet|certificate/.test(name)) return "educationCertificate";
    return "";
};

function NewJoinerDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const base = `/admin/new-joiners/${id}`;

    const [joiner, setJoiner] = useState(null);
    const [details, setDetails] = useState(EMPTY_DETAILS);
    const [picked, setPicked] = useState([]); // files chosen but not uploaded yet
    const [rejecting, setRejecting] = useState(null); // { doc, remark }
    const [workEmail, setWorkEmail] = useState("");
    const [account, setAccount] = useState(null);
    const [mail, setMail] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const noticeRef = useRef(null);
    const [checking, setChecking] = useState(false); // this person's mail is being checked

    useEffect(() => {
        api(base)
            .then(({ joiner: data, suggestedEmail }) => {
                setWorkEmail(suggestedEmail || "");
                setJoiner(data);
                setDetails({ ...EMPTY_DETAILS, ...data.details });
            })
            .catch((err) => setError(err.message));
    }, [base]);

    useEffect(() => {
        if (error || message) noticeRef.current?.scrollIntoView({ block: "nearest" });
    }, [error, message]);

    // while their mail is being checked, ask every few seconds if it has finished
    useEffect(() => {
        if (!checking) return;
        const timer = setInterval(async () => {
            const state = await api("/admin/mail-check").catch(() => null);
            if (!state || state.running) return;
            setChecking(false);
            setMessage(state.text);
            api(base).then((data) => setJoiner(data.joiner)).catch((err) => setError(err.message));
        }, 5000);
        return () => clearInterval(timer);
    }, [checking, base]);

    // Every button uses this: clear old messages, call the server, show what happened
    const run = async (action) => {
        setError("");
        setMessage("");
        setBusy(true);
        try {
            await action();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const apply = (data) => {
        setJoiner(data.joiner);
        if (data.message) setMessage(data.message);
        if (data.mail) setMail(data.mail);
    };

    const review = (doc, action, remark) => run(async () => {
        apply(await api(`${base}/documents/${doc._id}`, { method: "PATCH", body: { action, remark } }));
        setRejecting(null);
    });

    const upload = () => run(async () => {
        const types = picked.map((item) => item.type);
        if (types.some((type) => !type)) throw new Error("Choose what each file is.");
        if (new Set(types).size !== types.length) throw new Error("Two files have the same document type.");
        const tooBig = picked.find((item) => item.file.size > 5 * 1024 * 1024);
        if (tooBig) throw new Error(`"${tooBig.file.name}" is larger than 5 MB.`);

        const form = new FormData();
        picked.forEach((item) => form.append(item.type, item.file));
        apply(await api(`${base}/documents`, { method: "POST", form }));
        setPicked([]);
    });

    const checkTheirMail = () => run(async () => {
        await api(`${base}/check-mail`, { method: "POST" });
        setChecking(true);
    });

    const remind = () => run(async () => apply(await api(`${base}/remind`, { method: "POST" })));

    const saveDetails = (event) => {
        event.preventDefault();
        run(async () => apply(await api(`${base}/details`, { method: "PUT", body: details })));
    };

    const createAccount = (event) => {
        event.preventDefault();
        run(async () => {
            // save first, so changes that are still on screen are not lost
            await api(`${base}/details`, { method: "PUT", body: details });
            const data = await api(`${base}/account`, { method: "POST", body: { workEmail } });
            setAccount(data.account);
            apply(data);
        });
    };

    const cancelJoiner = () => {
        const question = joiner.employeeId
            ? `Remove ${joiner.name} from this list? The employee account stays.`
            : `Cancel ${joiner.name}? Their uploaded documents will be deleted. This cannot be undone.`;
        if (!window.confirm(question)) return;
        run(async () => {
            await api(base, { method: "DELETE" });
            navigate("/new-joiners");
        });
    };

    const update = (key, value) => setDetails((previous) => ({ ...previous, [key]: value }));
    const updateJob = (index, key, value) =>
        update("experiences", details.experiences.map((job, i) => (i === index ? { ...job, [key]: value } : job)));
    const field = (key, label, props = {}) => (
        <label>{label}<input value={details[key]} onChange={(e) => update(key, e.target.value)} {...props} /></label>
    );

    if (!joiner) {
        return (
            <div className="onboarding-page">
                {error ? <div className="onboarding-alert error">{error}</div> : <p className="muted">Loading...</p>}
                <Link to="/new-joiners">Back to new joiners</Link>
            </div>
        );
    }

    const created = Boolean(joiner.employeeId);
    const somethingPending = joiner.status === "Waiting" || joiner.status === "Correction needed";

    return (
        <div className="onboarding-page">
            <Link to="/new-joiners">← New joiners</Link>
            <div className="onboarding-header">
                <div>
                    <h1>{joiner.name}</h1>
                    <p>{joiner.personalEmail} · {joiner.experienceType} · documents due {new Date(`${joiner.dueDate}T00:00:00`).toLocaleDateString("en-IN")}</p>
                </div>
                <div><StatusBadge joiner={joiner} /></div>
            </div>

            <div ref={noticeRef}>
                {error && <div className="onboarding-alert error">{error}</div>}
                {message && <div className="onboarding-alert success">{message}</div>}
            </div>
            <MailResult mail={mail} onClose={() => setMail(null)} />

            {created ? (
                <section className="onboarding-card">
                    <h2>Account created</h2>
                    {account ? (
                        <p>Company email id: <strong>{account.email}</strong><br />Temporary password: <strong>{account.temporaryPassword}</strong><br />Note it now. It is not shown again.</p>
                    ) : (
                        <p>The documents and details are now in the employee record.</p>
                    )}
                    <div className="onboarding-actions">
                        <button type="button" className="secondary-action" onClick={cancelJoiner}>Remove from this list</button>
                        <Link className="nj-button" to={`/employees/${joiner.employeeId}`}>Open employee</Link>
                    </div>
                </section>
            ) : (
                <>
                    <MailCheckCard joiner={joiner} base={base} onChange={apply} />

                    <section className="onboarding-card">
                        <div className="onboarding-section-title"><span>1</span><div><h2>Documents</h2><p>Files found by the mail check appear here. You can also add them yourself.</p></div></div>

                        {joiner.missing.length > 0 && (
                            <p className="nj-missing">Not received: {joiner.missing.map((type) => DOCUMENT_LABELS[type]).join(", ")}</p>
                        )}

                        {joiner.documents.length > 0 && (
                            <DocumentList
                                documents={joiner.documents}
                                urlFor={(doc) => apiUrl(`${base}/documents/${doc._id}`)}
                                extraActions={(doc) => (
                                    <>
                                        {doc.verificationStatus !== "Verified" && <button type="button" disabled={busy} onClick={() => review(doc, "approve")}>Approve</button>}
                                        {doc.verificationStatus !== "CorrectionRequired" && <button type="button" disabled={busy} onClick={() => setRejecting({ doc, remark: "" })}>Reject</button>}
                                    </>
                                )}
                            />
                        )}

                        {rejecting && (
                            <form className="nj-reject" onSubmit={(e) => { e.preventDefault(); review(rejecting.doc, "reject", rejecting.remark); }}>
                                <label>Why is the {DOCUMENT_LABELS[rejecting.doc.type]} rejected?
                                    <input autoFocus required minLength={3} value={rejecting.remark} placeholder="e.g. The photo is not clear"
                                        onChange={(e) => setRejecting({ ...rejecting, remark: e.target.value })} />
                                </label>
                                <button type="button" className="secondary-action" onClick={() => setRejecting(null)}>Cancel</button>
                                <button type="submit" className="correction-action" disabled={busy}>Reject</button>
                            </form>
                        )}

                        <div className="nj-upload">
                            <label>Add files (you can choose several)
                                <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(e) => {
                                        setPicked([...e.target.files].map((file) => ({ file, type: guessType(file.name) })));
                                        e.target.value = "";
                                    }} />
                            </label>
                            {picked.map((item, index) => (
                                <div className="nj-picked" key={`${item.file.name}-${index}`}>
                                    <span>{item.file.name}</span>
                                    <select aria-label={`Document type of ${item.file.name}`} value={item.type}
                                        onChange={(e) => setPicked(picked.map((p, i) => (i === index ? { ...p, type: e.target.value } : p)))}>
                                        <option value="">What is this?</option>
                                        {joiner.allowedDocuments.map((type) => <option key={type} value={type}>{DOCUMENT_LABELS[type]}</option>)}
                                    </select>
                                </div>
                            ))}
                        </div>

                        {checking && <p className="muted">Reading their mail. Gemma takes a few minutes for each file.</p>}
                        <div className="onboarding-actions">
                            <button type="button" className="secondary-action" disabled={busy || checking} onClick={checkTheirMail}>{checking ? "Checking..." : "Check their mail"}</button>
                            {somethingPending && <button type="button" className="secondary-action" disabled={busy} onClick={remind}>Send reminder</button>}
                            {picked.length > 0 && <button type="button" className="primary-action" disabled={busy} onClick={upload}>Upload {picked.length} {picked.length === 1 ? "file" : "files"}</button>}
                        </div>
                    </section>

                    <form className="onboarding-card" onSubmit={saveDetails}>
                        <div className="onboarding-section-title"><span>2</span><div><h2>Details</h2><p>Copy them from the offer letter, the documents and the email reply.</p></div></div>

                        <h3 className="nj-group">Job</h3>
                        <div className="onboarding-grid">
                            {field("department", "Department", { list: "departments" })}
                            <datalist id="departments">{DEPARTMENTS.map((name) => <option key={name} value={name} />)}</datalist>
                            {field("designation", "Job title")}
                            {field("joiningDate", "Joining date", { type: "date" })}
                            <label>Employment type
                                <select value={details.employmentType} onChange={(e) => update("employmentType", e.target.value)}>
                                    <option>Full-time</option><option>Part-time</option><option>Intern</option><option>Contract</option>
                                </select>
                            </label>
                            {field("manager", "Reporting manager")}
                            {field("workLocation", "Work location")}
                            {field("salary", "Monthly salary (₹)", { type: "number", min: 0 })}
                        </div>

                        <h3 className="nj-group">Personal</h3>
                        <div className="onboarding-grid">
                            {field("phone", "Phone number", { type: "tel" })}
                            {field("dateOfBirth", "Date of birth", { type: "date" })}
                            <label>Gender
                                <select value={details.gender} onChange={(e) => update("gender", e.target.value)}>
                                    <option value="">Select</option><option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option>
                                </select>
                            </label>
                            {field("street", "Street address")}
                            {field("city", "City")}
                            {field("state", "State")}
                            {field("postalCode", "Postal code")}
                            {field("country", "Country")}
                            {field("emergencyName", "Emergency contact name")}
                            {field("emergencyRelationship", "Relation")}
                            {field("emergencyPhone", "Emergency contact phone", { type: "tel" })}
                        </div>

                        {joiner.experienceType === "Experienced" && (
                            <>
                                <h3 className="nj-group">Past jobs</h3>
                                {details.experiences.map((job, index) => (
                                    <div className="experience-item" key={index}>
                                        <div className="experience-item-heading">
                                            <strong>Job {index + 1}</strong>
                                            <button type="button" className="text-danger" onClick={() => update("experiences", details.experiences.filter((_, i) => i !== index))}>Remove</button>
                                        </div>
                                        <div className="onboarding-grid">
                                            <label>Company<input value={job.companyName} onChange={(e) => updateJob(index, "companyName", e.target.value)} /></label>
                                            <label>Job title<input value={job.designation} onChange={(e) => updateJob(index, "designation", e.target.value)} /></label>
                                            <label>Start date<input type="date" value={job.startDate} onChange={(e) => updateJob(index, "startDate", e.target.value)} /></label>
                                            <label>End date<input type="date" value={job.endDate} onChange={(e) => updateJob(index, "endDate", e.target.value)} /></label>
                                        </div>
                                    </div>
                                ))}
                                <button type="button" className="secondary-action" onClick={() => update("experiences", [...details.experiences, { ...EMPTY_JOB }])}>Add past job</button>
                            </>
                        )}

                        <div className="onboarding-actions">
                            <button type="submit" className="primary-action" disabled={busy}>Save details</button>
                        </div>
                    </form>

                    <form className="onboarding-card" onSubmit={createAccount}>
                        <div className="onboarding-section-title"><span>3</span><div><h2>Create account</h2>
                            <p>{joiner.status === "Ready" ? "All documents are approved." : "Possible after all required documents are approved."}</p></div></div>
                        <div className="onboarding-grid">
                            <label>New company email id
                                <input type="email" required value={workEmail} onChange={(e) => setWorkEmail(e.target.value)} placeholder="firstname.lastname@yourcompany.com" />
                                <small>Suggested from their name, and you can change it. It is emailed with a temporary password to {joiner.personalEmail}.</small>
                            </label>
                        </div>
                        <div className="onboarding-actions">
                            <button type="button" className="correction-action" disabled={busy} onClick={cancelJoiner}>Cancel joining</button>
                            <button type="submit" className="primary-action" disabled={busy || joiner.status !== "Ready"}>Create account</button>
                        </div>
                    </form>
                </>
            )}
        </div>
    );
}

export default NewJoinerDetail;
