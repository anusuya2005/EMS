const { LABELS } = require("./documentRules");

// The words of the three emails.
// Each email has two versions: "html" is the designed one people see,
// "text" is the plain one HR can copy when email is not set up.

// Typed text (names, reasons) must never be read as HTML
const safe = (value) => String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const niceDate = (date) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
const reference = (joiner) => `ONB-${String(joiner._id).slice(-5).toUpperCase()}`;
const numbered = (types) => types.map((type, index) => `${index + 1}. ${LABELS[type]}`);
const HOW_TO_SEND = "Attach PDF, JPG or PNG files, each smaller than 5 MB.";
const DETAILS = ["Phone number", "Date of birth (DD/MM/YYYY)", "Gender", "Street", "City", "State", "PIN code", "Emergency contact name", "Relation to you", "Emergency contact phone"];

// ---------- Small building blocks of the design ----------
// Email apps ignore style sheets, so every style is written on the tag itself
const paragraph = (content) => `<p style="margin:0 0 14px">${content}</p>`;
const heading = (content) => `<p style="margin:22px 0 8px;font-weight:bold;color:#16233b">${content}</p>`;
const box = (content) => `<div style="background:#f5f7fb;border:1px solid #e3e8f0;border-radius:8px;padding:14px 18px">${content}</div>`;
const items = (tag, lines) => `<${tag} style="margin:0;padding-left:20px">${lines.map((line) => `<li style="margin:4px 0">${line}</li>`).join("")}</${tag}>`;
const hello = (joiner) => paragraph(`Dear <strong>${safe(joiner.name)}</strong>,`);
const byDate = (joiner) => `<strong style="color:#b45309">${niceDate(joiner.dueDate)}</strong>`;
const howToSend = () => heading("How to send them") + items("ul", [
    "<strong>Reply to this email</strong> and attach the files",
    "PDF, JPG or PNG only, each smaller than <strong>5 MB</strong>",
    "One file for each document"
]);

// The frame around every email: coloured header, message, signature, footer
const layout = (title, body, footer) => `
<div style="background:#eef1f6;padding:24px 12px;font-family:'Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.6;color:#1f2937">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e3e8f0;border-radius:10px;overflow:hidden">
    <div style="background:#16233b;padding:18px 28px">
      <div style="color:#aab6d3;font-size:12px;letter-spacing:1px">HR TEAM</div>
      <div style="color:#ffffff;font-size:19px;font-weight:bold">${title}</div>
    </div>
    <div style="padding:24px 28px">
      ${body}
      <p style="margin:24px 0 0">Regards,<br><strong>HR Team</strong></p>
    </div>
    <div style="background:#f8fafc;border-top:1px solid #e3e8f0;padding:12px 28px;font-size:12px;color:#6b7280">${footer}</div>
  </div>
</div>`;

// ---------- 1. Ask for documents ----------
const requestEmail = (joiner) => ({
    to: joiner.personalEmail,
    subject: `Documents required before joining - ${joiner.name} (${reference(joiner)})`,
    text: [
        `Dear ${joiner.name},`,
        "",
        `Congratulations and welcome! Please reply to this email by ${niceDate(joiner.dueDate)} with these documents:`,
        "",
        ...numbered(joiner.askedDocuments),
        "",
        HOW_TO_SEND,
        "",
        "Please also fill in these details in your reply:",
        ...DETAILS.map((label) => `${label}:`),
        "",
        "Regards,",
        "HR Team"
    ].join("\n"),
    html: layout(
        "Documents needed before you join",
        hello(joiner)
        + paragraph("<strong>Congratulations and welcome!</strong> We are happy to have you join us.")
        + paragraph(`Please send us the documents below by ${byDate(joiner)}.`)
        + heading("Documents to send")
        + box(items("ol", joiner.askedDocuments.map((type) => `<strong>${LABELS[type]}</strong>`)))
        + howToSend()
        + heading("Please also type these details in your reply")
        + box(DETAILS.map((label) => `${label}:`).join("<br>"))
        + `<p style="margin:18px 0 0">If you have any questions, just reply to this email.</p>`,
        `Reference: <strong>${reference(joiner)}</strong>. Please keep the same subject line when you reply.`
    )
});

// ---------- 2. Remind about pending documents ----------
const reminderEmail = (joiner, { missing, rejected }) => {
    const lines = [`Dear ${joiner.name},`, "", "These documents are still pending."];
    if (missing.length) lines.push("", "Not received yet:", ...numbered(missing));
    if (rejected.length) lines.push("", "Please send again:", ...rejected.map((doc) => `- ${LABELS[doc.type]}: ${doc.reviewRemark}`));
    lines.push("", `Please reply to this email by ${niceDate(joiner.dueDate)}.`, HOW_TO_SEND, "", "Regards,", "HR Team");

    let body = hello(joiner) + paragraph("This is a friendly reminder. We are still waiting for some documents from you.");
    if (missing.length) {
        body += heading("Not received yet") + box(items("ol", missing.map((type) => `<strong>${LABELS[type]}</strong>`)));
    }
    if (rejected.length) {
        body += heading("Please send again") + box(items("ul", rejected.map((doc) =>
            `<strong>${LABELS[doc.type]}</strong><br><span style="color:#b91c1c">Reason: ${safe(doc.reviewRemark)}</span>`)));
    }
    body += `<p style="margin:18px 0 0">Please send them by ${byDate(joiner)}.</p>` + howToSend();

    return {
        to: joiner.personalEmail,
        subject: `Reminder: documents pending - ${joiner.name} (${reference(joiner)})`,
        text: lines.join("\n"),
        html: layout("Reminder: some documents are pending", body, `Reference: <strong>${reference(joiner)}</strong>`)
    };
};

// ---------- 3. The account is ready ----------
const accountEmail = (joiner, email, password) => ({
    to: joiner.personalEmail,
    subject: `Your company email id and password - ${joiner.name}`,
    text: [
        `Dear ${joiner.name},`,
        "",
        "Your employee account is ready.",
        "",
        `Company email id: ${email}`,
        `Temporary password: ${password}`,
        "",
        "Use these to sign in to the employee portal. You will be asked to choose a new password the first time.",
        "",
        "Regards,",
        "HR Team"
    ].join("\n"),
    html: layout(
        "Your employee account is ready",
        hello(joiner)
        + paragraph("<strong>Welcome to the team!</strong> Your documents are approved and your account has been created.")
        + box(`Company email id<br><strong>${safe(email)}</strong>
            <br><br>Temporary password<br><strong style="font-family:Consolas,monospace;font-size:17px;letter-spacing:1px">${safe(password)}</strong>`)
        + `<p style="margin:18px 0 0">Use these to sign in to the employee portal. You will be asked to <strong>choose a new password</strong> the first time. Please do not share this password with anyone.</p>`,
        `Reference: <strong>${reference(joiner)}</strong>`
    )
});

// ---------- 4. Reply after the automatic check of the documents ----------
const checkReplyEmail = (joiner, problems, missing) => {
    const lines = [`Dear ${joiner.name},`, "", "Thank you. We checked the documents you sent."];
    if (problems.length) lines.push("", "Please send these again:", ...problems.map((item) => `- ${item}`));
    if (missing.length) lines.push("", "Still needed:", ...numbered(missing));
    lines.push("", `Please reply to this email by ${niceDate(joiner.dueDate)}.`, HOW_TO_SEND, "", "Regards,", "HR Team");

    let body = hello(joiner) + paragraph("Thank you. We checked the documents you sent.");
    if (problems.length) body += heading("Please send these again") + box(items("ul", problems.map(safe)));
    if (missing.length) body += heading("Still needed") + box(items("ol", missing.map((type) => `<strong>${LABELS[type]}</strong>`)));
    body += `<p style="margin:18px 0 0">Please send them by ${byDate(joiner)}.</p>` + howToSend();

    return {
        to: joiner.personalEmail,
        subject: `Documents checked: action needed - ${joiner.name} (${reference(joiner)})`,
        text: lines.join("\n"),
        html: layout("We checked your documents", body, `Reference: <strong>${reference(joiner)}</strong>`)
    };
};

module.exports = { requestEmail, reminderEmail, accountEmail, checkReplyEmail };
