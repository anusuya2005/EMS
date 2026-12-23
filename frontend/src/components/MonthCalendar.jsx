// Month grid used by both calendar pages (employee and admin)
import "../pages/AttendanceCalendar.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

export const isWeekend = (date) => weekdayOf(date) === 0 || weekdayOf(date) === 6;

// every date of a "YYYY-MM" month
export const monthDates = (month) => {
    const [year, number] = month.split("-").map(Number);
    const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
    return Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
};

const shiftMonth = (month, amount) => {
    const [year, number] = month.split("-").map(Number);
    return new Date(Date.UTC(year, number - 1 + amount, 1)).toISOString().slice(0, 7);
};

export function MonthNav({ month, thisMonth, onChange }) {
    const title = new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    return (
        <div className="month-nav">
            <button type="button" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>‹</button>
            <strong>{title}</strong>
            <button type="button" aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))}>›</button>
            <button type="button" onClick={() => onChange(thisMonth)}>Today</button>
        </div>
    );
}

// dayInfo(date) returns { off, lines: [{ tone, text }] }
function MonthCalendar({ month, today, selected, onSelect, dayInfo }) {
    const dates = monthDates(month);

    return (
        <>
            <div className="cal">
                {WEEKDAYS.map((name) => <div className="cal-head" key={name}>{name}</div>)}
                {Array.from({ length: weekdayOf(dates[0]) }, (_, index) => <div className="cal-blank" key={index} />)}
                {dates.map((date) => {
                    const { off, lines = [] } = dayInfo(date);
                    const names = ["cal-day", off && "off", date === today && "today", date === selected && "selected"];
                    return (
                        <button type="button" key={date} className={names.filter(Boolean).join(" ")} onClick={() => onSelect(date)}>
                            <b>{Number(date.slice(8))}</b>
                            {lines.map((line) => <span key={line.text} className={line.tone}>{line.text}</span>)}
                        </button>
                    );
                })}
            </div>
            {/* on phones the words become dots, so say what the colours mean */}
            <p className="cal-legend">
                <i className="good" />Present <i className="bad" />Absent <i className="warn" />Leave <i className="info" />Holiday
            </p>
        </>
    );
}

export default MonthCalendar;
