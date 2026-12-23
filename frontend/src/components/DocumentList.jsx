import { useEffect, useState } from "react";
import "./DocumentList.css";

// Friendly names for document types
export const DOCUMENT_LABELS = {
    aadhaar: "Aadhaar",
    pan: "PAN",
    resume: "Resume",
    educationCertificate: "Education certificate",
    experienceCertificate: "Experience certificate",
    relievingLetter: "Relieving letter",
    tenthMarksheet: "10th mark sheet",
    twelfthMarksheet: "12th mark sheet",
    passportPhoto: "Passport-size photo",
    passport: "Passport",
    addressProof: "Address proof",
    cancelledCheque: "Cancelled cheque",
    offerLetter: "Signed offer letter",
    medicalCertificate: "Medical certificate",
    policeVerification: "Police verification",
    salarySlips: "Salary slips (3 months, in one PDF)",
    form16: "Form 16"
};

const statusText = {
    Pending: "Pending review",
    Verified: "Verified",
    CorrectionRequired: "Correction required"
};

const formatSize = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

// Shows a list of documents with View + Download buttons.
// `urlFor(doc)` must return the protected API address of that document.
function DocumentList({ documents = [], urlFor, extraActions }) {
    const token = localStorage.getItem("token");
    const [viewer, setViewer] = useState(null); // { doc, blobUrl }
    const [busyId, setBusyId] = useState("");
    const [error, setError] = useState("");

    // Free the browser memory used by the preview when it closes
    useEffect(() => {
        return () => {
            if (viewer?.blobUrl) URL.revokeObjectURL(viewer.blobUrl);
        };
    }, [viewer]);

    // Ask the server for the file. The token proves who we are.
    const fetchBlob = async (doc, download) => {
        const response = await fetch(`${urlFor(doc)}${download ? "?download=1" : ""}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!response.ok) {
            let message = "Unable to open this document.";
            try { message = (await response.json()).message || message; } catch { /* not JSON */ }
            throw new Error(message);
        }
        return response.blob();
    };

    const handleView = async (doc) => {
        setError("");
        try {
            setBusyId(doc._id);
            const blob = await fetchBlob(doc, false);
            setViewer({ doc, blobUrl: URL.createObjectURL(blob) });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusyId("");
        }
    };

    const handleDownload = async (doc) => {
        setError("");
        try {
            setBusyId(doc._id);
            const blob = await fetchBlob(doc, true);
            const blobUrl = URL.createObjectURL(blob);
            // NOTE: we call the variable `doc`, never `document`,
            // because `document` is the browser's own built-in object.
            const link = window.document.createElement("a");
            link.href = blobUrl;
            link.download = doc.originalName;
            link.click();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusyId("");
        }
    };

    const isPdf = viewer?.doc.mimeType === "application/pdf";
    const isImage = viewer?.doc.mimeType?.startsWith("image/");

    return (
        <div className="doc-list">
            {error && <div className="doc-error">{error}</div>}

            {documents.length === 0 && <p className="doc-empty">No documents uploaded.</p>}

            {documents.map((doc) => (
                <div className="doc-row" key={doc._id}>
                    <div className="doc-info">
                        <strong>{DOCUMENT_LABELS[doc.type] || doc.type}</strong>
                        <small>{doc.originalName} · {formatSize(doc.size)}</small>
                        {doc.reviewRemark && <small className="doc-remark">Remark: {doc.reviewRemark}</small>}
                    </div>
                    <span className={`doc-badge doc-${doc.verificationStatus}`}>
                        {statusText[doc.verificationStatus] || doc.verificationStatus}
                    </span>
                    <div className="doc-actions">
                        <button type="button" disabled={busyId === doc._id} onClick={() => handleView(doc)}>View</button>
                        <button type="button" disabled={busyId === doc._id} onClick={() => handleDownload(doc)}>Download</button>
                        {extraActions?.(doc)}
                    </div>
                </div>
            ))}

            {viewer && (
                <div className="doc-modal" onClick={() => setViewer(null)}>
                    <div className="doc-modal-box" onClick={(event) => event.stopPropagation()}>
                        <div className="doc-modal-head">
                            <div>
                                <strong>{DOCUMENT_LABELS[viewer.doc.type]}</strong>
                                <small>{viewer.doc.originalName}</small>
                            </div>
                            <div className="doc-actions">
                                <button type="button" onClick={() => handleDownload(viewer.doc)}>Download</button>
                                <button type="button" onClick={() => setViewer(null)}>Close</button>
                            </div>
                        </div>
                        <div className="doc-modal-body">
                            {isPdf && <iframe title={viewer.doc.originalName} src={viewer.blobUrl} />}
                            {isImage && <img alt={viewer.doc.originalName} src={viewer.blobUrl} />}
                            {!isPdf && !isImage && <p>This file type cannot be previewed. Please download it.</p>}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default DocumentList;
