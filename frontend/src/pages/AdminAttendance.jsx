
import { useEffect, useState } from "react";

function AdminAttendance() {
    const [employees, setEmployees] = useState([]);
    const [attendance, setAttendance] = useState([]);
    const [todayAttendance, setTodayAttendance] = useState([]);
    const [leaves, setLeaves] = useState([]);
    const [holidays, setHolidays] = useState([]);

    const [selectedEmployee, setSelectedEmployee] = useState("all");

    const [month, setMonth] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    function getToday() {
        return new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date());
    }

    useEffect(() => {
        let active = true;

        async function fetchData() {
            try {
                setError("");

                const token = localStorage.getItem("token");
                const headers = { Authorization: `Bearer ${token}` };
                const currentMonth = getToday().slice(0, 7);

                const requests = [
                    fetch("http://localhost:5000/employees", { headers }),
                    fetch(`http://localhost:5000/attendance/admin?month=${month}`, { headers }),
                    fetch("http://localhost:5000/leave/admin", { headers }),
                    fetch("http://localhost:5000/company-holidays", { headers })
                ];

                if (month !== currentMonth) {
                    requests.push(
                        fetch(`http://localhost:5000/attendance/admin?month=${currentMonth}`, { headers })
                    );
                }

                const responses = await Promise.all(requests);

                for (const response of responses) {
                    if (!response.ok) {
                        throw new Error("Failed to load attendance dashboard data.");
                    }
                }

                const data = await Promise.all(
                    responses.map(response => response.json())
                );

                const [
                    employeeData,
                    attendanceData,
                    leaveData,
                    holidayData,
                    currentAttendanceData
                ] = data;

                if (!active) return;

                setEmployees(
                    Array.isArray(employeeData)
                        ? employeeData
                        : employeeData.employees || []
                );

                setAttendance(attendanceData.attendance || []);

                setTodayAttendance(
                    month === currentMonth
                        ? attendanceData.attendance || []
                        : currentAttendanceData?.attendance || []
                );

                setLeaves(leaveData.leaves || []);
                setHolidays(holidayData.holidays || []);
            } catch (err) {
                if (active) {
                    setError(err.message || "Something went wrong.");
                }
            } finally {
                if (active) setLoading(false);
            }
        }

        setLoading(true);
        fetchData();

        const intervalId = setInterval(fetchData, 60000);

        return () => {
            active = false;
            clearInterval(intervalId);
        };
    }, [month]);

    const today = getToday();

    function getEmployeeId(value) {
        if (!value) return "";
        return String(typeof value === "object" ? value._id : value);
    }

    const selectedEmployees = selectedEmployee === "all"
        ? employees
        : employees.filter(employee => employee._id === selectedEmployee);

    const selectedEmployeeIds = new Set(
        selectedEmployees.map(employee => String(employee._id))
    );

    const todayRecords = todayAttendance.filter(
        record =>
            record.date?.slice(0, 10) === today &&
            selectedEmployeeIds.has(getEmployeeId(record.employeeId))
    );

    const presentIds = new Set(
        todayRecords
            .filter(record => record.status === "Present")
            .map(record => getEmployeeId(record.employeeId))
            .filter(Boolean)
    );

    const presentToday = presentIds.size;

    const leaveIds = new Set(
        leaves
            .filter(leave =>
                leave.status === "Approved" &&
                today >= leave.startDate &&
                today <= leave.endDate &&
                selectedEmployeeIds.has(getEmployeeId(leave.employeeId)) &&
                !presentIds.has(getEmployeeId(leave.employeeId))
            )
            .map(leave => getEmployeeId(leave.employeeId))
            .filter(Boolean)
    );

    const onLeaveToday = leaveIds.size;

    const todayDay = new Date(`${today}T00:00:00Z`).getUTCDay();
    const isWeekend = todayDay === 0 || todayDay === 6;

    const todayHoliday = holidays.find(
        holiday => holiday.date?.slice(0, 10) === today
    );

    const isCompanyHoliday = Boolean(todayHoliday);

    const absentToday = isWeekend || isCompanyHoliday
        ? 0
        : Math.max(
            0,
            selectedEmployees.length - presentIds.size - leaveIds.size
        );

    const filteredAttendance = attendance.filter(record =>
        selectedEmployee === "all" ||
        getEmployeeId(record.employeeId) === selectedEmployee
    );

    function formatTime(time) {
        if (!time) return "-";

        return new Date(time).toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    }

    function formatDate(date) {
        if (!date) return "-";

        const dateOnly = String(date).slice(0, 10);
        const parsedDate = new Date(`${dateOnly}T00:00:00Z`);

        if (Number.isNaN(parsedDate.getTime())) return dateOnly;

        return parsedDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "UTC"
        });
    }

    function formatWorkingTime(minutes) {
        if (minutes == null) return "-";

        return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    }

    function getInitials(name) {
        if (!name) return "U";

        return name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(part => part.charAt(0).toUpperCase())
            .join("");
    }

    function getStatusClass(status) {
        return String(status || "Unknown")
            .toLowerCase()
            .replace(/\s+/g, "-");
    }

    if (loading) {
        return (
            <div className="admin-attendance-loading">
                <div className="attendance-loader"></div>
                <p>Loading attendance records...</p>
            </div>
        );
    }

    return (
        <div className="admin-attendance">

            {/* PAGE HEADER */}
            <div className="attendance-page-header">
                <div>
                    <div className="attendance-breadcrumb">
                        MANAGEMENT <span>/</span> ATTENDANCE
                    </div>

                    <h1>Attendance Records</h1>

                    <p>
                        Monitor employee attendance, working hours and daily status.
                    </p>
                </div>

                <div className="attendance-header-date">
                    <span>Today's Date</span>
                    <strong>{formatDate(today)}</strong>
                    <small>Indian Standard Time</small>
                </div>
            </div>

            {/* ERROR */}
            {error && (
                <div className="attendance-error">
                    <span>{error}</span>
                </div>
            )}

            {/* SUMMARY CARDS */}
            <div className="attendance-summary">

                <div className="attendance-stat-card present-card">
                    <div className="attendance-stat-top">
                        <span className="attendance-stat-label">
                            Present Today
                        </span>
                        <span className="attendance-stat-icon">✓</span>
                    </div>

                    <h2>{presentToday}</h2>

                    <p>Employees checked in</p>
                </div>

                <div className="attendance-stat-card absent-card">
                    <div className="attendance-stat-top">
                        <span className="attendance-stat-label">
                            Absent Today
                        </span>
                        <span className="attendance-stat-icon">–</span>
                    </div>

                    <h2>{absentToday}</h2>

                    <p>Employees not present</p>
                </div>

                <div className="attendance-stat-card leave-card">
                    <div className="attendance-stat-top">
                        <span className="attendance-stat-label">
                            On Leave
                        </span>
                        <span className="attendance-stat-icon">L</span>
                    </div>

                    <h2>{onLeaveToday}</h2>

                    <p>Approved leave requests</p>
                </div>

                <div className="attendance-stat-card total-card">
                    <div className="attendance-stat-top">
                        <span className="attendance-stat-label">
                            Total Employees
                        </span>
                        <span className="attendance-stat-icon">E</span>
                    </div>

                    <h2>{selectedEmployees.length}</h2>

                    <p>Employees in selected view</p>
                </div>

            </div>

            {/* HOLIDAY NOTICE */}
            {(isWeekend || isCompanyHoliday) && (
                <div className="attendance-holiday-notice">
                    <span className="holiday-notice-icon">i</span>

                    <div>
                        <strong>
                            {isCompanyHoliday
                                ? `Company Holiday: ${todayHoliday.name}`
                                : "Weekend Holiday"}
                        </strong>

                        <p>
                            Today's absent count is not calculated as a working day.
                        </p>
                    </div>
                </div>
            )}

            {/* FILTER SECTION */}
            <div className="attendance-filter-panel">

                <div className="attendance-filter-heading">
                    <div>
                        <h3>Filter Records</h3>
                        <p>Choose a month and employee to view attendance.</p>
                    </div>

                    <span className="attendance-auto-refresh">
                        <span></span>
                        Auto refresh: 60 sec
                    </span>
                </div>

                <div className="attendance-filter-controls">

                    <div className="attendance-filter-field">
                        <label htmlFor="attendance-month">
                            Attendance Month
                        </label>

                        <input
                            id="attendance-month"
                            type="month"
                            value={month}
                            onChange={event => setMonth(event.target.value)}
                        />
                    </div>

                    <div className="attendance-filter-field">
                        <label htmlFor="attendance-employee">
                            Employee
                        </label>

                        <select
                            id="attendance-employee"
                            value={selectedEmployee}
                            onChange={event =>
                                setSelectedEmployee(event.target.value)
                            }
                        >
                            <option value="all">All Employees</option>

                            {employees.map(employee => (
                                <option
                                    key={employee._id}
                                    value={employee._id}
                                >
                                    {employee.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <button
                        type="button"
                        className="attendance-reset-button"
                        onClick={() => {
                            setSelectedEmployee("all");
                            setMonth(() => getToday().slice(0, 7));
                        }}
                    >
                        Reset Filters
                    </button>

                </div>
            </div>

            {/* ATTENDANCE TABLE */}
            <div className="attendance-records-section">

                <div className="attendance-records-heading">
                    <div>
                        <h2>Attendance History</h2>
                        <p>
                            Detailed employee check-in and check-out records.
                        </p>
                    </div>

                    <div className="attendance-record-count">
                        <strong>{filteredAttendance.length}</strong>
                        <span>Records</span>
                    </div>
                </div>

                <div className="attendance-table-container">

                    <table className="admin-attendance-table">

                        <thead>
                            <tr>
                                <th>EMPLOYEE</th>
                                <th>DEPARTMENT</th>
                                <th>DATE</th>
                                <th>CHECK IN</th>
                                <th>CHECK OUT</th>
                                <th>WORKING HOURS</th>
                                <th>STATUS</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredAttendance.length === 0 ? (
                                <tr>
                                    <td colSpan="7">
                                        <div className="attendance-empty-state">
                                            <div className="attendance-empty-icon">
                                                —
                                            </div>

                                            <strong>No attendance records found</strong>

                                            <p>
                                                There are no records for the selected
                                                month and employee.
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredAttendance.map(record => {
                                    const employee =
                                        typeof record.employeeId === "object"
                                            ? record.employeeId
                                            : null;

                                    return (
                                        <tr key={record._id}>

                                            <td>
                                                <div className="attendance-employee-cell">
                                                    <div className="attendance-employee-avatar">
                                                        {getInitials(employee?.name)}
                                                    </div>

                                                    <div className="attendance-employee-info">
                                                        <strong>
                                                            {employee?.name || "Unknown Employee"}
                                                        </strong>

                                                        <span>
                                                            {employee?.email || "Employee"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                <span className="attendance-department">
                                                    {employee?.department || "-"}
                                                </span>
                                            </td>

                                            <td>
                                                <span className="attendance-date-value">
                                                    {formatDate(record.date)}
                                                </span>
                                            </td>

                                            <td>
                                                <span className="attendance-time-value">
                                                    {formatTime(record.checkIn)}
                                                </span>
                                            </td>

                                            <td>
                                                <span className="attendance-time-value">
                                                    {formatTime(record.checkOut)}
                                                </span>
                                            </td>

                                            <td>
                                                <span className="attendance-hours-value">
                                                    {formatWorkingTime(record.totalWorkingMinutes)}
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={`attendance-status ${getStatusClass(record.status)}`}
                                                >
                                                    {record.status || "Unknown"}
                                                </span>
                                            </td>

                                        </tr>
                                    );
                                })
                            )}
                        </tbody>

                    </table>
                </div>
            </div>

        </div>
    );
}

export default AdminAttendance;
