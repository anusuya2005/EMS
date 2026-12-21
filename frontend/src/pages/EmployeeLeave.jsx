
import { useEffect, useState } from "react";
import FilterBar from "../components/FilterBar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
import "./LeaveManagement.css";

function EmployeeLeave() {
    const [leaves, setLeaves] = useState([]);

    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [leaveType, setLeaveType] = useState("Casual");
    const [reason, setReason] = useState("");

    const [loading, setLoading] = useState(true);
    const [leaveFilters, setLeaveFilters] = useState({ status: "", leaveType: "" });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const token = localStorage.getItem("token");

    async function fetchLeaves() {
        const response = await fetch(
            `${API}/leave/my-requests`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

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

                const response = await fetch(
                    `${API}/leave/my-requests`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Unable to load leave requests.");
                }

                if (active) {
                    setLeaves(data.leaves || []);
                }
            } catch (err) {
                if (active) {
                    setError(err.message);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadLeaves();

        return () => {
            active = false;
        };
    }, []);

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setMessage("");

        if (!startDate || !endDate) {
            setError("Please select both start and end dates.");
            return;
        }

        if (endDate < startDate) {
            setError("End date cannot be earlier than start date.");
            return;
        }

        if (reason.trim().length < 5) {
            setError("Please enter a reason with at least 5 characters.");
            return;
        }

        try {
            setSaving(true);

            const response = await fetch(`${API}/leave`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    startDate,
                    endDate,
                    leaveType,
                    reason: reason.trim()
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Leave request failed.");
            }

            setMessage(data.message || "Leave request submitted successfully.");

            setStartDate("");
            setEndDate("");
            setLeaveType("Casual");
            setReason("");

            await fetchLeaves();
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setSaving(false);
        }
    }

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

    const visibleLeaves = leaves.filter(leave =>
        (!leaveFilters.status || leave.status === leaveFilters.status) &&
        (!leaveFilters.leaveType || leave.leaveType === leaveFilters.leaveType)
    );

    return (
        <div className="leave-page">
            <h1>My Leave</h1>

            <section className="leave-form-container">
                <h2>Apply for Leave</h2>

                <form className="leave-form" onSubmit={handleSubmit}>
                    <div>
                        <label>Leave Type</label>

                        <select
                            value={leaveType}
                            onChange={event => setLeaveType(event.target.value)}
                            required
                        >
                            <option value="Casual">Casual Leave</option>
                            <option value="Sick">Sick Leave</option>
                            <option value="Personal">Personal Leave</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label>Start Date</label>

                        <input
                            type="date"
                            value={startDate}
                            onChange={event => setStartDate(event.target.value)}
                            required
                        />
                    </div>

                    <div>
                        <label>End Date</label>

                        <input
                            type="date"
                            value={endDate}
                            min={startDate || undefined}
                            onChange={event => setEndDate(event.target.value)}
                            required
                        />
                    </div>

                    <div>
                        <label>Reason</label>

                        <textarea
                            value={reason}
                            onChange={event => setReason(event.target.value)}
                            placeholder="Enter your reason for leave"
                            rows="4"
                            required
                        />
                    </div>

                    {error && (
                        <p className="leave-error">{error}</p>
                    )}

                    {message && (
                        <p className="leave-success">{message}</p>
                    )}

                    <button type="submit" disabled={saving}>
                        {saving ? "Submitting..." : "Submit Leave Request"}
                    </button>
                </form>
            </section>

            <section className="leave-list-container">
                <h2>My Leave Requests</h2>

                <FilterBar
                    tabs={["", "Pending", "Approved", "Rejected"].map(value => ({
                        value, label: value || "All",
                        count: value ? leaves.filter(leave => leave.status === value).length : leaves.length
                    }))}
                    tabKey="status"
                    values={leaveFilters}
                    onChange={(key, value) => setLeaveFilters(previous => ({ ...previous, [key]: value }))}
                    onClear={() => setLeaveFilters({ status: "", leaveType: "" })}
                    fields={[
                        { key: "leaveType", type: "select", label: "Leave type", allLabel: "All types", options: [...new Set(leaves.map(leave => leave.leaveType).filter(Boolean))].sort() }
                    ]}
                />

                {loading ? (
                    <p>Loading leave requests...</p>
                ) : leaves.length === 0 ? (
                    <p>You have not submitted any leave requests.</p>
                ) : visibleLeaves.length === 0 ? (
                    <p>No leave requests match these filters.</p>
                ) : (
                    <div className="leave-list">
                        {visibleLeaves.map(leave => (
                            <div className="leave-card" key={leave._id}>
                                <h3>{leave.leaveType} Leave</h3>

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
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

export default EmployeeLeave;
