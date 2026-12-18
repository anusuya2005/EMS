
import { useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Login({ onLogin }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");

        if (!email.trim() || !password) {
            setError("Please enter your email and password.");
            return;
        }

        try {
            setLoading(true);

            const response = await fetch(`${API}/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: email.trim(),
                    password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Invalid email or password.");
            }

            if (!data.token || !data.user) {
                throw new Error("Invalid login response from server.");
            }

            // Update the authentication state in App.jsx.
            // App.jsx handles localStorage and redirects automatically.
            onLogin(data.token, data.user);

        } catch (err) {
            setError(err.message || "Unable to login. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-background-shape login-shape-one"></div>
            <div className="login-background-shape login-shape-two"></div>

            <div className="login-card">

                <section className="login-brand-panel">
                    <div className="login-brand-content">
                        <div className="login-brand-logo">
                            <span>EH</span>
                        </div>

                        <p className="login-brand-label">
                            EMPLOYEE MANAGEMENT
                        </p>

                        <h1>
                            Manage your
                            <br />
                            workplace with
                            <br />
                            <span>confidence.</span>
                        </h1>

                        <p className="login-brand-description">
                            One central place to manage employees,
                            attendance, leaves and your workplace
                            operations.
                        </p>

                        <div className="login-feature-list">
                            <div className="login-feature">
                                <span>✓</span>
                                Employee management
                            </div>
                            <div className="login-feature">
                                <span>✓</span>
                                Attendance tracking
                            </div>
                            <div className="login-feature">
                                <span>✓</span>
                                Leave management
                            </div>
                        </div>
                    </div>

                    <p className="login-brand-footer">
                        EmployeeHub · Workplace Management
                    </p>
                </section>

                <section className="login-form-panel">
                    <div className="login-form-wrapper">

                        <div className="login-mobile-logo">
                            <div className="login-brand-logo">
                                <span>EH</span>
                            </div>
                            <span>EmployeeHub</span>
                        </div>

                        <div className="login-heading">
                            <p className="login-welcome">WELCOME BACK</p>
                            <h2>Sign in to your account</h2>
                            <p>
                                Enter your credentials to access your workspace.
                            </p>
                        </div>

                        <form onSubmit={handleLogin} className="login-form">

                            <div className="login-field">
                                <label htmlFor="login-email">
                                    Email address
                                </label>

                                <div className="login-input-wrapper">
                                    <svg viewBox="0 0 24 24">
                                        <rect x="3" y="5" width="18" height="14" rx="2" />
                                        <path d="m3 7 9 6 9-6" />
                                    </svg>

                                    <input
                                        id="login-email"
                                        type="email"
                                        placeholder="you@company.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        autoComplete="username"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="login-field">
                                <label htmlFor="login-password">
                                    Password
                                </label>

                                <div className="login-input-wrapper">
                                    <svg viewBox="0 0 24 24">
                                        <rect x="4" y="10" width="16" height="11" rx="2" />
                                        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                                    </svg>

                                    <input
                                        id="login-password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter your password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        autoComplete="current-password"
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="login-password-toggle"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? "Hide" : "Show"}
                                    </button>
                                </div>
                            </div>

                            {error && (
                                <div className="login-error">
                                    <span>!</span>
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="login-submit-button"
                                disabled={loading}
                            >
                                {loading ? (
                                    <>
                                        <span className="login-spinner"></span>
                                        Signing in...
                                    </>
                                ) : (
                                    <>
                                        Sign in
                                        <span>→</span>
                                    </>
                                )}
                            </button>

                        </form>

                        <div className="login-security-note">
                            <svg viewBox="0 0 24 24">
                                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                                <path d="m9 12 2 2 4-4" />
                            </svg>
                            <span>
                                Your account is protected and secure.
                            </span>
                        </div>

                    </div>
                </section>

            </div>
        </div>
    );
}

export default Login;
