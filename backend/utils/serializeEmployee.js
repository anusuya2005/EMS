// Turns an Employee database record into something SAFE to send to the browser.
// Mainly: we never send storedName (the real file name on our server disk).

const serializeEmployee = (employee) => {
    const data = employee.toObject ? employee.toObject() : { ...employee };
    data.documents = (data.documents || []).map((document) => ({
        _id: document._id,
        type: document.type,
        originalName: document.originalName,
        mimeType: document.mimeType,
        size: document.size,
        uploadedAt: document.uploadedAt,
        verificationStatus: document.verificationStatus,
        reviewRemark: document.reviewRemark
    }));
    return data;
};

module.exports = { serializeEmployee };
