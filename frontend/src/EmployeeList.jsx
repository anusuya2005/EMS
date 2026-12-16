
import { useState, useEffect } from "react";

function EmployeeList() {

    const [employees, setEmployees] = useState([]);
    const [editingEmployee, setEditingEmployee] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    // Get all employees
    useEffect(() => {
        fetchEmployees();
    }, []);

    const fetchEmployees = async () => {
        try {
            const response = await fetch(
                "http://localhost:5000/employees"
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to fetch employees");
            }

            setEmployees(data);

        } catch (error) {
            console.log("Error fetching employees:", error);
        }
    };

    // Delete employee
    const deleteEmployee = async (id) => {
        try {
            const response = await fetch(
                `http://localhost:5000/employees/${id}`,
                {
                    method: "DELETE"
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message);
            }

            alert("Employee deleted successfully!");

            fetchEmployees();

        } catch (error) {
            alert(error.message);
        }
    };

    // Select employee for editing
    const editEmployee = (employee) => {
        setEditingEmployee({ ...employee });
    };

    // Update employee
    const updateEmployee = async (e) => {
        e.preventDefault();

        try {
            const response = await fetch(
                `http://localhost:5000/employees/${editingEmployee._id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(editingEmployee)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message);
            }

            alert("Employee updated successfully!");

            setEditingEmployee(null);

            fetchEmployees();

        } catch (error) {
            alert(error.message);
        }
    };

    // Search employees by name
    const filteredEmployees = employees.filter((employee) =>
        employee.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div>
            <h2>Employee List</h2>

            {/* Search Employee */}
            <input
                type="text"
                placeholder="Search employee by name"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
            />

            {/* Edit Employee Form */}
            {editingEmployee && (
                <div>
                    <h2>Edit Employee</h2>

                    <form onSubmit={updateEmployee}>

                        <input
                            placeholder="Name"
                            value={editingEmployee.name}
                            onChange={(e) =>
                                setEditingEmployee({
                                    ...editingEmployee,
                                    name: e.target.value
                                })
                            }
                            required
                        />

                        <input
                            type="number"
                            placeholder="Age"
                            value={editingEmployee.age}
                            onChange={(e) =>
                                setEditingEmployee({
                                    ...editingEmployee,
                                    age: Number(e.target.value)
                                })
                            }
                            required
                        />

                        <input
                            type="email"
                            placeholder="Email"
                            value={editingEmployee.email}
                            onChange={(e) =>
                                setEditingEmployee({
                                    ...editingEmployee,
                                    email: e.target.value
                                })
                            }
                            required
                        />

                        <input
                            placeholder="Department"
                            value={editingEmployee.department}
                            onChange={(e) =>
                                setEditingEmployee({
                                    ...editingEmployee,
                                    department: e.target.value
                                })
                            }
                            required
                        />

                        <input
                            type="number"
                            placeholder="Salary"
                            value={editingEmployee.salary}
                            onChange={(e) =>
                                setEditingEmployee({
                                    ...editingEmployee,
                                    salary: Number(e.target.value)
                                })
                            }
                            required
                        />

                        <button type="submit">
                            Update Employee
                        </button>

                        <button
                            type="button"
                            onClick={() => setEditingEmployee(null)}
                        >
                            Cancel
                        </button>

                    </form>
                </div>
            )}

            {/* Display Employees */}
            {filteredEmployees.length > 0 ? (
                filteredEmployees.map((employee) => (
                    <div key={employee._id}>
                        <h3>{employee.name}</h3>

                        <p>Age: {employee.age}</p>
                        <p>Email: {employee.email}</p>
                        <p>Department: {employee.department}</p>
                        <p>Salary: {employee.salary}</p>

                        <button onClick={() => editEmployee(employee)}>
                            Edit
                        </button>

                        <button onClick={() => deleteEmployee(employee._id)}>
                            Delete
                        </button>

                        <hr />
                    </div>
                ))
            ) : (
                <p>No employees found.</p>
            )}

        </div>
    );
}

export default EmployeeList;
