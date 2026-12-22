// Shared by every list that is shown one page at a time.
const paging = (query, size = 25) => {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || size));
    return { page, limit, skip: (page - 1) * limit };
};

const pageCount = (total, limit) => Math.max(1, Math.ceil(total / limit));

// Treat what the user typed as plain text, not as a search pattern
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { paging, pageCount, escapeRegex };
