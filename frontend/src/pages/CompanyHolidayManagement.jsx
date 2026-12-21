
import { useEffect, useState } from "react";
import FilterBar from "../components/FilterBar";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
import "./CompanyHolidayManagement.css";
function CompanyHolidayManagement() {
    const [holidays, setHolidays] = useState([]);
    const [name, setName] = useState("");
    const [date, setDate] = useState("");
    const [description, setDescription] = useState("");
    const [loading, setLoading] = useState(true);
    const [holidayFilters, setHolidayFilters] = useState({ q: "", when: "", month: "" });
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const token = localStorage.getItem("token");

    const fetchHolidays = async () => {
        try {
            setError("");

            const response = await fetch(
                `${API}/company-holidays`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to load holidays.");
            }

            setHolidays(data.holidays || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHolidays();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            setSaving(true);
            setError("");
            setMessage("");

            const response = await fetch(
                `${API}/company-holidays`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        name,
                        date,
                        description
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to add holiday.");
            }

            setName("");
            setDate("");
            setDescription("");
            setMessage("Company holiday added successfully.");

            await fetchHolidays();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this holiday?"
        );

        if (!confirmed) return;

        try {
            setDeletingId(id);
            setError("");
            setMessage("");

            const response = await fetch(
                `${API}/company-holidays/${id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to delete holiday.");
            }

            setMessage("Holiday deleted successfully.");
            await fetchHolidays();
        } catch (err) {
            setError(err.message);
        } finally {
            setDeletingId(null);
        }
    };

    const formatDate = (value) => {
        return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });
    };

    const todayText = new Date().toISOString().slice(0, 10);
    const visibleHolidays = holidays.filter((holiday) => {
        const search = holidayFilters.q.trim().toLowerCase();
        const day = (holiday.date || "").slice(0, 10);
        return (!search ||
                (holiday.name || "").toLowerCase().includes(search) ||
                (holiday.description || "").toLowerCase().includes(search)) &&
            (!holidayFilters.when || (holidayFilters.when === "upcoming" ? day >= todayText : day < todayText)) &&
            (!holidayFilters.month || day.slice(5, 7) === holidayFilters.month);
    });

    return (
        <div className="company-holiday-page">
            <h1>Company Holidays</h1>
            <p>Add and manage holidays for all employees.</p>

            {error && <p className="holiday-error">{error}</p>}
            {message && <p className="holiday-success">{message}</p>}

            <section className="holiday-form-card">
                <h2>Add a Holiday</h2>

                <form onSubmit={handleSubmit}>
                    <div className="holiday-form-group">
                        <label htmlFor="holidayName">Holiday Name</label>
                        <input
                            id="holidayName"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Example: Independence Day"
                            required
                        />
                    </div>

                    <div className="holiday-form-group">
                        <label htmlFor="holidayDate">Date</label>
                        <input
                            id="holidayDate"
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            required
                        />
                    </div>

                    <div className="holiday-form-group">
                        <label htmlFor="holidayDescription">
                            Description (optional)
                        </label>
                        <textarea
                            id="holidayDescription"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Additional information"
                            rows="3"
                        />
                    </div>

                    <button type="submit" disabled={saving}>
                        {saving ? "Adding..." : "Add Holiday"}
                    </button>
                </form>
            </section>

            <section className="holiday-list-card">
                <h2>Holiday List</h2>

                <FilterBar
                    values={holidayFilters}
                    onChange={(key, value) => setHolidayFilters((previous) => ({ ...previous, [key]: value }))}
                    onClear={() => setHolidayFilters({ q: "", when: "", month: "" })}
                    summary={`Showing ${visibleHolidays.length} of ${holidays.length} holidays`}
                    fields={[
                        { key: "q", type: "search", label: "Search", placeholder: "Holiday name or description" },
                        { key: "when", type: "select", label: "When", allLabel: "All dates", options: [{ value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past" }] },
                        { key: "month", type: "select", label: "Month", allLabel: "Any month", options: ["January","February","March","April","May","June","July","August","September","October","November","December"].map((name, index) => ({ value: String(index + 1).padStart(2, "0"), label: name })) }
                    ]}
                />

                {loading ? (
                    <p>Loading holidays...</p>
                ) : holidays.length === 0 ? (
                    <p>No company holidays added yet.</p>
                ) : visibleHolidays.length === 0 ? (
                    <p>No holidays match these filters.</p>
                ) : (
                    <div className="holiday-list">
                        {visibleHolidays.map((holiday) => (
                            <div className="holiday-item" key={holiday._id}>
                                <div>
                                    <h3>{holiday.name}</h3>
                                    <p>{formatDate(holiday.date)}</p>
                                    {holiday.description && (
                                        <p>{holiday.description}</p>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    className="holiday-delete-button"
                                    disabled={deletingId === holiday._id}
                                    onClick={() => handleDelete(holiday._id)}
                                >
                                    {deletingId === holiday._id
                                        ? "Deleting..."
                                        : "Delete"}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

export default CompanyHolidayManagement;
