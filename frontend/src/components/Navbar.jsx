
import { Fragment } from "react";
import { NavLink } from "react-router-dom";

function Icon({ type }) {
    const paths = {
        dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
        employees: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
        add: <><path d="M12 5v14M5 12h14" /></>,
        leave: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
        attendance: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
        calendar: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /><path d="m9 15 2 2 4-4" /></>,
        holidays: <><path d="M12 3 3 8l9 5 9-5-9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
        logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
        menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
        close: <><path d="m18 6-12 12M6 6l12 12" /></>
    };

    return (
        <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {paths[type]}
        </svg>
    );
}

function Navbar({ user, onLogout, collapsed, mobileOpen, onCloseMobile }) {
    const adminLinks = [
        { to: "/", label: "Dashboard", icon: "dashboard", end: true, group: "General" },
        { to: "/employees", label: "Employees", icon: "employees", group: "People" },
        { to: "/add-employee", label: "Add employee", icon: "add", group: "People" },
        { to: "/admin-onboarding", label: "Onboarding", icon: "employees", group: "People" },
        { to: "/admin-leaves", label: "Leave requests", icon: "leave", group: "Time" },
        { to: "/admin-timesheets", label: "Timesheets", icon: "attendance", group: "Time" },
        { to: "/admin-attendance", label: "Attendance", icon: "attendance", group: "Time" },
        { to: "/admin-attendance-calendar", label: "Calendar", icon: "calendar", group: "Time" },
        { to: "/company-holidays", label: "Holidays", icon: "holidays", group: "Company" }
    ];

    const employeeLinks = (!user?.onboardingStatus || user?.onboardingStatus === "Approved")
        ? [
            { to: "/employee-dashboard", label: "My Overview", icon: "dashboard" },
            { to: "/my-profile", label: "My Profile", icon: "employees" },
            { to: "/my-leave", label: "Leave Requests", icon: "leave" },
            { to: "/my-timesheet", label: "My Timesheet", icon: "attendance" },
            { to: "/attendance-calendar", label: "My Attendance", icon: "calendar" }
        ]
        : [
            { to: "/onboarding", label: "Complete Onboarding", icon: "employees" }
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
                    <div className="brand-logo">E</div>
                    <div className="brand-text">
                        <h1>Employee<span>Hub</span></h1>
                        <p>Workforce</p>
                    </div>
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
                                <span className="sidebar-icon">
                                    <Icon type={link.icon} />
                                </span>
                                <span className="sidebar-link-label">{link.label}</span>
                            </NavLink>
                            </Fragment>
                        ))}
                    </nav>
                </div>

                <div className="sidebar-bottom">
                    <div className="sidebar-user">
                        <div className="sidebar-user-avatar">
                            {user?.name?.charAt(0)?.toUpperCase() || "U"}
                        </div>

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
                        <span className="sidebar-icon"><Icon type="logout" /></span>
                        <span className="sidebar-link-label">Sign out</span>
                    </button>
                </div>
            </aside>
        </>
    );
}

export default Navbar;
