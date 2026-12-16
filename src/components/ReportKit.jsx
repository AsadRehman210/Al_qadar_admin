import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import EmptyState from "components/EmptyState";
import { SkeletonTable } from "components/Skeleton";
import { erpGet, buildQuery } from "api/erpClient";
import { tableRows } from "global/constant";

/**
 * Building blocks shared by the server-built report screens (Inventory, HR):
 * a tinted KPI card, a hook for one paged report endpoint, an "every row"
 * fetcher for exports (limit=0), a pager and a simple column-driven table.
 */

export const cardCls = "bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20";
export const thCls = "px-4 py-3 text-start text-xs font-medium text-slate-500 dark:text-white/40 whitespace-nowrap";
export const tdCls = "px-4 py-2.5 text-sm text-slate-700 dark:text-white/80 whitespace-nowrap";
export const inputCls = "h-9 px-3 rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-white";

export const Card = ({ label, value, sub, tone = "teal" }) => {
  const tones = {
    teal: "bg-teal-50 border-teal-200 text-teal-800 dark:bg-teal-500/10 dark:border-teal-500/20 dark:text-teal-200",
    blue: "bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-500/10 dark:border-blue-500/20 dark:text-blue-200",
    amber: "bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-200",
    red: "bg-red-50 border-red-200 text-red-800 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-200",
    purple: "bg-purple-50 border-purple-200 text-purple-800 dark:bg-purple-500/10 dark:border-purple-500/20 dark:text-purple-200",
    slate: "bg-slate-50 border-slate-200 text-slate-800 dark:bg-white/5 dark:border-white/10 dark:text-white",
  };
  return (
    <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
      <p className="text-xs opacity-80 mb-1">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
      {sub && <p className="text-xs opacity-70 mt-0.5">{sub}</p>}
    </div>
  );
};

// One server-paginated report: page/limit/filters in, rows + totals out.
export const useReport = (url, params) => {
  const [state, setState] = useState({ rows: [], total: 0, summary: null, loading: true, error: "" });
  const key = JSON.stringify(params);
  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: "" }));
    erpGet(`${url}?${buildQuery(params)}`).then((res) => {
      if (cancelled) return;
      if (res?.success) {
        setState({ rows: res.result || [], total: res.total_records || 0, summary: res.misc_data || null, loading: false, error: "" });
      } else if (res?.error_code === 404) {
        setState({ rows: [], total: 0, summary: null, loading: false, error: "" });
      } else {
        setState({ rows: [], total: 0, summary: null, loading: false, error: res?.error_message || res?.message || "" });
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, key]);
  return state;
};

// Every row for an export (limit=0 on the same endpoint and filters).
export const fetchAll = (url, params) => () =>
  erpGet(`${url}?${buildQuery({ ...params, page: 1, limit: 0 })}`).then((res) => (res?.success ? res.result || [] : []));

export const Pager = ({ page, total, limit, onPage, onLimit }) => {
  const { t } = useTranslation();
  const pages = Math.max(1, Math.ceil(total / limit.id));
  return (
    <div className="flex items-center flex-wrap gap-4 px-6 py-4 border-t border-slate-100 dark:border-white/10">
      <div className="flex items-center gap-3">
        <SelectDropdown data={tableRows} selected={limit} setSelected={onLimit} hideClear classes="!h-9 !rounded-lg !min-w-[80px]" />
        <span className="text-xs text-slate-500 dark:text-white/50 whitespace-nowrap">{t("reports:per_page")}</span>
        <span className="text-xs text-slate-400">{t("reports:inv_rows_total", { count: total })}</span>
      </div>
      <div className="pagination ltr:ml-auto rtl:mr-auto">
        <Pagination
          breakLabel="..."
          nextLabel={<FaAngleRight />}
          previousLabel={<FaAngleLeft />}
          onPageChange={(e) => onPage(e.selected + 1)}
          pageRangeDisplayed={3}
          marginPagesDisplayed={1}
          pageCount={pages}
          forcePage={Math.min(page, pages) - 1}
          renderOnZeroPageCount={null}
          containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
        />
      </div>
    </div>
  );
};

export const ReportTable = ({ columns, rows, loading, onRowClick, footer }) => (
  <div className="overflow-x-auto">
    {loading ? (
      <div className="p-6"><SkeletonTable rows={6} columns={Math.min(columns.length, 8)} /></div>
    ) : !rows.length ? (
      <EmptyState />
    ) : (
      <table className="w-full">
        <thead>
          <tr className="border-b border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-white/5">
            {columns.map((c) => <th key={c.label} className={`${thCls} ${c.num ? "text-end" : ""}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.variantId || r.batchId || i}
              className={`border-b border-slate-50 dark:border-white/5 ${onRowClick ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5" : ""}`}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
            >
              {columns.map((c) => (
                <td key={c.label} className={`${tdCls} ${c.num ? "text-end tabular-nums" : ""} ${c.className || ""}`}>
                  {c.render ? c.render(r) : c.value(r)}
                </td>
              ))}
            </tr>
          ))}
          {footer}
        </tbody>
      </table>
    )}
  </div>
);

export const exportCols = (columns) => columns.filter((c) => !c.noExport).map((c) => ({ label: c.label, value: c.value }));

