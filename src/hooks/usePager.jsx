import { useState } from "react";
import Pagination from "components/Pagination";

/**
 * Pagination for a list that is already fully loaded (a detail page or a tab).
 * Returns `paginate(rows)` → { rows: this page, offset, pager }. `pager` is
 * null while everything fits on one page. A change of `resetKey` (the page's
 * search / filters) goes back to page 1.
 */
const usePager = (size = 10, resetKey = "") => {
  const [state, setState] = useState({ page: 0, key: resetKey });
  const wanted = state.key === resetKey ? state.page : 0;

  return (list) => {
    const pageCount = Math.ceil(list.length / size);
    const page = Math.min(wanted, Math.max(pageCount - 1, 0));
    const offset = page * size;
    return {
      rows: list.slice(offset, offset + size),
      offset,
      pager:
        pageCount > 1 ? (
          <div className="flex justify-end p-3">
            <Pagination
              pageCount={pageCount}
              forcePage={page}
              onPageChange={({ selected }) => setState({ page: selected, key: resetKey })}
            />
          </div>
        ) : null,
    };
  };
};

export default usePager;
