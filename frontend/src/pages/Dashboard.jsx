import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Dashboard() {
    // 1. State: the data we show on the screen
    const [employees, setEmployees] = useState([]);
    const [attendance, setAttendance] = useState([]);
    const [leaves, setLeaves] = useState([]);
    const [error, setError] = useState("");

    // Today's date in India, like 2026-12-22
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

    // 2. Ask the server for the data when the page opens
    useEffect(() => {
        async function loadData() {
            const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };

            try {
                const [employeeRes, attendanceRes, leaveRes] = await Promise.all([
                    fetch(`${API}/employees`, { headers }),
                    fetch(`${API}/attendance/admin?month=${today.slice(0, 7)}`, { headers }),
                    fetch(`${API}/leave/admin`, { headers })
                ]);

                if (!employeeRes.ok || !attendanceRes.ok || !leaveRes.ok) {
                    throw new Error("Could not load the dashboard.");
                }

                setEmployees(await employeeRes.json());
                setAttendance((await attendanceRes.json()).attendance || []);
                setLeaves((await leaveRes.json()).leaves || []);
            } catch (err) {
                setError(err.message);
            }
        }

        loadData();
    }, [today]);

    // 3. Count things from the data
    const presentToday = attendance.filter(
        (record) => record.employeeId && record.date.slice(0, 10) === today && record.status === "Present"
    ).length;

    const onLeaveToday = leaves.filter(
        (leave) => leave.status === "Approved" && leave.startDate.slice(0, 10) <= today && leave.endDate.slice(0, 10) >= today
    ).length;

    const pendingLeaves = leaves.filter((leave) => leave.status === "Pending");

    // Example result: { IT: 2, HR: 1 }
    const departmentCounts = {};
    employees.forEach((employee) => {
        const name = employee.department || "Not assigned";
        departmentCounts[name] = (departmentCounts[name] || 0) + 1;
    });

    // 4. Show it
    return (
        <div className="dashboard">
            <h2>Dashboard</h2>
            {error && <p>{error}</p>}

            <div className="dashboard-cards">
                <div className="dashboard-card">
                    <h3>Total Employees</h3>
                    <h2>{employees.length}</h2>
                </div>
                <div className="dashboard-card">
                    <h3>Present Today</h3>
                    <h2>{presentToday}</h2>
                </div>
                <div className="dashboard-card">
                    <h3>On Leave Today</h3>
                    <h2>{onLeaveToday}</h2>
                </div>
                <div className="dashboard-card">
                    <h3>Pending Leave Requests</h3>
                    <h2>{pendingLeaves.length}</h2>
                </div>
            </div>

            <div className="simple-box">
                <h3>Employees by department</h3>
                <table className="simple-table">
                    <thead>
                        <tr><th>Department</th><th>Employees</th></tr>
                    </thead>
                    <tbody>
                        {Object.entries(departmentCounts).map(([name, count]) => (
                            <tr key={name}><td>{name}</td><td>{count}</td></tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="simple-box">
                <h3>Leave requests waiting</h3>
                {pendingLeaves.length === 0 ? <p>No pending requests.</p> : (
                    <table className="simple-table">
                        <thead>
                            <tr><th>Employee</th><th>Type</th><th>From</th><th>To</th></tr>
                        </thead>
                        <tbody>
                            {pendingLeaves.map((leave) => (
                                <tr key={leave._id}>
                                    <td>{leave.employeeId?.name}</td>
                                    <td>{leave.leaveType}</td>
                                    <td>{leave.startDate.slice(0, 10)}</td>
                                    <td>{leave.endDate.slice(0, 10)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                <Link to="/admin-leaves">Open leave requests</Link>
            </div>
        </div>
    );
}

export default Dashboard;
