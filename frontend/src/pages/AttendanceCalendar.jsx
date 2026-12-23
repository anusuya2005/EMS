
import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
import "./AttendanceCalendar.css";
import { startDate } from "../utils/startDate";

function AttendanceCalendar() {
    const [attendance, setAttendance] = useState([]);
    const [leaves, setLeaves] = useState([]);
    const [holidays, setHolidays] = useState([]);
    const [currentMonth, setCurrentMonth] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [selectedDate, setSelectedDate] = useState("");
    const [joinedOn, setJoinedOn] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const monthValue =
        `${year}-${String(month + 1).padStart(2, "0")}`;

    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());

    useEffect(() => {
        setSelectedDate(today);
    }, []);

    useEffect(() => {
        const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
        fetch(`${API}/users/my-profile`, { headers })
            .then((response) => (response.ok ? response.json() : null))
            .then((profile) => setJoinedOn(startDate(profile)))
            .catch(() => {});
    }, []);

    useEffect(() => {
        let active = true;

        const fetchCalendarData = async () => {
            try {
                setLoading(true);
                setError("");

                const token = localStorage.getItem("token");
                const headers = {
                    Authorization: `Bearer ${token}`
                };

                const [attendanceResponse, leaveResponse, holidayResponse] =
                    await Promise.all([
                        fetch(
                            `${API}/attendance/my-attendance?month=${monthValue}`,
                            { headers }
                        ),
                        fetch(
                            `${API}/leave/my-requests`,
                            { headers }
                        ),
                        fetch(
                            `${API}/company-holidays`,
                            { headers }
                        )
                    ]);

                const [attendanceData, leaveData, holidayData] =
                    await Promise.all([
                        attendanceResponse.json(),
                        leaveResponse.json(),
                        holidayResponse.json()
                    ]);

                if (!attendanceResponse.ok) {
                    throw new Error(
                        attendanceData.message || "Failed to load attendance."
                    );
                }

                if (!leaveResponse.ok) {
                    throw new Error(
                        leaveData.message || "Failed to load leave requests."
                    );
                }

                if (!holidayResponse.ok) {
                    throw new Error(
                        holidayData.message || "Failed to load holidays."
                    );
                }

                if (active) {
                    setAttendance(attendanceData.attendance || []);
                    setLeaves(leaveData.leaves || []);
                    setHolidays(holidayData.holidays || []);
                }
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchCalendarData();

        return () => {
            active = false;
        };
    }, [monthValue]);

    const formatDate = (day) =>
        `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    const getRecord = (date) =>
        attendance.find(record => record.date.slice(0, 10) === date);

    const getHoliday = (date) =>
        holidays.find(holiday => holiday.date === date);

    const getApprovedLeave = (date) =>
        leaves.find(leave =>
            leave.status === "Approved" &&
            leave.startDate <= date &&
            leave.endDate >= date
        );

    const getDayStatus = (date) => {
        const record = getRecord(date);

        // Actual attendance takes priority over calendar classifications.
        if (record?.status === "Present") return "present";

        const holiday = getHoliday(date);
        if (holiday) return "holiday";

        const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
        if (weekday === 0 || weekday === 6) return "holiday";

        if (getApprovedLeave(date)) return "leave";

        if (date < today && date >= joinedOn) return "absent";

        return "";
    };

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();

    const calendarDays = [
        ...Array(firstDay).fill(null),
        ...Array.from({ length: daysInMonth }, (_, index) => index + 1)
    ];

    const selectedRecord = selectedDate ? getRecord(selectedDate) : null;
    const selectedHoliday = selectedDate ? getHoliday(selectedDate) : null;
    const selectedLeave = selectedDate ? getApprovedLeave(selectedDate) : null;
    const selectedWeekday = selectedDate
        ? new Date(`${selectedDate}T00:00:00Z`).getUTCDay()
        : -1;

    const formatTime = (value) => {
        if (!value) return "Not recorded";

        return new Date(value).toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    };

    const formatMinutes = (minutes) => {
        if (minutes === null || minutes === undefined) return "Not available";
        return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    };

    const changeMonth = (amount) => {
        const next = new Date(year, month + amount, 1);
        setCurrentMonth(next);
        setSelectedDate(
            `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`
        );
    };

    return (
        <div className="attendance-page my-calendar">
            <h2>My calendar</h2>

            {error && <p className="attendance-error">{error}</p>}

            <div className="attendance-calendar">
                <div className="calendar-header">
                    <button onClick={() => changeMonth(-1)}>←</button>
                    <h3>
                        {currentMonth.toLocaleDateString("en-IN", {
                            month: "long",
                            year: "numeric"
                        })}
                    </h3>
                    <button onClick={() => changeMonth(1)}>→</button>
                </div>

                {loading ? (
                    <p>Loading attendance...</p>
                ) : (
                    <div className="calendar-grid">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                            <div className="calendar-weekday" key={day}>
                                {day}
                            </div>
                        ))}

                        {calendarDays.map((day, index) => {
                            if (!day) {
                                return (
                                    <div
                                        className="calendar-empty"
                                        key={`empty-${index}`}
                                    />
                                );
                            }

                            const date = formatDate(day);
                            const status = getDayStatus(date);

                            return (
                                <button
                                    key={date}
                                    className={`calendar-day ${status} ${
                                        date === today ? "today" : ""
                                    } ${
                                        date === selectedDate ? "selected" : ""
                                    }`}
                                    onClick={() => setSelectedDate(date)}
                                >
                                    {day}
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="calendar-legend">
                    <span><i className="present-dot"></i> Present</span>
                    <span><i className="absent-dot"></i> Absent</span>
                    <span><i className="leave-dot"></i> Approved Leave</span>
                    <span><i className="holiday-dot"></i> Holiday</span>
                </div>
            </div>

            <div className="attendance-details">
                <h3>{selectedDate ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : "Select a date"}</h3>

                {loading ? (
                    <p>Loading details...</p>
                ) : selectedRecord ? (
                    <div className="details-grid">
                        <p><strong>Status:</strong> {selectedRecord.status}</p>
                        <p><strong>Check-in:</strong> {formatTime(selectedRecord.checkIn)}</p>
                        <p><strong>Check-out:</strong> {formatTime(selectedRecord.checkOut)}</p>
                        <p>
                            <strong>Working time:</strong>{" "}
                            {formatMinutes(selectedRecord.totalWorkingMinutes)}
                        </p>
                    </div>
                ) : selectedHoliday ? (
                    <p>Company holiday: {selectedHoliday.name}</p>
                ) : selectedWeekday === 0 || selectedWeekday === 6 ? (
                    <p>Weekend holiday.</p>
                ) : selectedLeave ? (
                    <p>
                        Approved {selectedLeave.leaveType} leave.
                        {selectedLeave.reason ? ` Reason: ${selectedLeave.reason}` : ""}
                    </p>
                ) : selectedDate < today ? (
                    <p>Absent – No attendance record found.</p>
                ) : selectedDate === today ? (
                    <p>No attendance record yet for today.</p>
                ) : (
                    <p>This date is in the future.</p>
                )}
            </div>
        </div>
    );
}

export default AttendanceCalendar;
