import DocumentList from "./DocumentList";
import "../pages/Onboarding.css";
import "./ProfileView.css";

const NOT_PROVIDED = "Not provided";

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : null;

// "EMP-" + last 6 characters of the database id. Only for display.
export const displayEmployeeId = (employee) => `EMP-${String(employee._id).slice(-6).toUpperCase()}`;

const statusLabels = {
    NotStarted: "Not started",
    InProgress: "In progress",
    Submitted: "Under Admin review",
    CorrectionRequired: "Corrections required",
    Approved: "Approved"
};

// One label + value. If the value is empty, show "Not provided".
function Field({ label, value, wide }) {
    const empty = value === null || value === undefined || value === "";
    return (
        <div className={`pv-field ${wide ? "wide" : ""}`}>
            <span>{label}</span>
            <strong className={empty ? "pv-empty" : ""}>{empty ? NOT_PROVIDED : value}</strong>
        </div>
    );
}

// A white card with a title
function Card({ title, subtitle, children }) {
    return (
        <section className="pv-card">
            <div className="pv-card-head">
                <h2>{title}</h2>
                {subtitle && <p>{subtitle}</p>}
            </div>
            {children}
        </section>
    );
}

// employee      : the employee record from the API
// documentUrl   : function(doc) -> protected API address for that document
// showSalary    : only the Admin sees salary
function ProfileView({ employee, documentUrl, showSalary = false }) {
    const status = employee.onboardingStatus || "Approved";
    const address = [
        employee.address?.street,
        employee.address?.city,
        employee.address?.state,
        employee.address?.postalCode,
        employee.address?.country
    ].filter(Boolean).join(", ");
    const isExperienced = employee.experienceType === "Experienced";

    return (
        <div className="pv-page">
            <div className="pv-hero">
                <div className="pv-avatar">{employee.name?.charAt(0)?.toUpperCase()}</div>
                <div className="pv-hero-text">
                    <h1>{employee.name}</h1>
                    <p>
                        {[employee.designation, employee.department].filter(Boolean).join(" · ") || "Role not assigned yet"}
                    </p>
                    <small>{displayEmployeeId(employee)} · {employee.email}</small>
                </div>
                <span className={`onboarding-status status-${status.toLowerCase()}`}>{statusLabels[status] || status}</span>
            </div>

            <div className="pv-grid">
                <Card title="Personal information">
                    <div className="pv-fields">
                        <Field label="Full name" value={employee.name} />
                        <Field label="Date of birth" value={formatDate(employee.dateOfBirth)} />
                        <Field label="Age" value={employee.age} />
                        <Field label="Gender" value={employee.gender} />
                    </div>
                </Card>

                <Card title="Contact details">
                    <div className="pv-fields">
                        <Field label="Email" value={employee.email} />
                        <Field label="Phone" value={employee.phone} />
                        <Field label="Address" value={address} wide />
                    </div>
                </Card>

                <Card title="Emergency contact">
                    <div className="pv-fields">
                        <Field label="Name" value={employee.emergencyContact?.name} />
                        <Field label="Relationship" value={employee.emergencyContact?.relationship} />
                        <Field label="Phone" value={employee.emergencyContact?.phone} />
                    </div>
                </Card>

                <Card title="Employment information">
                    <div className="pv-fields">
                        <Field label="Employee ID" value={displayEmployeeId(employee)} />
                        <Field label="Department" value={employee.department} />
                        <Field label="Designation" value={employee.designation} />
                        <Field label="Joining date" value={formatDate(employee.employmentDetails?.joiningDate)} />
                        <Field label="Employment type" value={employee.employmentDetails?.employmentType} />
                        <Field label="Reporting manager" value={employee.employmentDetails?.manager} />
                        <Field label="Work location" value={employee.employmentDetails?.workLocation} />
                        {showSalary && (
                            <Field
                                label="Monthly salary"
                                value={employee.salary ? `₹${Number(employee.salary).toLocaleString("en-IN")}` : null}
                            />
                        )}
                    </div>
                </Card>
            </div>

            <Card
                title="Experience"
                subtitle={employee.experienceType === "NotSelected" || !employee.experienceType ? "Not selected yet" : employee.experienceType}
            >
                {isExperienced && employee.experiences?.length > 0 ? (
                    <div className="pv-experience-list">
                        {employee.experiences.map((item, index) => (
                            <div className="pv-experience" key={item._id || index}>
                                <strong>{item.companyName}</strong>
                                <span>{item.designation}</span>
                                <small>
                                    {formatDate(item.startDate) || "—"} – {item.currentlyWorking ? "Present" : formatDate(item.endDate) || "—"}
                                </small>
                                <p>{item.responsibilities || "Responsibilities not provided"}</p>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="pv-note">
                        {isExperienced ? "No previous employment added." : "Fresher – no previous employment."}
                    </p>
                )}
            </Card>

            <Card title="Onboarding">
                <div className="pv-fields">
                    <Field label="Status" value={statusLabels[status] || status} />
                    <Field label="Submitted on" value={formatDate(employee.onboardingSubmittedAt)} />
                    <Field label="Approved on" value={formatDate(employee.onboardingApprovedAt)} />
                </div>
                {employee.onboardingRemarks && (
                    <div className="pv-remark">
                        <strong>Admin remarks / corrections required</strong>
                        <p>{employee.onboardingRemarks}</p>
                    </div>
                )}
            </Card>

            <Card title="Documents" subtitle="Click View to preview a document or Download to save it.">
                <DocumentList documents={employee.documents} urlFor={documentUrl} />
            </Card>
        </div>
    );
}

export default ProfileView;
