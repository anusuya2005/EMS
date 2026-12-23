import { useEffect, useState } from "react";
import MonthCalendar, { MonthNav, isWeekend, monthDates } from "../components/MonthCalendar";
import { startDate } from "../utils/startDate";
import { todayIso, niceDate, clock, hoursText } from "../utils/format";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const STATE = { Present: "present", Absent: "absent", "On leave": "on-leave" };

function AttendanceCalendar() {
    const today = todayIso();
    const [month, setMonth] = useState(today.slice(0, 7));
    const [selected, setSelected] = useState(today);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
        const get = async (path) => {
            const response = await fetch(`${API}${path}`, { headers });
            const body = await response.json();
            if (!response.ok) throw new Error(body.message || "Unable to load your calendar.");
            return body;
        };
        Promise.all([
            get(`/attendance/my-attendance?month=${month}`),
            get("/leave/my-requests"),
            get("/company-holidays"),
            get("/users/my-profile")
        ])
            .then(([attendance, leaves, holidays, profile]) => active && setData({
                month,
                records: attendance.attendance || [],
                leaves: leaves.leaves || [],
                holidays: holidays.holidays || [],
                joined: startDate(profile)
            }))
            .catch((err) => active && setError(err.message));
        return () => { active = false; };
    }, [month]);

    const changeMonth = (next) => {
        setMonth(next);
        setSelected(next === today.slice(0, 7) ? today : `${next}-01`);
    };

    // what happened on one date
    const dayOf = (date) => {
        if (data?.month !== month) return { status: "" };
        const record = data.records.find((item) => item.date.slice(0, 10) === date);
        const holiday = data.holidays.find((item) => item.date.slice(0, 10) === date);
        const leave = data.leaves.find((item) =>
            item.status === "Approved" && item.startDate.slice(0, 10) <= date && item.endDate.slice(0, 10) >= date);
        if (record?.checkIn) return { status: "Present", record };
        if (holiday) return { status: "Holiday", holiday, off: true };
        if (isWeekend(date)) return { status: "Weekend", off: true };
        if (leave) return { status: "On leave", leave };
        if (date < today && date >= data.joined) return { status: "Absent" };
        return { status: "" };
    };

    const cell = (date) => {
        const { status, record, holiday, off } = dayOf(date);
        const lines = [];
        if (record) {
            lines.push({ tone: "good", text: "Present" });
            lines.push({ tone: "plain", text: record.totalWorkingMinutes ? hoursText(record.totalWorkingMinutes) : clock(record.checkIn) });
        }
        if (holiday) lines.push({ tone: "info", text: holiday.name });
        if (status === "On leave") lines.push({ tone: "warn", text: "Leave" });
        if (status === "Absent") lines.push({ tone: "bad", text: "Absent" });
        return { off, lines };
    };

    const statuses = monthDates(month).map((date) => dayOf(date).status);
    const count = (status) => statuses.filter((item) => item === status).length;
    const day = dayOf(selected);

    return (
        <div className="dash emp cal-page">
            <header className="dash-header">
                <div>
                    <h1>My calendar</h1>
                    <p>Your attendance, leave and holidays</p>
                </div>
                <MonthNav month={month} thisMonth={today.slice(0, 7)} onChange={changeMonth} />
            </header>

            {error && <div className="emp-alert error">{error}</div>}

            <div className="summary">
                <div><span>Present</span><strong>{count("Present")}</strong><small>days this month</small></div>
                <div><span>Absent</span><strong>{count("Absent")}</strong><small>days this month</small></div>
                <div><span>On leave</span><strong>{count("On leave")}</strong><small>approved days</small></div>
                <div><span>Holidays</span><strong>{count("Holiday")}</strong><small>besides weekends</small></div>
            </div>

            <div className="dash-grid">
                <div className="dash-main">
                    <section>
                        <MonthCalendar month={month} today={today} selected={selected} onSelect={setSelected} dayInfo={cell} />
                    </section>
                </div>

                <aside className="dash-side">
                    <section>
                        <div className="sec-head">
                            <h2>{niceDate(selected, { weekday: "long", day: "numeric", month: "long" })}</h2>
                            {day.status && <span className={`state ${STATE[day.status] || ""}`}>{day.status}</span>}
                        </div>
                        {day.record ? (
                            <div className="day-lines">
                                <div><span>Check in</span><strong>{clock(day.record.checkIn)}</strong></div>
                                <div><span>Check out</span><strong>{clock(day.record.checkOut)}</strong></div>
                                <div><span>Worked</span><strong>{hoursText(day.record.totalWorkingMinutes || 0)}</strong></div>
                            </div>
                        ) : day.leave ? (
                            <p className="dash-empty">{day.leave.leaveType} leave. {day.leave.reason}</p>
                        ) : day.holiday ? (
                            <p className="dash-empty">{day.holiday.name}</p>
                        ) : (
                            <p className="dash-empty">{selected > today ? "This day has not come yet." : "No check in on this day."}</p>
                        )}
                    </section>
                </aside>
            </div>
        </div>
    );
}

export default AttendanceCalendar;
