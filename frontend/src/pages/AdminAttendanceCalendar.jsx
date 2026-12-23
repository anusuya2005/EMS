import { useEffect, useMemo, useState } from "react";
import FilterBar from "../components/FilterBar";
import MonthCalendar, { MonthNav, isWeekend, monthDates } from "../components/MonthCalendar";
import { startDate } from "../utils/startDate";
import { todayIso, niceDate, clock } from "../utils/format";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const STATE = { Present: "present", Absent: "absent", "On leave": "on-leave" };
const LIMIT = 50; // names listed at once; search finds the rest
const idOf = (value) => String(value?._id || value || "");

// put the server data into Maps, so finding one person's day is instant
const prepare = (month, employees, attendance, leaves, holidays) => {
    const leavesOf = new Map();
    for (const leave of leaves.filter((item) => item.status === "Approved")) {
        const id = idOf(leave.employeeId);
        leavesOf.set(id, [...(leavesOf.get(id) || []), leave]);
    }
    return {
        month,
        people: employees.map((employee) => ({
            id: idOf(employee),
            name: employee.name,
            department: employee.department || "",
            joined: startDate(employee)
        })),
        records: new Map(attendance.map((record) => [`${idOf(record.employeeId)}|${record.date.slice(0, 10)}`, record])),
        leavesOf,
        holidays: new Map(holidays.map((holiday) => [holiday.date.slice(0, 10), holiday]))
    };
};

function AdminAttendanceCalendar() {
    const today = todayIso();
    const [month, setMonth] = useState(today.slice(0, 7));
    const [selected, setSelected] = useState(today);
    const [department, setDepartment] = useState("");
    const [employeeId, setEmployeeId] = useState("");
    const [tab, setTab] = useState("All");
    const [search, setSearch] = useState("");
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
        const get = async (path) => {
            const response = await fetch(`${API}${path}`, { headers });
            const body = await response.json();
            if (!response.ok) throw new Error(body.message || "Unable to load the calendar.");
            return body;
        };
        Promise.all([get("/users"), get(`/attendance/admin?month=${month}`), get("/leave/admin"), get("/company-holidays")])
            .then(([users, attendance, leaves, holidays]) => active && setData(
                prepare(month, users.employees || [], attendance.attendance || [], leaves.leaves || [], holidays.holidays || [])))
            .catch((err) => active && setError(err.message));
        return () => { active = false; };
    }, [month]);

    const ready = data?.month === month;
    const shown = useMemo(() => (data?.people || []).filter((person) =>
        (!department || person.department === department) && (!employeeId || person.id === employeeId)
    ), [data, department, employeeId]);

    // one person on one date
    const statusOf = (person, date) => {
        const record = data.records.get(`${person.id}|${date}`);
        if (record?.checkIn) return { status: "Present", record };
        if (data.holidays.has(date) || isWeekend(date)) return { status: "Day off" };
        const leave = data.leavesOf.get(person.id)?.find((item) => date >= item.startDate.slice(0, 10) && date <= item.endDate.slice(0, 10));
        if (leave) return { status: "On leave", leave };
        if (date < today) return { status: "Absent" };
        return { status: date === today ? "Not checked in" : "Coming up" };
    };
    const joinedBy = (date) => shown.filter((person) => date >= person.joined);

    const cells = useMemo(() => {
        if (!ready) return new Map();
        return new Map(monthDates(month).map((date) => {
            const holiday = data.holidays.get(date);
            const totals = {};
            for (const person of joinedBy(date)) {
                const { status } = statusOf(person, date);
                totals[status] = (totals[status] || 0) + 1;
            }
            const lines = holiday ? [{ tone: "info", text: holiday.name }] : [];
            // one person: write the word; many people: write how many
            const add = (status, tone, one, many) => {
                if (totals[status]) lines.push({ tone, text: employeeId ? one : `${totals[status]} ${many}` });
            };
            add("Present", "good", "Present", "present");
            add("On leave", "warn", "Leave", "leave");
            add("Absent", "bad", "Absent", "absent");
            return [date, { off: Boolean(holiday) || isWeekend(date), lines }];
        }));
        // statusOf and joinedBy only use the values listed here
    }, [data, shown, month, employeeId, ready]); // eslint-disable-line react-hooks/exhaustive-deps

    const changeMonth = (next) => {
        setMonth(next);
        setSelected(next === today.slice(0, 7) ? today : `${next}-01`);
        setTab("All");
    };

    const everyone = ready ? joinedBy(selected).map((person) => ({ ...person, ...statusOf(person, selected) })) : [];
    const count = (status) => everyone.filter((person) => person.status === status).length;
    const missing = selected >= today ? "Not checked in" : "Absent";
    const words = search.trim().toLowerCase();
    const listed = everyone.filter((person) =>
        (tab === "All" || person.status === tab) && person.name.toLowerCase().includes(words));
    const departments = [...new Set((data?.people || []).map((person) => person.department).filter(Boolean))].sort();
    const holiday = data?.holidays.get(selected);

    return (
        <div className="dash emp cal-page">
            <header className="dash-header">
                <div>
                    <h1>Calendar</h1>
                    <p>Click a day to see who was present, absent or on leave</p>
                </div>
                <MonthNav month={month} thisMonth={today.slice(0, 7)} onChange={changeMonth} />
            </header>

            {error && <div className="emp-alert error">{error}</div>}

            <FilterBar
                values={{ department, employee: employeeId }}
                onChange={(key, value) => {
                    if (key === "employee") return setEmployeeId(value);
                    setDepartment(value);
                    setEmployeeId("");
                }}
                onClear={() => { setDepartment(""); setEmployeeId(""); }}
                fields={[
                    { key: "department", type: "select", label: "Department", allLabel: "All departments", options: departments },
                    { key: "employee", type: "select", label: "Employee", allLabel: "All employees", options: (data?.people || [])
                        .filter((person) => !department || person.department === department)
                        .map((person) => ({ value: person.id, label: person.name })) }
                ]}
            />

            <div className="dash-grid">
                <div className="dash-main">
                    <section>
                        {!ready && !error && <p className="dash-empty">Loading...</p>}
                        <MonthCalendar month={month} today={today} selected={selected}
                            onSelect={(date) => { setSelected(date); setTab("All"); }}
                            dayInfo={(date) => cells.get(date) || {}} />
                    </section>
                </div>

                <aside className="dash-side">
                    <section>
                        <div className="sec-head">
                            <h2>{niceDate(selected, { weekday: "long", day: "numeric", month: "long" })}</h2>
                            {(holiday || isWeekend(selected)) && <span className="state">{holiday ? "Holiday" : "Weekend"}</span>}
                        </div>
                        <div className="cal-tabs">
                            {["All", "Present", missing, "On leave"].map((name) => (
                                <button type="button" key={name} className={tab === name ? "on" : ""} onClick={() => setTab(name)}>
                                    {name} {name === "All" ? everyone.length : count(name)}
                                </button>
                            ))}
                        </div>
                        <input type="search" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} />
                        {listed.length === 0 ? <p className="dash-empty">No one to show.</p> : (
                            <ul className="todo cal-people">
                                {listed.slice(0, LIMIT).map((person) => (
                                    <li key={person.id}>
                                        <div>
                                            <strong>{person.name}</strong>
                                            <small>
                                                {person.department || "No department"}
                                                {person.record && ` · ${clock(person.record.checkIn)} to ${clock(person.record.checkOut)}`}
                                                {person.leave && ` · ${person.leave.leaveType} leave`}
                                            </small>
                                        </div>
                                        <span className={`state ${STATE[person.status] || ""}`}>{person.status}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {listed.length > LIMIT && <p className="dash-more">Showing {LIMIT} of {listed.length}. Search to find someone.</p>}
                    </section>
                </aside>
            </div>
        </div>
    );
}

export default AdminAttendanceCalendar;
