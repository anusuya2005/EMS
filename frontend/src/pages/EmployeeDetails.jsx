
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";

function EmployeeDetails() {
    const { id } = useParams();

    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        fetchEmployee();
    }, [id]);

    const fetchEmployee = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            const response = await fetch(
                `http://localhost:5000/employees/${id}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Employee not found");
            }

            setEmployee(data);

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="employee-details">
                Loading employee details...
            </div>
        );
    }

    if (error) {
        return (
            <div className="employee-details">
                <h2>{error}</h2>
                <Link to="/employees">Back to Employees</Link>
            </div>
        );
    }

    return (
        <div className="employee-details">

            <div className="details-header">
                <div>
                    <h2>Employee Details</h2>
                    <p>View complete employee information.</p>
                </div>

                <Link to="/employees" className="back-button">
                    Back to Employees
                </Link>
            </div>

            <div className="employee-profile">

                <div className="employee-avatar">
                    {employee.name?.charAt(0).toUpperCase()}
                </div>

                <h3>{employee.name}</h3>
                <p>{employee.department}</p>

            </div>

            <div className="details-grid">

                <div className="detail-item">
                    <span>Employee ID</span>
                    <strong>{employee._id}</strong>
                </div>

                <div className="detail-item">
                    <span>Full Name</span>
                    <strong>{employee.name}</strong>
                </div>

                <div className="detail-item">
                    <span>Email Address</span>
                    <strong>{employee.email}</strong>
                </div>

                <div className="detail-item">
                    <span>Department</span>
                    <strong>{employee.department}</strong>
                </div>

                <div className="detail-item">
                    <span>Age</span>
                    <strong>{employee.age}</strong>
                </div>

                <div className="detail-item">
                    <span>Salary</span>
                    <strong>
                        ₹{Number(employee.salary || 0).toLocaleString("en-IN")}
                    </strong>
                </div>

            </div>

        </div>
    );
}

export default EmployeeDetails;
