import { useCallback, useRef, useState } from "react";
import { useDispatch } from "react-redux";

/**
 * Local (non-Redux) variant of the fetchXDropdown pattern — for pickers that
 * appear more than once on a page (e.g. one Variant picker per invoice line).
 * Sharing one Redux-backed dropdown list across N repeated pickers would mean
 * searching in row 2 clobbers row 1's visible options; this keeps each
 * instance's page/search/results in its own local state while still hitting
 * the exact same paginated, searchable backend endpoint via the real
 * fetchXDropdown thunk (dispatched for its side effect + read via .unwrap(),
 * never subscribed to the shared slice state).
 *
 * @param {Function} fetchThunk - e.g. fetchVariantsDropdown
 * @param {Object} extraParams - static extra query params (e.g. { productId })
 */
export const useLocalDropdownSearch = (fetchThunk, extraParams = {}) => {
  const dispatch = useDispatch();
  const [options, setOptions] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [paginationLoading, setPaginationLoading] = useState(false);
  const searchRef = useRef("");
  const extraParamsRef = useRef(extraParams);
  extraParamsRef.current = extraParams;

  const fetchPage = useCallback(
    async (targetPage, search, { first = false } = {}) => {
      if (first) setLoading(true);
      else setPaginationLoading(true);
      try {
        const res = await dispatch(
          fetchThunk({ page: targetPage, search, ...extraParamsRef.current })
        ).unwrap();
        const result = res?.result || [];
        setOptions((prev) => (targetPage === 1 ? result : [...prev, ...result]));
        setHasMore(targetPage < (res?.total_pages || 0));
        setPage(targetPage);
      } finally {
        setLoading(false);
        setPaginationLoading(false);
      }
    },
    [dispatch, fetchThunk]
  );

  const search = useCallback(
    (value) => {
      searchRef.current = value;
      fetchPage(1, value, { first: true });
    },
    [fetchPage]
  );

  const loadMore = useCallback(() => {
    if (!hasMore || paginationLoading) return;
    fetchPage(page + 1, searchRef.current);
  }, [fetchPage, hasMore, page, paginationLoading]);

  const init = useCallback(() => {
    fetchPage(1, "", { first: true });
  }, [fetchPage]);

  return { options, setOptions, hasMore, loading, paginationLoading, onApiSearch: search, onLoadMore: loadMore, init };
};
