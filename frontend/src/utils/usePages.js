import { useState } from "react";

export const PAGE_SIZE = 25;

// For lists that are already loaded: draw only one page of rows at a time.
export function usePages(items, filterKey, size = PAGE_SIZE) {
    const [state, setState] = useState({ page: 1, key: filterKey });
    const pages = Math.max(1, Math.ceil(items.length / size));
    // changing a filter starts again from page 1
    const page = Math.min(state.key === filterKey ? state.page : 1, pages);

    return {
        shown: items.slice((page - 1) * size, page * size),
        pager: { page, pages, size, total: items.length, onChange: (next) => setState({ page: next, key: filterKey }) }
    };
}
