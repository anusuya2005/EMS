
import { useState } from "react";
import { useNavigate } from "react-router-dom";

function EmployeeForm() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        age: "",
        department: "",
        salary: ""
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [createdAccount, setCreatedAccount] = useState(null);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData(prev => ({
            ...prev,
            [name]: value
        }));

        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (formData.name.trim().length < 3) {
            setError("Name must contain at least 3 characters.");
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
            setError("Please enter a valid email address.");
            return;
        }

        if (
            formData.age === "" ||
            !Number.isInteger(Number(formData.age)) ||
            Number(formData.age) < 18
        ) {
            setError("Employee age must be 18 or above.");
            return;
        }

        if (!formData.department) {
            setError("Please select a department.");
            return;
        }

        if (
            formData.salary === "" ||
            !Number.isFinite(Number(formData.salary)) ||
            Number(formData.salary) < 0
        ) {
            setError("Please enter a valid salary.");
            return;
        }

        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            const response = await fetch(
                "http://localhost:5000/employees",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        ...formData,
                        name: formData.name.trim(),
                        email: formData.email.trim(),
                        age: Number(formData.age),
                        salary: Number(formData.salary)
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to create employee."
                );
            }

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

    const handleCopyPassword = async () => {
        try {
            await navigator.clipboard.writeText(
                createdAccount.temporaryPassword
            );
        } catch (error) {
            setError("Unable to copy password. Please copy it manually.");
        }
    };

    if (createdAccount) {
        return (
            <div className="employee-form-page">
                <div className="employee-form-card">

                    <div className="form-heading">
                        <div className="form-heading-icon">✓</div>

                        <div>
                            <h2>Employee Created Successfully!</h2>
                            <p className="form-description">
                                The employee login account is ready.
                            </p>
                        </div>
                    </div>

                    <div className="employee-account-success">
                        <p>
                            <strong>Email Address:</strong>
                        </p>
                        <p>{createdAccount.email}</p>

                        <p>
                            <strong>Temporary Password:</strong>
                        </p>

                        <p>{createdAccount.temporaryPassword}</p>

                        <p>
                            The employee must change this password
                            during their first login.
                        </p>

                        <button
                            type="button"
                            onClick={handleCopyPassword}
                        >
                            Copy Temporary Password
                        </button>
                    </div>

                    <div className="form-actions">
                        <button
                            type="button"
                            className="form-submit-button"
                            onClick={() => navigate("/employees")}
                        >
                            Go to Employee List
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
                        <h2>Add New Employee</h2>
                        <p className="form-description">
                            Enter employee details. A login account
                            will be created automatically.
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="form-error">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>

                    <div className="form-grid">

                        <div className="form-field">
                            <label htmlFor="employee-name">Full Name</label>
                            <input
                                id="employee-name"
                                type="text"
                                name="name"
                                placeholder="Enter employee name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="employee-email">Email Address</label>
                            <input
                                id="employee-email"
                                type="email"
                                name="email"
                                placeholder="Enter email address"
                                value={formData.email}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="employee-age">Age</label>
                            <input
                                id="employee-age"
                                type="number"
                                name="age"
                                placeholder="Enter age"
                                min="18"
                                step="1"
                                value={formData.age}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="employee-department">Department</label>
                            <select
                                id="employee-department"
                                name="department"
                                value={formData.department}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select Department</option>
                                <option value="IT">IT</option>
                                <option value="HR">HR</option>
                                <option value="Finance">Finance</option>
                                <option value="Marketing">Marketing</option>
                                <option value="Sales">Sales</option>
                                <option value="Operations">Operations</option>
                            </select>
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="employee-salary">Salary (₹)</label>
                            <input
                                id="employee-salary"
                                type="number"
                                name="salary"
                                placeholder="Enter monthly salary"
                                min="0"
                                step="any"
                                value={formData.salary}
                                onChange={handleChange}
                                required
                            />
                        </div>

                    </div>

                    <div className="form-actions">
                        <button
                            type="button"
                            className="form-cancel-button"
                            onClick={() => navigate("/employees")}
                            disabled={loading}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="form-submit-button"
                            disabled={loading}
                        >
                            {loading ? "Creating Employee..." : "Create Employee"}
                        </button>
                    </div>

                </form>
            </div>
        </div>
    );
}

export default EmployeeForm;
