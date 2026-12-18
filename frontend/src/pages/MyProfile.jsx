import { useState, useEffect } from "react";
import ProfileView from "../components/ProfileView";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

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

    if (error) return <div className="pv-page"><div className="doc-error">{error}</div></div>;
    if (!employee) return <div className="pv-page">Loading your profile...</div>;

    return (
        <ProfileView
            employee={employee}
            documentUrl={(doc) => `${API}/users/my-onboarding/documents/${doc._id}`}
        />
    );
}

export default MyProfile;
