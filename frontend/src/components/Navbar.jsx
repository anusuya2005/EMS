
import { Fragment } from "react";
import { NavLink } from "react-router-dom";

function Navbar({ user, onLogout, collapsed, mobileOpen, onCloseMobile }) {
    const adminLinks = [
        { to: "/", label: "Dashboard", end: true, group: "General" },
        { to: "/employees", label: "Employees", group: "People" },
        { to: "/add-employee", label: "Add employee", group: "People" },
        { to: "/admin-onboarding", label: "Onboarding", group: "People" },
        { to: "/admin-leaves", label: "Leave requests", group: "Time" },
        { to: "/admin-timesheets", label: "Timesheets", group: "Time" },
        { to: "/admin-attendance", label: "Attendance", group: "Time" },
        { to: "/admin-attendance-calendar", label: "Calendar", group: "Time" },
        { to: "/company-holidays", label: "Holidays", group: "Company" }
    ];

    const employeeLinks = (!user?.onboardingStatus || user?.onboardingStatus === "Approved")
        ? [
            { to: "/employee-dashboard", label: "Home" },
            { to: "/my-profile", label: "Profile" },
            { to: "/my-leave", label: "Leave" },
            { to: "/my-timesheet", label: "Timesheet" },
            { to: "/attendance-calendar", label: "Calendar" }
        ]
        : [
            { to: "/onboarding", label: "Onboarding" }
        ];

    const links = user?.role === "admin" ? adminLinks : employeeLinks;

    return (
        <>
            {mobileOpen && (
                <button
                    className="sidebar-overlay"
                    onClick={onCloseMobile}
                    aria-label="Close navigation"
                />
            )}

            <aside className={`app-sidebar ${collapsed ? "is-collapsed" : ""} ${mobileOpen ? "mobile-visible" : ""}`}>
                <div className="sidebar-brand">
                    <strong>Employee Management</strong>
                </div>

                <div className="sidebar-section">
                    <nav className="sidebar-links">
                        {links.map((link, index) => (
                            <Fragment key={link.to}>
                            {link.group && link.group !== links[index - 1]?.group && (
                                <p className="sidebar-section-title">{link.group}</p>
                            )}
                            <NavLink
                                to={link.to}
                                end={link.end}
                                title={collapsed ? link.label : undefined}
                                onClick={onCloseMobile}
                                className={({ isActive }) =>
                                    `sidebar-link ${isActive ? "active" : ""}`
                                }
                            >
                                <span className="sidebar-link-label">{link.label}</span>
                            </NavLink>
                            </Fragment>
                        ))}
                    </nav>
                </div>

                <div className="sidebar-bottom">
                    <div className="sidebar-user">
                        <div className="sidebar-user-info">
                            <strong>{user?.name || "User"}</strong>
                            <span>{user?.role === "admin" ? "Administrator" : "Employee"}</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="sidebar-logout"
                        onClick={onLogout}
                        title="Sign out"
                    >
                        <span className="sidebar-link-label">Sign out</span>
                    </button>
                </div>
            </aside>
        </>
    );
}

export default Navbar;
