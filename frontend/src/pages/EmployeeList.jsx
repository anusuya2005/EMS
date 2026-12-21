
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// Highlight matching search text
function HighlightText({ text, search }) {
    if (!search || !text) return text;

    const parts = String(text).split(
        new RegExp(
            `(${search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
            "gi"
        )
    );

    return parts.map((part, index) =>
        part.toLowerCase() === search.toLowerCase() ? (
            <mark key={index}>{part}</mark>
        ) : (
            part
        )
    );
}

function EmployeeList() {
    const [employees, setEmployees] = useState([]);
    const [editingEmployee, setEditingEmployee] = useState(null);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepartment, setSelectedDepartment] = useState("All");

    const [loading, setLoading] = useState(true);

    const [sortField, setSortField] = useState("");
    const [sortOrder, setSortOrder] = useState("asc");

    const [toast, setToast] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    // Toast notification
    const showToast = (message, type = "success") => {
        setToast({ message, type });
    };

    useEffect(() => {
        if (!toast) return;

        const timer = setTimeout(() => {
            setToast(null);
        }, 3000);

        return () => clearTimeout(timer);
    }, [toast]);

    // Fetch employees
    useEffect(() => {
        fetchEmployees();
    }, []);

    const fetchEmployees = async () => {
        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/employees`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error("Failed to fetch employees");
            }

            const data = await response.json();
            setEmployees(data);

        } catch (error) {
            console.error("Error:", error);
            showToast(error.message, "error");
        } finally {
            setLoading(false);
        }
    };

    // Employee initials
    const getInitials = (name) => {
        return (name || "Employee")
            .trim()
            .split(/\s+/)
            .map(word => word[0])
            .join("")
            .substring(0, 2)
            .toUpperCase();
    };

    // Department CSS class
    const getDepartmentClass = (department) => {
        return (department || "other")
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "");
    };

    // Delete employee
    const deleteEmployee = async () => {
        if (!deleteTarget) return;

        const id = deleteTarget._id;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/employees/${id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.message || "Delete failed");
            }

            setEmployees(prev =>
                prev.filter(employee => employee._id !== id)
            );

            setDeleteTarget(null);
            showToast("Employee deleted successfully!");

        } catch (error) {
            showToast(error.message, "error");
        }
    };

    // Update employee
    const updateEmployee = async () => {
        if (
            !editingEmployee.name?.trim() ||
            editingEmployee.name.trim().length < 3
        ) {
            showToast("Name must contain at least 3 characters", "error");
            return;
        }

        if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                editingEmployee.email?.trim() || ""
            )
        ) {
            showToast("Please enter a valid email address", "error");
            return;
        }

        if (
            editingEmployee.age === "" ||
            !Number.isInteger(Number(editingEmployee.age)) ||
            Number(editingEmployee.age) < 18
        ) {
            showToast("Age must be 18 or above", "error");
            return;
        }

        if (!editingEmployee.department?.trim()) {
            showToast("Please select a department", "error");
            return;
        }

        if (
            editingEmployee.salary === "" ||
            !Number.isFinite(Number(editingEmployee.salary)) ||
            Number(editingEmployee.salary) < 0
        ) {
            showToast("Please enter a valid salary", "error");
            return;
        }

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/employees/${editingEmployee._id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        ...editingEmployee,
                        name: editingEmployee.name.trim(),
                        email: editingEmployee.email.trim(),
                        age: Number(editingEmployee.age),
                        salary: Number(editingEmployee.salary)
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Update failed");
            }

            setEmployees(prev =>
                prev.map(employee =>
                    employee._id === editingEmployee._id
                        ? data
                        : employee
                )
            );

            setEditingEmployee(null);
            showToast("Employee updated successfully!");

        } catch (error) {
            showToast(error.message, "error");
        }
    };

    // Search and department filter
    const filteredEmployees = employees.filter(employee => {
        const search = searchTerm.trim().toLowerCase();

        const department = (employee.department || "")
            .trim()
            .toLowerCase();

        const matchesSearch =
            (employee.name || "").toLowerCase().includes(search) ||
            (employee.email || "").toLowerCase().includes(search) ||
            department.includes(search);

        const matchesDepartment =
            selectedDepartment === "All" ||
            department === selectedDepartment.trim().toLowerCase();

        return matchesSearch && matchesDepartment;
    });

    // Sort employees
    const sortedEmployees = [...filteredEmployees].sort((a, b) => {
        if (!sortField) return 0;

        let valueA = a[sortField];
        let valueB = b[sortField];

        if (sortField === "name") {
            valueA = (valueA || "").toLowerCase();
            valueB = (valueB || "").toLowerCase();
        } else {
            valueA = Number(valueA);
            valueB = Number(valueB);
        }

        if (valueA < valueB) return sortOrder === "asc" ? -1 : 1;
        if (valueA > valueB) return sortOrder === "asc" ? 1 : -1;

        return 0;
    });

    // Handle sorting
    const handleSort = (field) => {
        if (sortField === field) {
            setSortOrder(prev =>
                prev === "asc" ? "desc" : "asc"
            );
        } else {
            setSortField(field);
            setSortOrder("asc");
        }
    };

    // Sort arrow
    const getSortArrow = (field) => {
        if (sortField !== field) return "↕";
        return sortOrder === "asc" ? "↑" : "↓";
    };

    return (
        <div className="employee-page">

            {/* Toast notification */}
            {toast && (
                <div className={`toast-message ${toast.type}`}>
                    {toast.message}

                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        aria-label="Close notification"
                    >
                        ×
                    </button>
                </div>
            )}

            {/* Page heading */}
            <div className="employee-list-header">
                <div>
                    <h2>Employee Management</h2>
                    <p>Manage and view all employee information.</p>
                </div>

                <Link to="/add-employee" className="add-button">
                    + Add Employee
                </Link>
            </div>

            {/* Search and department filter */}
            <div className="employee-filters">

                <input
                    type="text"
                    className="search-input"
                    placeholder="Search by name, email or department..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />

                <div className="department-filter-group">
                    <label htmlFor="department-filter">
                        Department
                    </label>

                    <select
                        id="department-filter"
                        className="department-filter"
                        value={selectedDepartment}
                        onChange={(e) =>
                            setSelectedDepartment(e.target.value)
                        }
                    >
                        <option value="All">All Departments</option>
                        <option value="IT">IT</option>
                        <option value="HR">HR</option>
                        <option value="Finance">Finance</option>
                        <option value="Marketing">Marketing</option>
                        <option value="Sales">Sales</option>
                        <option value="Operations">Operations</option>
                    </select>
                </div>

            </div>

            {/* Employee count */}
            <h3 className="employee-total">
                Showing {filteredEmployees.length} of {employees.length} employees
            </h3>

            {/* Loading and empty states */}
            {loading ? (
                <p className="employee-loading">
                    Loading employees...
                </p>
            ) : sortedEmployees.length === 0 ? (
                <div className="employee-empty">
                    <h3>No employees found</h3>
                    <p>Try changing your search or department filter.</p>
                </div>
            ) : (
                <div className="employee-table-container">

                    <table className="employee-table">

                        <thead>
                            <tr>
                                <th>
                                    <button
                                        className="sort-button"
                                        onClick={() => handleSort("name")}
                                    >
                                        Name {getSortArrow("name")}
                                    </button>
                                </th>

                                <th>Email</th>
                                <th>Department</th>

                                <th>
                                    <button
                                        className="sort-button"
                                        onClick={() => handleSort("age")}
                                    >
                                        Age {getSortArrow("age")}
                                    </button>
                                </th>

                                <th>
                                    <button
                                        className="sort-button"
                                        onClick={() => handleSort("salary")}
                                    >
                                        Salary {getSortArrow("salary")}
                                    </button>
                                </th>

                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {sortedEmployees.map(employee => (
                                <tr key={employee._id}>

                                    <td>
                                        <div className="employee-name-cell">

                                            <div className="employee-avatar">
                                                {getInitials(employee.name)}
                                            </div>

                                            <span>
                                                <HighlightText
                                                    text={employee.name}
                                                    search={searchTerm}
                                                />
                                            </span>

                                        </div>
                                    </td>

                                    <td>
                                        <HighlightText
                                            text={employee.email}
                                            search={searchTerm}
                                        />
                                    </td>

                                    <td>
                                        {employee.department ? (
                                            <span
                                                className={`department-badge ${getDepartmentClass(employee.department)}`}
                                            >
                                                <HighlightText
                                                    text={employee.department}
                                                    search={searchTerm}
                                                />
                                            </span>
                                        ) : (
                                            <span className="cell-empty">—</span>
                                        )}
                                    </td>

                                    <td>{employee.age}</td>

                                    <td>
                                        ₹{Number(employee.salary || 0).toLocaleString("en-IN")}
                                    </td>

                                    <td>
                                        <div className="action-buttons">

                                            <Link
                                                to={`/employees/${employee._id}`}
                                                className="view-button"
                                            >
                                                View
                                            </Link>

                                            <button
                                                className="edit-button"
                                                onClick={() =>
                                                    setEditingEmployee({
                                                        ...employee
                                                    })
                                                }
                                            >
                                                Edit
                                            </button>

                                            <button
                                                className="delete-button"
                                                onClick={() =>
                                                    setDeleteTarget(employee)
                                                }
                                            >
                                                Delete
                                            </button>

                                        </div>
                                    </td>

                                </tr>
                            ))}
                        </tbody>

                    </table>

                </div>
            )}

            {/* Edit employee form */}
            {editingEmployee && (
                <div className="edit-form">

                    <h3>Edit Employee</h3>

                    <label>Full Name</label>
                    <input
                        type="text"
                        value={editingEmployee.name || ""}
                        onChange={(e) =>
                            setEditingEmployee({
                                ...editingEmployee,
                                name: e.target.value
                            })
                        }
                    />

                    <label>Email Address</label>
                    <input
                        type="email"
                        value={editingEmployee.email || ""}
                        onChange={(e) =>
                            setEditingEmployee({
                                ...editingEmployee,
                                email: e.target.value
                            })
                        }
                    />

                    <label>Age</label>
                    <input
                        type="number"
                        min="18"
                        step="1"
                        value={editingEmployee.age ?? ""}
                        onChange={(e) =>
                            setEditingEmployee({
                                ...editingEmployee,
                                age: e.target.value
                            })
                        }
                    />

                    <label>Department</label>
                    <select
                        value={editingEmployee.department || ""}
                        onChange={(e) =>
                            setEditingEmployee({
                                ...editingEmployee,
                                department: e.target.value
                            })
                        }
                    >
                        <option value="">Select Department</option>
                        <option value="IT">IT</option>
                        <option value="HR">HR</option>
                        <option value="Finance">Finance</option>
                        <option value="Marketing">Marketing</option>
                        <option value="Sales">Sales</option>
                        <option value="Operations">Operations</option>
                    </select>

                    <label>Salary</label>
                    <input
                        type="number"
                        min="0"
                        step="any"
                        value={editingEmployee.salary ?? ""}
                        onChange={(e) =>
                            setEditingEmployee({
                                ...editingEmployee,
                                salary: e.target.value
                            })
                        }
                    />

                    <div className="edit-actions">

                        <button
                            className="update-button"
                            onClick={updateEmployee}
                        >
                            Update Employee
                        </button>

                        <button
                            className="cancel-button"
                            onClick={() => setEditingEmployee(null)}
                        >
                            Cancel
                        </button>

                    </div>

                </div>
            )}

            {/* Delete confirmation modal */}
            {deleteTarget && (
                <div className="delete-modal-overlay">

                    <div className="delete-modal">

                        <h3>Delete Employee?</h3>

                        <p>
                            Are you sure you want to delete{" "}
                            <strong>{deleteTarget.name}</strong>?
                            This action cannot be undone.
                        </p>

                        <div className="delete-modal-actions">

                            <button
                                className="cancel-button"
                                onClick={() => setDeleteTarget(null)}
                            >
                                Cancel
                            </button>

                            <button
                                className="delete-button"
                                onClick={deleteEmployee}
                            >
                                Delete
                            </button>

                        </div>

                    </div>

                </div>
            )}

        </div>
    );
}

export default EmployeeList;
