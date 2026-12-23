import { useState, useEffect } from "react";
import DocumentList from "../components/DocumentList";
import { displayEmployeeId } from "../components/ProfileView";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const niceDay = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
const join = (parts, separator = ", ") => parts.filter(Boolean).join(separator);

// A card of "label ... value" lines. Empty values are left out.
function Details({ title, rows }) {
    const filled = rows.filter(([, value]) => value);
    if (!filled.length) return null;
    return (
        <section className="emp-card">
            <h2>{title}</h2>
            {filled.map(([label, value]) => (
                <div className="emp-line" key={label}><span>{label}</span><strong>{value}</strong></div>
            ))}
        </section>
    );
}

// Employee page: shows the logged-in employee's OWN profile.
// The server decides who "me" is from the login token,
// so an employee can never ask for someone else's data.
function MyProfile() {
    const [employee, setEmployee] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        const load = async () => {
            try {
                const token = localStorage.getItem("token");
                const response = await fetch(`${API}/users/my-profile`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to load your profile.");
                if (active) setEmployee(data);
            } catch (err) {
                if (active) setError(err.message);
            }
        };
        load();
        return () => { active = false; };
    }, []);

    if (error) return <div className="emp-page"><div className="emp-alert error">{error}</div></div>;
    if (!employee) return <div className="emp-page"><p className="emp-muted">Loading...</p></div>;

    const { address = {}, emergencyContact: contact = {}, employmentDetails: job = {} } = employee;

    return (
        <div className="emp-page">
            <div className="emp-head">
                <h1>{employee.name}</h1>
                <span>{join([employee.designation, employee.department, displayEmployeeId(employee)], " · ")}</span>
            </div>

            <div className="emp-two">
                <Details title="About you" rows={[
                    ["Email", employee.email],
                    ["Phone", employee.phone],
                    ["Date of birth", niceDay(employee.dateOfBirth)],
                    ["Gender", employee.gender],
                    ["Address", join([address.street, address.city, address.state, address.postalCode])],
                    ["Emergency contact", join([contact.name, contact.relationship, contact.phone], " · ")]
                ]} />
                <Details title="Your job" rows={[
                    ["Department", employee.department],
                    ["Designation", employee.designation],
                    ["Joined", niceDay(job.joiningDate)],
                    ["Type", job.employmentType],
                    ["Manager", job.manager],
                    ["Work location", job.workLocation]
                ]} />
            </div>

            {employee.experiences?.length > 0 && (
                <Details title="Past jobs" rows={employee.experiences.map((item) => [
                    join([item.companyName, item.designation], " · "),
                    join([niceDay(item.startDate), item.currentlyWorking ? "now" : niceDay(item.endDate)], " to ")
                ])} />
            )}

            {employee.documents?.length > 0 && (
                <section className="emp-card">
                    <h2>My documents</h2>
                    <DocumentList documents={employee.documents} urlFor={(doc) => `${API}/users/my-documents/${doc._id}`} />
                </section>
            )}
            <p className="emp-muted">Something wrong here? Ask HR to change it.</p>
        </div>
    );
}

export default MyProfile;
