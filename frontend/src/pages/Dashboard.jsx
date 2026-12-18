
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Dashboard() {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        fetchEmployees();
    }, []);

    // Fetch employees from backend
  
const fetchEmployees = async () => {
    try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("token");

        const response = await fetch(`${API}/employees`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Failed to fetch employees");
        }

        const data = await response.json();
        setEmployees(data);

    } catch (error) {
        setError(error.message);
    } finally {
        setLoading(false);
    }
};


    // Dashboard statistics
    const totalEmployees = employees.length;

    const totalDepartments = new Set(
        employees
            .map(employee => employee.department?.trim())
            .filter(Boolean)
    ).size;

    const totalSalary = employees.reduce(
        (total, employee) => total + (Number(employee.salary) || 0),
        0
    );

    const averageSalary = totalEmployees > 0
        ? totalSalary / totalEmployees
        : 0;

    // Calculate employees in each department
    const departmentCounts = employees.reduce((counts, employee) => {
        const department = employee.department?.trim();

        if (department) {
            counts[department] = (counts[department] || 0) + 1;
        }

        return counts;
    }, {});

    const departmentColors = [
        "#4F7DF3",
        "#16A085",
        "#F39C12",
        "#9B59B6",
        "#E76F51",
        "#3498DB"
    ];

    if (loading) {
        return <div className="dashboard">Loading dashboard...</div>;
    }

    if (error) {
        return (
            <div className="dashboard">
                <h2>Dashboard</h2>
                <p>{error}</p>
                <button onClick={fetchEmployees}>Try Again</button>
            </div>
        );
    }

    return (
        <div className="dashboard">

            <h2>Dashboard</h2>
            <p>Welcome to Employee Management System.</p>

            {/* Dashboard Statistics */}
            <div className="dashboard-cards">

                <div className="dashboard-card">
                    <h3>Total Employees</h3>
                    <h2>{totalEmployees}</h2>
                </div>

                <div className="dashboard-card">
                    <h3>Total Departments</h3>
                    <h2>{totalDepartments}</h2>
                </div>

                <div className="dashboard-card">
                    <h3>Total Salary</h3>
                    <h2>₹{totalSalary.toLocaleString("en-IN")}</h2>
                </div>

                <div className="dashboard-card">
                    <h3>Average Salary</h3>
                    <h2>₹{Math.round(averageSalary).toLocaleString("en-IN")}</h2>
                </div>

            </div>

            {/* Department Distribution */}
            <div className="department-overview">

                <div className="section-heading">
                    <h3>Department Distribution</h3>
                    <Link to="/employees">View Employees</Link>
                </div>

                {totalEmployees === 0 || totalDepartments === 0 ? (
                    <p>No department data available.</p>
                ) : (
                    <div className="department-chart">

                        <div className="department-bars">

                            {Object.entries(departmentCounts).map(
                                ([department, count], index) => {

                                    const percentage =
                                        (count / totalEmployees) * 100;

                                    return (
                                        <div className="department-item" key={department}>

                                            <div className="department-info">
                                                <span>{department}</span>
                                                <span>
                                                    {count} employees ({Math.round(percentage)}%)
                                                </span>
                                            </div>

                                            <div className="department-progress">
                                                <div
                                                    className="department-progress-fill"
                                                    style={{
                                                        width: `${percentage}%`,
                                                        backgroundColor: departmentColors[
                                                            index % departmentColors.length
                                                        ]
                                                    }}
                                                ></div>
                                            </div>

                                        </div>
                                    );
                                }
                            )}

                        </div>

                    </div>
                )}

            </div>

        </div>
    );
}

export default Dashboard;
