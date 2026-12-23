import { useState } from "react";

const COLOURS = { Ready: "present", "Account created": "present", Received: "on-leave", "Correction needed": "bad" };

export function StatusBadge({ joiner }) {
    return (
        <>
            <span className={`state ${COLOURS[joiner.status] || ""}`}>{joiner.status}</span>
            {joiner.late && <span className="state bad nj-late">Late</span>}
        </>
    );
}

// Shows whether an email went out. If not, HR can copy the text and send it.
export function MailResult({ mail, onClose }) {
    const [copied, setCopied] = useState(false);
    if (!mail) return null;

    const { to, subject, text } = mail.message;
    const copy = async () => {
        await navigator.clipboard.writeText(`To: ${to}\nSubject: ${subject}\n\n${text}`);
        setCopied(true);
    };

    return (
        <section className="onboarding-card mail-box">
            <h2>{mail.sent ? `Email sent to ${to}` : "Email not sent. Copy it and send it yourself."}</h2>
            {!mail.sent && <p>{mail.reason}</p>}
            {!mail.sent && (
                <pre>{`To: ${to}\nSubject: ${subject}\n\n${text}`}</pre>
            )}
            <div className="onboarding-actions">
                <button type="button" className="secondary-action" onClick={onClose}>Close</button>
                {!mail.sent && <button type="button" className="primary-action" onClick={copy}>{copied ? "Copied" : "Copy message"}</button>}
            </div>
        </section>
    );
}
