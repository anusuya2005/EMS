// First day an employee can be marked absent: joining date, or else the day the record was created.
export const startDate = (employee) => {
    const value = employee?.employmentDetails?.joiningDate || employee?.createdAt;
    return value ? new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "";
};
