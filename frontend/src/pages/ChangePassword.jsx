
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./employee.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// voluntary = opened from the menu; otherwise it is the forced first-login step
function ChangePassword({ onPasswordChanged, voluntary = false }) {
    const navigate = useNavigate();

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [saved, setSaved] = useState(false);

    const passwordValid = newPassword.length >= 8;
    const passwordsMatch =
        confirmPassword.length > 0 &&
        newPassword === confirmPassword;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSaved(false);

        if (newPassword.length < 8) {
            setError("New password must contain at least 8 characters.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("New passwords do not match.");
            return;
        }

        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/auth/change-password`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        currentPassword,
                        newPassword
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Password change failed."
                );
            }

            if (voluntary) {
                setSaved(true);
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
                return;
            }

            onPasswordChanged();

            navigate("/employee-dashboard", {
                replace: true
            });

        } catch (err) {
            setError(err.message || "Unable to update password.");
        } finally {
            setLoading(false);
        }
    };

    const renderPasswordField = (
        label,
        value,
        setter,
        visible,
        toggle,
        placeholder,
        id
    ) => (
        <div className="change-password-field">
            <label htmlFor={id}>{label}</label>

            <div className="change-password-input">
                <svg viewBox="0 0 24 24">
                    <rect x="4" y="10" width="16" height="11" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>

                <input
                    id={id}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={(e) => setter(e.target.value)}
                    placeholder={placeholder}
                    autoComplete={id === "current-password" ? "current-password" : "new-password"}
                    required
                />

                <button
                    type="button"
                    className="change-password-toggle"
                    onClick={toggle}
                >
                    {visible ? "Hide" : "Show"}
                </button>
            </div>
        </div>
    );

    return (
        <div className="change-password-page">
            <div className="change-password-card">

                <main className="change-password-content">

                    <div className="change-password-heading">
                        <h2>Change your password</h2>

                        <p>
                            {voluntary ? "Enter your current password, then a new one." : "Choose a new password to continue."}
                        </p>
                    </div>

                    <form
                        className="change-password-form"
                        onSubmit={handleSubmit}
                    >
                        {renderPasswordField(
                            voluntary ? "Current password" : "Temporary password",
                            currentPassword,
                            setCurrentPassword,
                            showCurrent,
                            () => setShowCurrent(!showCurrent),
                            voluntary ? "Enter your current password" : "Enter your temporary password",
                            "current-password"
                        )}

                        {renderPasswordField(
                            "New password",
                            newPassword,
                            setNewPassword,
                            showNew,
                            () => setShowNew(!showNew),
                            "Create a new password",
                            "new-password"
                        )}

                        {renderPasswordField(
                            "Confirm new password",
                            confirmPassword,
                            setConfirmPassword,
                            showConfirm,
                            () => setShowConfirm(!showConfirm),
                            "Re-enter your new password",
                            "confirm-password"
                        )}

                        <div className="change-password-requirements">
                            <div className={passwordValid ? "requirement-valid" : ""}>
                                <span>{passwordValid ? "✓" : "○"}</span>
                                At least 8 characters
                            </div>

                            <div className={
                                passwordsMatch ? "requirement-valid" :
                                confirmPassword ? "requirement-invalid" : ""
                            }>
                                <span>
                                    {passwordsMatch
                                        ? "✓"
                                        : confirmPassword
                                            ? "!"
                                            : "○"}
                                </span>
                                Passwords must match
                            </div>
                        </div>

                        {saved && <div className="change-password-success" role="status">Your password has been changed.</div>}

                        {error && (
                            <div className="change-password-error">
                                <span>!</span>
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="change-password-submit"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <span className="change-password-spinner"></span>
                                    Updating password...
                                </>
                            ) : (
                                <>
                                    Update password
                                    <span>→</span>
                                </>
                            )}
                        </button>
                    </form>

                </main>
            </div>
        </div>
    );
}

export default ChangePassword;
