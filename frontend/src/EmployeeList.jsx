
import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";

const API_URL = "http://localhost:5000/employees";

const formatSalary = (salary) => {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(Number(salary) || 0);
};

const avatarColors = [
    "#2563eb",
    "#7c3aed",
    "#0891b2",
    "#059669",
    "#d97706",
    "#db2777"
];

function EmployeeList() {
    const [employees, setEmployees] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [department, setDepartment] = useState("All");
    const [sortField, setSortField] = useState("");
    const [sortDirection, setSortDirection] = useState("asc");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(5);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        fetchEmployees();
    }, []);

    const fetchEmployees = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(API_URL);

            if (!response.ok) {
                throw new Error("Unable to fetch employees");
            }

            const data = await response.json();
            setEmployees(data);
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    const departments = [
        "All",
        ...new Set(
            employees
                .map((employee) => employee.department)
                .filter(Boolean)
        )
    ];

    // Search and department filter
    const filteredEmployees = useMemo(() => {
        return employees.filter((employee) => {
            const search = searchTerm.toLowerCase();

            const matchesSearch =
                employee.name?.toLowerCase().includes(search) ||
                employee.email?.toLowerCase().includes(search) ||
                employee.department?.toLowerCase().includes(search);

            const matchesDepartment =
                department === "All" ||
                employee.department === department;

            return matchesSearch && matchesDepartment;
        });
    }, [employees, searchTerm, department]);

    // Sorting
    const sortedEmployees = useMemo(() => {
        const result = [...filteredEmployees];

        if (sortField) {
            result.sort((a, b) => {
                let valueA = a[sortField];
                let valueB = b[sortField];

                if (sortField === "age" || sortField === "salary") {
                    valueA = Number(valueA) || 0;
                    valueB = Number(valueB) || 0;
                } else {
                    valueA = String(valueA || "").toLowerCase();
                    valueB = String(valueB || "").toLowerCase();
                }

                if (valueA < valueB) {
                    return sortDirection === "asc" ? -1 : 1;
                }

                if (valueA > valueB) {
                    return sortDirection === "asc" ? 1 : -1;
                }

                return 0;
            });
        }

        return result;
    }, [filteredEmployees, sortField, sortDirection]);

    // Pagination
    const totalPages = Math.ceil(sortedEmployees.length / pageSize);

    const startIndex = (currentPage - 1) * pageSize;

    const currentEmployees = sortedEmployees.slice(
        startIndex,
        startIndex + pageSize
    );

    const handleSort = (field) => {
        if (sortField === field) {
            setSortDirection(
                sortDirection === "asc" ? "desc" : "asc"
            );
        } else {
            setSortField(field);
            setSortDirection("asc");
        }

        setCurrentPage(1);
    };

    const handleSearch = (value) => {
        setSearchTerm(value);
        setCurrentPage(1);
    };

    const handleDepartment = (value) => {
        setDepartment(value);
        setCurrentPage(1);
    };

    // Highlight matching search text
    const highlightText = (text) => {
        if (!searchTerm.trim() || !text) {
            return text;
        }

        const value = String(text);
        const index = value.toLowerCase().indexOf(
            searchTerm.toLowerCase()
        );

        if (index === -1) return value;

        return (
            <>
                {value.substring(0, index)}
                <mark>
                    {value.substring(index, index + searchTerm.length)}
                </mark>
                {value.substring(index + searchTerm.length)}
            </>
        );
    };

    // Delete employee
    const deleteEmployee = async (id) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this employee?"
        );

        if (!confirmed) return;

        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: "DELETE"
            });

            if (!response.ok) {
                throw new Error("Failed to delete employee");
            }

            setEmployees((previous) =>
                previous.filter((employee) => employee._id !== id)
            );
        } catch (error) {
            alert(error.message);
        }
    };

    if (loading) {
        return (
            <div className="employee-loading">
                <div className="spinner"></div>
                <p>Loading employees...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="employee-empty">
                <h2>Unable to load employees</h2>
                <p>{error}</p>
                <button onClick={fetchEmployees}>Try Again</button>
            </div>
        );
    }

    return (
        <div className="employee-list-page">

            <div className="employee-page-header">
                <div>
                    <h2>Employees</h2>
                    <p>Manage and organize your employees.</p>
                </div>

                <Link to="/add-employee" className="add-employee-btn">
                    + Add Employee
                </Link>
            </div>

            <div className="employee-toolbar">

                <input
                    type="text"
                    placeholder="Search name, email or department..."
                    value={searchTerm}
                    onChange={(e) => handleSearch(e.target.value)}
                />

                <select
                    value={department}
                    onChange={(e) => handleDepartment(e.target.value)}
                >
                    {departments.map((item) => (
                        <option key={item} value={item}>
                            {item === "All" ? "All Departments" : item}
                        </option>
                    ))}
                </select>

            </div>

            <div className="employee-count">
                Showing {currentEmployees.length} of {sortedEmployees.length} employees
            </div>

            {currentEmployees.length === 0 ? (

                <div className="employee-empty">
                    <div className="empty-icon">👥</div>
                    <h3>No employees found</h3>
                    <p>Try changing your search or department filter.</p>
                </div>

            ) : (

                <div className="employee-table-container">
                    <table className="employee-table">

                        <thead>
                            <tr>
                                <th>Employee</th>
                                <th onClick={() => handleSort("name")} className="sortable">
                                    Name {sortField === "name" ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}
                                </th>
                                <th>Email</th>
                                <th onClick={() => handleSort("age")} className="sortable">
                                    Age {sortField === "age" ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}
                                </th>
                                <th>Department</th>
                                <th onClick={() => handleSort("salary")} className="sortable">
                                    Salary {sortField === "salary" ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}
                                </th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {currentEmployees.map((employee) => {
                                const initials = employee.name
                                    ?.trim()
                                    .split(/\s+/)
                                    .map((part) => part[0])
                                    .join("")
                                    .slice(0, 2)
                                    .toUpperCase();

                                const colorIndex =
                                    (employee.name?.charCodeAt(0) || 0) %
                                    avatarColors.length;

                                return (
                                    <tr key={employee._id}>

                                        <td>
                                            <div
                                                className="employee-avatar-small"
                                                style={{
                                                    backgroundColor: avatarColors[colorIndex]
                                                }}
                                            >
                                                {initials}
                                            </div>
                                        </td>

                                        <td>{highlightText(employee.name)}</td>

                                        <td>{highlightText(employee.email)}</td>

                                        <td>{employee.age}</td>

                                        <td>{highlightText(employee.department)}</td>

                                        <td>{formatSalary(employee.salary)}</td>

                                        <td>
                                            <div className="employee-actions">

                                                <Link
                                                    to={`/employees/${employee._id}`}
                                                    className="view-action"
                                                >
                                                    View
                                                </Link>

                                                <button
                                                    onClick={() => deleteEmployee(employee._id)}
                                                    className="delete-action"
                                                >
                                                    Delete
                                                </button>

                                            </div>
                                        </td>

                                    </tr>
                                );
                            })}
                        </tbody>

                    </table>
                </div>
            )}

            <div className="pagination">

                <div>
                    <label>Rows per page: </label>

                    <select
                        value={pageSize}
                        onChange={(e) => {
                            setPageSize(Number(e.target.value));
                            setCurrentPage(1);
                        }}
                    >
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                    </select>
                </div>

                <div className="pagination-buttons">

                    <button
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((page) => page - 1)}
                    >
                        Previous
                    </button>

                    <span>
                        Page {totalPages === 0 ? 0 : currentPage} of {totalPages}
                    </span>

                    <button
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((page) => page + 1)}
                    >
                        Next
                    </button>

                </div>

            </div>

        </div>
    );
}

export default EmployeeList;
