
const Leave = require("../models/Leave");

// Employee: Submit leave request
const createLeaveRequest = async (req, res) => {
    try {
        const employeeId = req.user.employeeId;

        const {
            startDate,
            endDate,
            leaveType,
            reason
        } = req.body;

        if (!employeeId) {
            return res.status(400).json({
                message: "Employee profile is not linked to this account."
            });
        }

        if (!startDate || !endDate || !leaveType || !reason) {
            return res.status(400).json({
                message: "All leave fields are required."
            });
        }

        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        const isValidDate = (value) => {
            if (!datePattern.test(value)) return false;

            const parsed = new Date(`${value}T00:00:00Z`);

            return !Number.isNaN(parsed.getTime()) &&
                parsed.toISOString().slice(0, 10) === value;
        };

        if (!isValidDate(startDate) || !isValidDate(endDate)) {
            return res.status(400).json({
                message: "Please provide valid leave dates."
            });
        }

        if (endDate < startDate) {
            return res.status(400).json({
                message: "End date cannot be before start date."
            });
        }

        const allowedTypes = [
            "Casual",
            "Sick",
            "Personal",
            "Other"
        ];

        if (!allowedTypes.includes(leaveType)) {
            return res.status(400).json({
                message: "Invalid leave type."
            });
        }

        if (reason.trim().length < 5) {
            return res.status(400).json({
                message: "Please provide a reason of at least 5 characters."
            });
        }

        // Prevent overlapping pending or approved leave
        const overlappingLeave = await Leave.findOne({
            employeeId,
            status: { $in: ["Pending", "Approved"] },
            startDate: { $lte: endDate },
            endDate: { $gte: startDate }
        });

        if (overlappingLeave) {
            return res.status(409).json({
                message: "You already have a pending or approved leave request for these dates."
            });
        }

        const leave = new Leave({
            employeeId,
            startDate,
            endDate,
            leaveType,
            reason: reason.trim()
        });

        await leave.save();

        return res.status(201).json({
            message: "Leave request submitted successfully.",
            leave
        });

    } catch (error) {
        console.error("Create leave error:", error);

        return res.status(500).json({
            message: "Failed to submit leave request."
        });
    }
};

// Employee: Get own leave requests
const getMyLeaveRequests = async (req, res) => {
    try {
        const employeeId = req.user.employeeId;

        const leaves = await Leave.find({ employeeId })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            leaves
        });

    } catch (error) {
        console.error("My leave requests error:", error);

        return res.status(500).json({
            message: "Failed to fetch leave requests."
        });
    }
};

// Admin: Get all leave requests
const getAllLeaveRequests = async (req, res) => {
    try {
        const leaves = await Leave.find()
            .populate("employeeId", "name email department")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            leaves
        });

    } catch (error) {
        console.error("All leave requests error:", error);

        return res.status(500).json({
            message: "Failed to fetch leave requests."
        });
    }
};

// Admin: Approve or reject leave
const updateLeaveStatus = async (req, res) => {
    try {
        const { status } = req.body;

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({
                message: "Status must be Approved or Rejected."
            });
        }

        const leave = await Leave.findById(req.params.id);

        if (!leave) {
            return res.status(404).json({
                message: "Leave request not found."
            });
        }

        if (leave.status !== "Pending") {
            return res.status(409).json({
                message: "This leave request has already been reviewed."
            });
        }

        // Recheck overlap before approval in case another request
        // was approved after this request was submitted.
        if (status === "Approved") {
            const overlappingLeave = await Leave.findOne({
                _id: { $ne: leave._id },
                employeeId: leave.employeeId,
                status: "Approved",
                startDate: { $lte: leave.endDate },
                endDate: { $gte: leave.startDate }
            });

            if (overlappingLeave) {
                return res.status(409).json({
                    message: "Another approved leave overlaps these dates."
                });
            }
        }

        leave.status = status;
        leave.reviewedBy = req.user._id;
        leave.reviewedAt = new Date();

        await leave.save();

        return res.status(200).json({
            message: `Leave request ${status.toLowerCase()} successfully.`,
            leave
        });

    } catch (error) {
        console.error("Update leave status error:", error);

        return res.status(500).json({
            message: "Failed to update leave request."
        });
    }
};

module.exports = {
    createLeaveRequest,
    getMyLeaveRequests,
    getAllLeaveRequests,
    updateLeaveStatus
};
