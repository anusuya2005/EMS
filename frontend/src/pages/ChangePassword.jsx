
import { useState } from "react";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function ChangePassword({ onPasswordChanged }) {
    const navigate = useNavigate();

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const passwordValid = newPassword.length >= 8;
    const passwordsMatch =
        confirmPassword.length > 0 &&
        newPassword === confirmPassword;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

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

            onPasswordChanged();

            navigate("/onboarding", {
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
                    autoComplete="new-password"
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
            <div className="change-password-decoration decoration-one"></div>
            <div className="change-password-decoration decoration-two"></div>

            <div className="change-password-card">

                <aside className="change-password-sidebar">
                    <div>
                        <div className="change-password-logo">
                            EH
                        </div>

                        <p className="change-password-brand-label">
                            EMPLOYEEHUB
                        </p>

                        <h1>
                            Your security
                            <br />
                            starts with
                            <br />
                            <span>a strong password.</span>
                        </h1>

                        <p className="change-password-brand-description">
                            Protect your account with a password
                            that is private, secure and unique.
                        </p>
                    </div>

                    <div className="change-password-sidebar-footer">
                        <span>✓</span>
                        Secure employee access
                    </div>
                </aside>

                <main className="change-password-content">

                    <div className="change-password-mobile-brand">
                        <div className="change-password-logo">EH</div>
                        <strong>EmployeeHub</strong>
                    </div>

                    <div className="change-password-icon">
                        <svg viewBox="0 0 24 24">
                            <rect x="4" y="10" width="16" height="11" rx="2" />
                            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                            <path d="M12 14v3" />
                        </svg>
                    </div>

                    <div className="change-password-heading">
                        <p className="change-password-eyebrow">
                            ACCOUNT SECURITY
                        </p>

                        <h2>Change your password</h2>

                        <p>
                            Set a new password to continue to your
                            EmployeeHub workspace.
                        </p>
                    </div>

                    <form
                        className="change-password-form"
                        onSubmit={handleSubmit}
                    >
                        {renderPasswordField(
                            "Temporary password",
                            currentPassword,
                            setCurrentPassword,
                            showCurrent,
                            () => setShowCurrent(!showCurrent),
                            "Enter your temporary password",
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

                    <div className="change-password-security">
                        <svg viewBox="0 0 24 24">
                            <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                            <path d="m9 12 2 2 4-4" />
                        </svg>
                        Your account information is protected.
                    </div>

                </main>
            </div>
        </div>
    );
}

export default ChangePassword;
