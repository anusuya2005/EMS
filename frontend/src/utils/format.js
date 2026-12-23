// Small date and time helpers shared by the employee pages

export const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export const niceDate = (iso, options = { day: "numeric", month: "short" }) =>
    new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", options);

export const clock = (value) =>
    value ? new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }) : "—";

export const hoursText = (minutes) => `${Math.floor(minutes / 60)}h ${Math.floor(minutes % 60)}m`;

export const countDays = (start, end) => Math.round((new Date(end) - new Date(start)) / 86400000) + 1;
