
import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
import "./LeaveManagement.css";

function AdminLeaveManagement() {
    const [leaves, setLeaves] = useState([]);
    const [filter, setFilter] = useState("All");

    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const token = localStorage.getItem("token");

    async function fetchLeaves() {
        const response = await fetch(`${API}/leave/admin`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load leave requests.");
        }

        setLeaves(data.leaves || []);
    }

    useEffect(() => {
        let active = true;

        async function loadLeaves() {
            try {
                setLoading(true);
                setError("");

                const response = await fetch(`${API}/leave/admin`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Unable to load leave requests.");
                }

                if (active) {
                    setLeaves(data.leaves || []);
                }
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        }

        loadLeaves();

        return () => {
            active = false;
        };
    }, []);

    async function updateLeaveStatus(id, status) {
        const action = `${id}-${status}`;

        const confirmed = window.confirm(
            `Are you sure you want to ${status.toLowerCase()} this leave request?`
        );

        if (!confirmed) return;

        try {
            setActionLoading(action);
            setError("");
            setMessage("");

            const response = await fetch(
                `${API}/leave/${id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ status })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to update leave status.");
            }

            setMessage(data.message || `Leave request ${status.toLowerCase()} successfully.`);

            await fetchLeaves();
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setActionLoading("");
        }
    }

    const pendingCount = leaves.filter(leave => leave.status === "Pending").length;
    const approvedCount = leaves.filter(leave => leave.status === "Approved").length;
    const rejectedCount = leaves.filter(leave => leave.status === "Rejected").length;

    const filteredLeaves = filter === "All"
        ? leaves
        : leaves.filter(leave => leave.status === filter);

    function formatDate(date) {
        if (!date) return "-";

        const [year, month, day] = date.slice(0, 10).split("-");
        return `${day}-${month}-${year}`;
    }

    function getStatusClass(status) {
        switch (status) {
            case "Approved":
                return "approved";
            case "Rejected":
                return "rejected";
            default:
                return "pending";
        }
    }

    return (
        <div className="leave-page admin-leave-page">
            <h1>Leave Management</h1>

            {error && <p className="leave-error">{error}</p>}
            {message && <p className="leave-success">{message}</p>}

            <div className="leave-summary">
                <div className="leave-summary-card">
                    <h3>Total Requests</h3>
                    <h2>{leaves.length}</h2>
                </div>

                <div className="leave-summary-card">
                    <h3>Pending</h3>
                    <h2>{pendingCount}</h2>
                </div>

                <div className="leave-summary-card">
                    <h3>Approved</h3>
                    <h2>{approvedCount}</h2>
                </div>

                <div className="leave-summary-card">
                    <h3>Rejected</h3>
                    <h2>{rejectedCount}</h2>
                </div>
            </div>

            <div className="leave-filter">
                <label>Filter Requests</label>

                <select
                    value={filter}
                    onChange={event => setFilter(event.target.value)}
                >
                    <option value="All">All Requests</option>
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                </select>
            </div>

            <section className="leave-list-container">
                <h2>Employee Leave Requests</h2>

                {loading ? (
                    <p>Loading leave requests...</p>
                ) : filteredLeaves.length === 0 ? (
                    <p>No leave requests found.</p>
                ) : (
                    <div className="leave-list">
                        {filteredLeaves.map(leave => (
                            <div className="leave-card" key={leave._id}>
                                <h3>
                                    {leave.employeeId?.name || "Unknown Employee"}
                                </h3>

                                <p>
                                    <strong>Department:</strong>{" "}
                                    {leave.employeeId?.department || "-"}
                                </p>

                                <p>
                                    <strong>Email:</strong>{" "}
                                    {leave.employeeId?.email || "-"}
                                </p>

                                <p>
                                    <strong>Leave Type:</strong> {leave.leaveType}
                                </p>

                                <p>
                                    <strong>Start Date:</strong>{" "}
                                    {formatDate(leave.startDate)}
                                </p>

                                <p>
                                    <strong>End Date:</strong>{" "}
                                    {formatDate(leave.endDate)}
                                </p>

                                <p>
                                    <strong>Reason:</strong> {leave.reason}
                                </p>

                                <p>
                                    <strong>Status:</strong>{" "}
                                    <span className={`leave-status ${getStatusClass(leave.status)}`}>
                                        {leave.status}
                                    </span>
                                </p>

                                {leave.reviewedAt && (
                                    <p>
                                        <strong>Reviewed on:</strong>{" "}
                                        {new Date(leave.reviewedAt).toLocaleDateString("en-IN")}
                                    </p>
                                )}

                                {leave.status === "Pending" && (
                                    <div className="leave-actions">
                                        <button
                                            type="button"
                                            disabled={Boolean(actionLoading)}
                                            onClick={() => updateLeaveStatus(leave._id, "Approved")}
                                        >
                                            {actionLoading === `${leave._id}-Approved`
                                                ? "Approving..."
                                                : "Approve"}
                                        </button>

                                        <button
                                            type="button"
                                            disabled={Boolean(actionLoading)}
                                            onClick={() => updateLeaveStatus(leave._id, "Rejected")}
                                        >
                                            {actionLoading === `${leave._id}-Rejected`
                                                ? "Rejecting..."
                                                : "Reject"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

export default AdminLeaveManagement;
