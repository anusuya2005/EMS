
import { startDate } from "../utils/startDate";
import { useEffect, useState } from "react";
import FilterBar from "../components/FilterBar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
import "./AttendanceCalendar.css";
import "./AdminAttendanceCalendar.css";

function AdminAttendanceCalendar() {
    const [employees, setEmployees] = useState([]);
    const [attendanceRecords, setAttendanceRecords] = useState([]);
    const [leaves, setLeaves] = useState([]);
    const [holidays, setHolidays] = useState([]);

    const [selectedEmployee, setSelectedEmployee] = useState("all");
    const [department, setDepartment] = useState("");
    const [currentMonth, setCurrentMonth] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    });

    const [selectedDate, setSelectedDate] = useState("");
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

        async function fetchCalendarData() {
            setLoading(true);
            setError("");

            try {
                const token = localStorage.getItem("token");
                const headers = { Authorization: `Bearer ${token}` };

                const responses = await Promise.all([
                    fetch(`${API}/users`, { headers }),
                    fetch(`${API}/attendance/admin?month=${currentMonth}`, { headers }),
                    fetch(`${API}/leave/admin`, { headers }),
                    fetch(`${API}/company-holidays`, { headers })
                ]);

                for (const response of responses) {
                    if (!response.ok) {
                        throw new Error("Unable to load attendance calendar data.");
                    }
                }

                const [
                    employeeData,
                    attendanceData,
                    leaveData,
                    holidayData
                ] = await Promise.all(responses.map(response => response.json()));

                if (!active) return;

                setEmployees(employeeData.employees || []);
                setAttendanceRecords(attendanceData.attendance || []);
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

        fetchCalendarData();

        return () => {
            active = false;
        };
    }, [currentMonth]);

    function getEmployeeId(value) {
        if (!value) return "";
        return String(typeof value === "object" ? value._id : value);
    }

    function isWeekend(date) {
        const day = new Date(`${date}T00:00:00Z`).getUTCDay();
        return day === 0 || day === 6;
    }

    function getHoliday(date) {
        return holidays.find(holiday => holiday.date === date);
    }

    function getEmployeeAttendance(employeeId, date) {
        return attendanceRecords.find(record =>
            getEmployeeId(record.employeeId) === String(employeeId) &&
            record.date?.slice(0, 10) === date
        );
    }

    function getEmployeeLeave(employeeId, date) {
        return leaves.find(leave =>
            getEmployeeId(leave.employeeId) === String(employeeId) &&
            leave.status === "Approved" &&
            date >= leave.startDate &&
            date <= leave.endDate
        );
    }

    function getEmployeeStatus(employeeId, date) {
        const attendance = getEmployeeAttendance(employeeId, date);

        if (attendance?.status === "Present") {
            return { status: "Present", attendance };
        }

        const holiday = getHoliday(date);

        if (holiday || isWeekend(date)) {
            return {
                status: "Holiday",
                holiday: holiday || null
            };
        }

        const leave = getEmployeeLeave(employeeId, date);

        if (leave) {
            return { status: "Approved Leave", leave };
        }

        const employee = employees.find(item => String(item._id) === String(employeeId));

        if (date < getToday() && date >= startDate(employee)) {
            return { status: "Absent" };
        }

        return { status: "Not marked" };
    }

    // Combined calendar colour when All Employees is selected.
    function getDateStatus(date) {
        const holiday = getHoliday(date);

        if (selectedEmployee !== "all") {
            const result = getEmployeeStatus(selectedEmployee, date);

            if (result.status === "Present") return "present";
            if (result.status === "Holiday") return "holiday";
            if (result.status === "Approved Leave") return "leave";
            if (result.status === "Absent") return "absent";

            return "";
        }

        const statuses = employeesToShow.map(employee =>
            getEmployeeStatus(employee._id, date).status
        );

        if (statuses.includes("Present")) return "present";
        if (holiday || isWeekend(date)) return "holiday";
        if (statuses.includes("Approved Leave")) return "leave";
        if (statuses.includes("Absent")) return "absent";

        return "";
    }

    function getMonthDays() {
        const [year, month] = currentMonth.split("-").map(Number);
        return new Date(Date.UTC(year, month, 0)).getUTCDate();
    }

    function getFirstDay() {
        const [year, month] = currentMonth.split("-").map(Number);
        return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    }

    function formatDate(day) {
        return `${currentMonth}-${String(day).padStart(2, "0")}`;
    }

    function changeMonth(amount) {
        const [year, month] = currentMonth.split("-").map(Number);
        const date = new Date(year, month - 1 + amount, 1);

        setCurrentMonth(
            `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
        );
        setSelectedDate("");
    }

    function getMonthName() {
        const [year, month] = currentMonth.split("-").map(Number);

        return new Date(year, month - 1).toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric"
        });
    }

    function formatTime(value) {
        if (!value) return "Not recorded";

        return new Date(value).toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    }

    function formatWorkingTime(minutes) {
        if (minutes == null || minutes === 0) return "Not completed";

        return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    }

    const selectedHoliday = selectedDate ? getHoliday(selectedDate) : null;

    const departments = [...new Set(employees.map(employee => employee.department).filter(Boolean))].sort();

    // Employees shown on the calendar: the chosen employee and/or department
    const employeesToShow = employees.filter(employee =>
        (selectedEmployee === "all" || employee._id === selectedEmployee) &&
        (!department || employee.department === department)
    );

    const selectedEmployeeName =
        employees.find(employee => employee._id === selectedEmployee)?.name;

    return (
        <div className="attendance-page admin-calendar-page">
            <h2>Calendar</h2>

            <FilterBar
                values={{ employee: selectedEmployee === "all" ? "" : selectedEmployee, department }}
                onChange={(key, value) => {
                    if (key === "employee") setSelectedEmployee(value || "all");
                    else {
                        setDepartment(value);
                        setSelectedEmployee("all");
                    }
                    setSelectedDate("");
                }}
                onClear={() => { setSelectedEmployee("all"); setDepartment(""); setSelectedDate(""); }}
                summary={`${employeesToShow.length} employee${employeesToShow.length === 1 ? "" : "s"} shown`}
                fields={[
                    { key: "department", type: "select", label: "Department", allLabel: "All departments", options: departments },
                    { key: "employee", type: "select", label: "Employee", allLabel: "All employees", options: employees
                        .filter(employee => !department || employee.department === department)
                        .map(employee => ({ value: employee._id, label: employee.name })) }
                ]}
            />

            {error && <p className="attendance-error">{error}</p>}

            {loading ? (
                <p>Loading attendance calendar...</p>
            ) : (
                <>
                    <div className="attendance-calendar">
                        <div className="calendar-header">
                            <button onClick={() => changeMonth(-1)}>
                                Previous
                            </button>

                            <h3>{getMonthName()}</h3>

                            <button onClick={() => changeMonth(1)}>
                                Next
                            </button>
                        </div>

                        <div className="calendar-grid">
                            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                                <div className="calendar-weekday" key={day}>
                                    {day}
                                </div>
                            ))}

                            {Array.from({ length: getFirstDay() }).map((_, index) => (
                                <div className="calendar-empty" key={`empty-${index}`} />
                            ))}

                            {Array.from({ length: getMonthDays() }).map((_, index) => {
                                const day = index + 1;
                                const date = formatDate(day);
                                const status = getDateStatus(date);

                                return (
                                    <button
                                        key={date}
                                        className={[
                                            "calendar-day",
                                            status,
                                            date === getToday() ? "today" : "",
                                            date === selectedDate ? "selected" : ""
                                        ].filter(Boolean).join(" ")}
                                        onClick={() => setSelectedDate(date)}
                                    >
                                        {day}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="calendar-legend">
                            <span><i className="present-dot" /> Present</span>
                            <span><i className="absent-dot" /> Absent</span>
                            <span><i className="leave-dot" /> Approved Leave</span>
                            <span><i className="holiday-dot" /> Holiday</span>
                        </div>

                        {selectedEmployee === "all" && (
                            <p>
                                Calendar colours show a combined daily status.
                                Select a date to view each employee separately.
                            </p>
                        )}
                    </div>

                    {selectedDate && (
                        <div className="attendance-details">
                            <h3>Attendance details for {selectedDate}</h3>

                            {selectedHoliday && (
                                <div className="admin-calendar-record">
                                    <h4>Company Holiday</h4>
                                    <p>{selectedHoliday.name}</p>
                                    {selectedHoliday.description && (
                                        <p>{selectedHoliday.description}</p>
                                    )}
                                </div>
                            )}

                            {isWeekend(selectedDate) && (
                                <div className="admin-calendar-record">
                                    <h4>Weekly Holiday</h4>
                                    <p>
                                        {new Date(`${selectedDate}T00:00:00Z`)
                                            .toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" })}
                                    </p>
                                </div>
                            )}

                            {employeesToShow.length === 0 ? (
                                <p>No employees found.</p>
                            ) : (
                                employeesToShow.map(employee => {
                                    const result = getEmployeeStatus(employee._id, selectedDate);
                                    const record = result.attendance;
                                    const leave = result.leave;

                                    return (
                                        <div
                                            className="admin-calendar-record"
                                            key={employee._id}
                                        >
                                            <h4>{employee.name}</h4>

                                            <p>
                                                <strong>Department:</strong>{" "}
                                                {employee.department || "-"}
                                            </p>

                                            <p>
                                                <strong>Status:</strong>{" "}
                                                {result.status}
                                            </p>

                                            {record && (
                                                <>
                                                    <p>
                                                        <strong>Check-in:</strong>{" "}
                                                        {formatTime(record.checkIn)}
                                                    </p>
                                                    <p>
                                                        <strong>Check-out:</strong>{" "}
                                                        {formatTime(record.checkOut)}
                                                    </p>
                                                    <p>
                                                        <strong>Working time:</strong>{" "}
                                                        {formatWorkingTime(record.totalWorkingMinutes)}
                                                    </p>
                                                </>
                                            )}

                                            {leave && (
                                                <>
                                                    <p>
                                                        <strong>Leave type:</strong>{" "}
                                                        {leave.leaveType}
                                                    </p>
                                                    <p>
                                                        <strong>Reason:</strong>{" "}
                                                        {leave.reason}
                                                    </p>
                                                </>
                                            )}
                                        </div>
                                    );
                                })
                            )}

                            {selectedEmployee !== "all" && (
                                <p>
                                    <strong>Selected employee:</strong>{" "}
                                    {selectedEmployeeName || "Employee"}
                                </p>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default AdminAttendanceCalendar;
