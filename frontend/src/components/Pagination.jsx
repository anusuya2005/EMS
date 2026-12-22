import { PAGE_SIZE } from "../utils/usePages";

// Page buttons shown under a long list
function Pagination({ page, pages, total, size = PAGE_SIZE, onChange }) {
    if (total <= size) return null; // one page needs no buttons

    return (
        <nav className="pager" aria-label="Pages">
            <span>Showing {(page - 1) * size + 1}–{Math.min(page * size, total)} of {total}</span>
            <div>
                <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
                <span>Page {page} of {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
            </div>
        </nav>
    );
}

export default Pagination;
