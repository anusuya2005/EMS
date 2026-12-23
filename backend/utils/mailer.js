const nodemailer = require("nodemailer");

// Sends an email when MAIL_USER and MAIL_PASSWORD are set in backend/.env.
// If they are not, nothing is sent and HR gets the text to copy.
const sendMail = async ({ to, subject, text, html }) => {
    const message = { to, subject, text, html };
    const user = process.env.MAIL_USER;
    // Gmail shows app passwords with spaces in them
    const pass = (process.env.MAIL_PASSWORD || "").replace(/\s/g, "");

    if (!user || !pass) return { sent: false, reason: "Email is not set up yet.", message };

    try {
        const transport = nodemailer.createTransport({
            service: "gmail",
            auth: { user, pass },
            connectionTimeout: 10000,
            socketTimeout: 20000
        });
        await transport.sendMail({ from: { name: "HR Team", address: user }, ...message });
        return { sent: true, message };
    } catch (error) {
        console.error("Email error:", error.message);
        return { sent: false, reason: "The email could not be sent. Check the mail settings.", message };
    }
};

module.exports = { sendMail };
