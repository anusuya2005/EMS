import { useState } from "react";

function EmployeeForm() {

    const [name, setName] = useState("");
    const [age, setAge] = useState("");
    const [email, setEmail] = useState("");
    const [department, setDepartment] = useState("");
    const [salary, setSalary] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();

        const employeeData = {
            name,
            age: Number(age),
            email,
            department,
            salary: Number(salary)
        };

        try {
            const response = await fetch(
                "http://localhost:5000/employees",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(employeeData)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to add employee");
            }

            alert("Employee added successfully!");

            setName("");
            setAge("");
            setEmail("");
            setDepartment("");
            setSalary("");

        } catch (error) {
            alert(error.message);
        }
    };

    return (
        <div className="employee-form-card">
            <h2>Add Employee</h2>

            <form onSubmit={handleSubmit}>

                <input
                    placeholder="Employee Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                />

                <input
                    type="number"
                    placeholder="Age"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    required
                />

                <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                />

                <input
                    placeholder="Department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    required
                />

                <input
                    type="number"
                    placeholder="Salary"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    required
                />

                <button type="submit">Add Employee</button>

            </form>
        </div>
    );
}

export default EmployeeForm;
