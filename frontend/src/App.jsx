
import { useState } from "react";

import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import CompanyHolidayManagement from "./pages/CompanyHolidayManagement";
import EmployeeLeave from "./pages/EmployeeLeave";
import AdminLeaveManagement from "./pages/AdminLeaveManagement";
import AdminAttendanceCalendar from "./pages/AdminAttendanceCalendar";
import Navbar from "./components/Navbar";
import AdminAttendance from "./pages/AdminAttendance";
import AttendanceCalendar from "./pages/AttendanceCalendar";
import Dashboard from "./pages/Dashboard";
import EmployeeList from "./pages/EmployeeList";
import EmployeeForm from "./pages/EmployeeForm";
import EmployeeDetails from "./pages/EmployeeDetails";
import Login from "./pages/login";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import ChangePassword from "./pages/ChangePassword";
import EmployeeOnboarding from "./pages/EmployeeOnboarding";
import AdminOnboarding from "./pages/AdminOnboarding";
import NewJoiners from "./pages/NewJoiners";
import NewJoinerDetail from "./pages/NewJoinerDetail";
import MyProfile from "./pages/MyProfile";
import EmployeeTimesheet from "./pages/EmployeeTimesheet";
import AdminTimesheets from "./pages/AdminTimesheets";

const getStoredUser = () => {
    try {
        return JSON.parse(localStorage.getItem("user"));
    } catch {
        return null;
    }
};

function IconMenu() {
    return (
        <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
        >
            <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
    );
}

function ProtectedRoute({ children, role, token, user, allowPendingOnboarding = false }) {
    if (!token || !user) {
        return <Navigate to="/login" replace />;
    }

    if (role && user.role !== role) {
        return (
            <Navigate
                to={user.role === "admin" ? "/" : "/employee-dashboard"}
                replace
            />
        );
    }

    if (user.role === "employee" && user.mustChangePassword) {
        return <Navigate to="/change-password" replace />;
    }

    const onboardingApproved = user.role !== "employee" || !user.onboardingStatus || user.onboardingStatus === "Approved";

    if (user.role === "employee" && !onboardingApproved && !allowPendingOnboarding) {
        return <Navigate to="/onboarding" replace />;
    }

    if (user.role === "employee" && onboardingApproved && allowPendingOnboarding) {
        return <Navigate to="/employee-dashboard" replace />;
    }

    return children;
}

function App() {
    const [token, setToken] = useState(
        () => localStorage.getItem("token")
    );

    const [user, setUser] = useState(getStoredUser);

    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const showAppLayout = Boolean(
        token && user && !user.mustChangePassword
    );

    const handleLogin = (newToken, newUser) => {
        localStorage.setItem("token", newToken);
        localStorage.setItem("user", JSON.stringify(newUser));

        setToken(newToken);
        setUser(newUser);

        setSidebarCollapsed(false);
        setMobileMenuOpen(false);
    };

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        setToken(null);
        setUser(null);

        setSidebarCollapsed(false);
        setMobileMenuOpen(false);
    };

    const handlePasswordChanged = () => {
        const updatedUser = {
            ...user,
            mustChangePassword: false
        };

        localStorage.setItem("user", JSON.stringify(updatedUser));
        setUser(updatedUser);
    };

    const handleMenuToggle = () => {
        if (window.innerWidth <= 650) {
            setMobileMenuOpen((previous) => !previous);
        } else {
            setSidebarCollapsed((previous) => !previous);
        }
    };

    const closeMobileMenu = () => {
        setMobileMenuOpen(false);
    };

    return (
        <BrowserRouter>
            {showAppLayout ? (
                <div
                    className={`app-layout ${
                        sidebarCollapsed ? "sidebar-collapsed" : ""
                    }`}
                >
                    <Navbar
                        user={user}
                        onLogout={handleLogout}
                        collapsed={sidebarCollapsed}
                        mobileOpen={mobileMenuOpen}
                        onCloseMobile={closeMobileMenu}
                    />

                    <main className="app-main">
                        <header className="app-topbar">
                            <button
                                type="button"
                                className="menu-toggle"
                                onClick={handleMenuToggle}
                                aria-label="Toggle navigation"
                                title="Toggle navigation"
                            >
                                <IconMenu />
                            </button>

                            <div className="topbar-heading">
                                
                                <strong>
                                    Employee Management
                                </strong>
                            </div>

                            <div className="topbar-profile">
                                <div className="topbar-profile-details">
                                    <span className="topbar-profile-name">
                                        {user.name || "User"}
                                    </span>
                                    <span className="topbar-profile-role">
                                        {user.role === "admin"
                                            ? "Administrator"
                                            : "Employee"}
                                    </span>
                                </div>

                                <div className="topbar-avatar">
                                    {user.name?.charAt(0)?.toUpperCase() || "U"}
                                </div>
                            </div>
                        </header>

                        <div className="app-content">
                            <Routes>
                                <Route
                                    path="/login"
                                    element={
                                        <Navigate
                                            to={
                                                user.role === "admin"
                                                    ? "/"
                                                    : (!user.onboardingStatus || user.onboardingStatus === "Approved")
                                                        ? "/employee-dashboard"
                                                        : "/onboarding"
                                            }
                                            replace
                                        />
                                    }
                                />

                                <Route
                                    path="/change-password"
                                    element={<ChangePassword voluntary onPasswordChanged={handlePasswordChanged} />}
                                />

                                {/* ADMIN DASHBOARD */}
                                <Route
                                    path="/"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="admin"
                                        >
                                            <Dashboard />
                                        </ProtectedRoute>
                                    }
                                />

                                {/* EMPLOYEE MANAGEMENT */}
                                <Route
                                    path="/employees"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="admin"
                                        >
                                            <EmployeeList />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/add-employee"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="admin"
                                        >
                                            <EmployeeForm />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/new-joiners"
                                    element={
                                        <ProtectedRoute token={token} user={user} role="admin">
                                            <NewJoiners />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/new-joiners/:id"
                                    element={
                                        <ProtectedRoute token={token} user={user} role="admin">
                                            <NewJoinerDetail />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/admin-onboarding"
                                    element={
                                        <ProtectedRoute token={token} user={user} role="admin">
                                            <AdminOnboarding />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/employees/:id"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="admin"
                                        >
                                            <EmployeeDetails />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/onboarding"
                                    element={
                                        <ProtectedRoute token={token} user={user} role="employee" allowPendingOnboarding>
                                            <EmployeeOnboarding />
                                        </ProtectedRoute>
                                    }
                                />

                                {/* EMPLOYEE'S OWN PROFILE */}
                                <Route
                                    path="/my-profile"
                                    element={
                                        <ProtectedRoute token={token} user={user} role="employee">
                                            <MyProfile />
                                        </ProtectedRoute>
                                    }
                                />

                                {/* TIMESHEETS */}
                                <Route
                                    path="/my-timesheet"
                                    element={<ProtectedRoute token={token} user={user} role="employee"><EmployeeTimesheet /></ProtectedRoute>}
                                />
                                <Route
                                    path="/admin-timesheets"
                                    element={<ProtectedRoute token={token} user={user} role="admin"><AdminTimesheets /></ProtectedRoute>}
                                />

                                {/* LEAVE MANAGEMENT */}
                                <Route
                                    path="/my-leave"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="employee"
                                        >
                                            <EmployeeLeave />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/admin-leaves"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="admin"
                                        >
                                            <AdminLeaveManagement />
                                        </ProtectedRoute>
                                    }
                                />

                                {/* EMPLOYEE DASHBOARD */}
                                <Route
                                    path="/employee-dashboard"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="employee"
                                        >
                                            <EmployeeDashboard />
                                        </ProtectedRoute>
                                    }
                                />

                                {/* ATTENDANCE */}
                                <Route
                                    path="/attendance-calendar"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="employee"
                                        >
                                            <AttendanceCalendar />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/admin-attendance"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="admin"
                                        >
                                            <AdminAttendance />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route
                                    path="/admin-attendance-calendar"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="admin"
                                        >
                                            <AdminAttendanceCalendar />
                                        </ProtectedRoute>
                                    }
                                />

                                {/* COMPANY HOLIDAYS */}
                                <Route
                                    path="/company-holidays"
                                    element={
                                        <ProtectedRoute
                                            token={token}
                                            user={user}
                                            role="admin"
                                        >
                                            <CompanyHolidayManagement />
                                        </ProtectedRoute>
                                    }
                                />

                                {/* UNKNOWN ROUTES */}
                                <Route
                                    path="*"
                                    element={
                                        <Navigate
                                            to={
                                                user.role === "admin"
                                                    ? "/"
                                                    : (!user.onboardingStatus || user.onboardingStatus === "Approved")
                                                        ? "/employee-dashboard"
                                                        : "/onboarding"
                                            }
                                            replace
                                        />
                                    }
                                />
                            </Routes>
                        </div>
                    </main>
                </div>
            ) : (
                <Routes>
                    <Route
                        path="/login"
                        element={
                            token && user
                                ? (
                                    <Navigate
                                        to={
                                            user.mustChangePassword
                                                ? "/change-password"
                                                : user.role === "admin"
                                                    ? "/"
                                                    : (!user.onboardingStatus || user.onboardingStatus === "Approved")
                                                        ? "/employee-dashboard"
                                                        : "/onboarding"
                                        }
                                        replace
                                    />
                                )
                                : <Login onLogin={handleLogin} />
                        }
                    />

                    <Route
                        path="/change-password"
                        element={
                            token && user && user.role === "employee"
                                ? (
                                    <ChangePassword
                                        onPasswordChanged={handlePasswordChanged}
                                    />
                                )
                                : <Navigate to="/login" replace />
                        }
                    />

                    <Route
                        path="*"
                        element={<Navigate to="/login" replace />}
                    />
                </Routes>
            )}
        </BrowserRouter>
    );
}

export default App;
