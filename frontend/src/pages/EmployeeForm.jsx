import { useState } from "react";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function EmployeeForm() {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({ name: "", email: "" });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [createdAccount, setCreatedAccount] = useState(null);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        if (formData.name.trim().length < 3) {
            setError("Name must contain at least 3 characters.");
            return;
        }

        try {
            setLoading(true);
            const response = await fetch(`${API}/employees`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${localStorage.getItem("token")}`
                },
                body: JSON.stringify({
                    name: formData.name.trim(),
                    email: formData.email.trim()
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to create employee.");

            setCreatedAccount({
                email: data.employee.email,
                temporaryPassword: data.temporaryPassword
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    if (createdAccount) {
        return (
            <div className="employee-form-page">
                <div className="employee-form-card">
                    <div className="form-heading">
                        <div className="form-heading-icon">✓</div>
                        <div>
                            <h2>Employee account created</h2>
                            <p className="form-description">Share these login details securely with the employee.</p>
                        </div>
                    </div>
                    <div className="employee-account-success">
                        <p><strong>Email address</strong></p>
                        <p>{createdAccount.email}</p>
                        <p><strong>Temporary password</strong></p>
                        <p>{createdAccount.temporaryPassword}</p>
                        <p>The employee must change this password and complete onboarding before accessing work features.</p>
                        <button type="button" onClick={() => navigator.clipboard.writeText(createdAccount.temporaryPassword)}>
                            Copy temporary password
                        </button>
                    </div>
                    <div className="form-actions">
                        <button className="form-submit-button" onClick={() => navigate("/admin-onboarding")}>
                            View onboarding
                        </button>
                        <button className="form-cancel-button" onClick={() => navigate("/employees")}>
                            Employee directory
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="employee-form-page">
            <div className="employee-form-card">
                <div className="form-heading">
                    <div className="form-heading-icon">+</div>
                    <div>
                        <h2>Create employee account</h2>
                        <p className="form-description">Create the login account. The employee will complete personal details and documents after signing in. You will add employment details during approval.</p>
                    </div>
                </div>
                {error && <div className="form-error">{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="form-field">
                            <label htmlFor="employee-name">Employee full name</label>
                            <input id="employee-name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required minLength={3} />
                        </div>
                        <div className="form-field">
                            <label htmlFor="employee-email">Company email address</label>
                            <input id="employee-email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required />
                        </div>
                    </div>
                    <div className="onboarding-info-note">
                        Department, designation, joining date, employment type and reporting details will be entered by Admin when reviewing the completed onboarding.
                    </div>
                    <div className="form-actions">
                        <button type="button" className="form-cancel-button" onClick={() => navigate("/employees")} disabled={loading}>Cancel</button>
                        <button type="submit" className="form-submit-button" disabled={loading}>{loading ? "Creating..." : "Create employee account"}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default EmployeeForm;
