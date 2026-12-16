
import { NavLink } from "react-router-dom";

function Navbar() {
    return (
        <nav className="navbar">
            <div className="navbar-brand">
                <div className="brand-logo">E</div>
                <h1>
                    Employee<span>Hub</span>
                </h1>
            </div>

            <div className="nav-links">
                <NavLink to="/" end>
                    Dashboard
                </NavLink>

                <NavLink to="/employees">
                    Employees
                </NavLink>

                <NavLink to="/add-employee">
                    Add Employee
                </NavLink>
            </div>
        </nav>
    );
}

export default Navbar;
