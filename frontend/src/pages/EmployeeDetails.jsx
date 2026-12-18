import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import ProfileView from "../components/ProfileView";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// Admin page: shows everything about ONE employee.
function EmployeeDetails() {
    const { id } = useParams(); // the :id from the URL /employees/:id
    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        const fetchEmployee = async () => {
            try {
                setLoading(true);
                setError("");
                const token = localStorage.getItem("token");
                const response = await fetch(`${API}/employees/${id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Employee not found");
                if (active) setEmployee(data);
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchEmployee();
        return () => { active = false; };
    }, [id]);

    if (loading) return <div className="pv-page">Loading employee details...</div>;

    if (error) {
        return (
            <div className="pv-page">
                <h2>{error}</h2>
                <Link to="/employees">Back to Employees</Link>
            </div>
        );
    }

    return (
        <>
            <div className="pv-page" style={{ paddingBottom: 0 }}>
                <div className="pv-top">
                    <Link to="/employees" className="pv-back">← Back to Employee Directory</Link>
                </div>
            </div>
            <ProfileView
                employee={employee}
                showSalary
                documentUrl={(doc) => `${API}/users/admin/onboarding/${employee._id}/documents/${doc._id}`}
            />
        </>
    );
}

export default EmployeeDetails;
