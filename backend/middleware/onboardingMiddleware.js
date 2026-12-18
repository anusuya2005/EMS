const Employee = require("../models/Employee");

const requireOnboardingApproved = async (req, res, next) => {
    try {
        if (req.user?.role === "admin") return next();

        const employee = await Employee.findById(req.user?.employeeId)
            .select("onboardingStatus");

        if (!employee) {
            return res.status(404).json({
                message: "Employee profile not found."
            });
        }

        if (employee.onboardingStatus !== "Approved") {
            return res.status(403).json({
                code: "ONBOARDING_NOT_APPROVED",
                onboardingStatus: employee.onboardingStatus,
                message: "Complete onboarding and wait for Admin approval before using this feature."
            });
        }

        req.employee = employee;
        next();
    } catch (error) {
        return res.status(500).json({
            message: "Unable to verify onboarding status."
        });
    }
};

module.exports = { requireOnboardingApproved };
