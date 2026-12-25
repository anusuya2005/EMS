import { useState } from "react";
import { DOCUMENT_LABELS } from "./DocumentList";
import { api, apiUrl } from "../utils/api";
import { guessType } from "../utils/guessType";

// What the automatic mail check did, and the files HR still has to sort
function MailCheckCard({ joiner, base, onChange }) {
    const [preview, setPreview] = useState(null); // { id, url, pdf }
    const [types, setTypes] = useState({});
    const [error, setError] = useState("");

    if (!joiner.mailNotes?.length && !joiner.unsorted?.length) return null;

    const open = async (file) => {
        setError("");
        if (preview) URL.revokeObjectURL(preview.url);
        if (preview?.id === file._id) return setPreview(null);
        const response = await fetch(apiUrl(`${base}/unsorted/${file._id}`), {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
        });
        if (!response.ok) return setError("Unable to open this file.");
        setPreview({ id: file._id, url: URL.createObjectURL(await response.blob()), pdf: file.mimeType === "application/pdf" });
    };

    // what HR picked, or else a suggestion from the file name
    const typeOf = (file) => types[file._id] ?? (joiner.askedDocuments.includes(guessType(file.originalName)) ? guessType(file.originalName) : "");

    const sort = async (file, type) => {
        setError("");
        try {
            onChange(await api(`${base}/unsorted/${file._id}`, { method: "PATCH", body: { type } }));
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <section className="onboarding-card">
            <div className="onboarding-section-title"><div><h2>Mail check</h2><p>Gemma reads the files. You still approve them.</p></div></div>
            {error && <div className="onboarding-alert error">{error}</div>}

            {joiner.unsorted.map((file) => (
                <div key={file._id} className="mail-file">
                    <p><strong>{file.originalName}</strong><br /><span className="muted">{file.note}</span></p>
                    <div className="onboarding-actions">
                        <button type="button" className="secondary-action" onClick={() => open(file)}>{preview?.id === file._id ? "Close" : "View"}</button>
                        <select aria-label="Which document is this?" value={typeOf(file)} onChange={(e) => setTypes((old) => ({ ...old, [file._id]: e.target.value }))}>
                            <option value="">Which document is this?</option>
                            {joiner.askedDocuments.map((type) => <option key={type} value={type}>{DOCUMENT_LABELS[type]}</option>)}
                        </select>
                        <button type="button" className="primary-action" disabled={!typeOf(file)} onClick={() => sort(file, typeOf(file))}>Add</button>
                        <button type="button" className="secondary-action" onClick={() => window.confirm(`Delete "${file.originalName}"? This cannot be undone.`) && sort(file, "")}>Delete</button>
                    </div>
                    {preview?.id === file._id && (preview.pdf
                        ? <iframe title={file.originalName} src={preview.url} style={{ width: "100%", height: 420, border: 0 }} />
                        : <img alt={file.originalName} src={preview.url} style={{ maxWidth: "100%", maxHeight: 420 }} />)}
                </div>
            ))}

            <ul>
                {[...joiner.mailNotes].reverse().map((note, index) => (
                    <li key={index}>{note.text} <span className="muted">({new Date(note.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })})</span></li>
                ))}
            </ul>
        </section>
    );
}

export default MailCheckCard;
