import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import SearchInput from "components/SearchInput";
import DateField from "components/DateField";
import ExportButton from "components/ExportButton";
import EmptyState from "components/EmptyState";
import { SkeletonCards, SkeletonTable } from "components/Skeleton";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { tableRows } from "global/constant";
import { formatAmount, formatDisplayDate } from "global/helper";
import { tenantCurrency } from "global/currency";
import { localTodayIso } from "global/today";
import { loadWarehouses, warehouseById } from "global/dropdownLoaders";

/**
 * Inventory reports, every figure built on the server for the whole
 * company (no 1000-row cap): stock levels by status, valuation at cost next
 * to the Inventory account in the books, movement for a period, and aging /
 * slow-moving stock. Each table exports every matching row.
 */

const cardCls = "bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20";
const thCls = "px-4 py-3 text-start text-xs font-medium text-slate-500 dark:text-white/40 whitespace-nowrap";
const tdCls = "px-4 py-2.5 text-sm text-slate-700 dark:text-white/80 whitespace-nowrap";
const inputCls = "h-9 px-3 rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-white";

const qtyFmt = (v) => (parseFloat(v) || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });
const money = (v) => formatAmount(v);
const firstOfMonth = () => `${localTodayIso().slice(0, 7)}-01`;

const Card = ({ label, value, sub, tone = "teal" }) => {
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
const useReport = (url, params) => {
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
const fetchAll = (url, params) => () =>
  erpGet(`${url}?${buildQuery({ ...params, page: 1, limit: 0 })}`).then((res) => (res?.success ? res.result || [] : []));

const Pager = ({ page, total, limit, onPage, onLimit }) => {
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

const ReportTable = ({ columns, rows, loading, onRowClick, footer }) => (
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

const exportCols = (columns) => columns.filter((c) => !c.noExport).map((c) => ({ label: c.label, value: c.value }));

const WarehouseFilter = ({ value, onChange }) => {
  const { t } = useTranslation();
  const loader = useMemo(() => loadWarehouses(), []);
  return (
    <div className="min-w-[200px]">
      <ApiSelectDropdown
        loadOptions={loader}
        resolveOption={warehouseById}
        selected={value ? { id: value } : {}}
        setSelected={(v) => onChange(v?.id || null)}
        placeholder={t("reports:inv_all_warehouses")}
      />
    </div>
  );
};

const statusBadge = (t, status) => (
  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${status === "out_of_stock" ? "bg-red-100 text-red-700" : status === "low_stock" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
    {status === "out_of_stock" ? t("reports:status_out") : status === "low_stock" ? t("reports:status_low") : t("reports:status_ok")}
  </span>
);
const statusText = (t, status) =>
  status === "out_of_stock" ? t("reports:status_out") : status === "low_stock" ? t("reports:status_low") : t("reports:status_ok");

const UomList = ({ list }) =>
  (list || []).length ? (list || []).slice(0, 4).map((u) => `${qtyFmt(u.qty)} ${u.unit}`).join(" · ") : "0";

// ── Stock levels ──────────────────────────────────────────────────────────
const StockLevels = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currency = tenantCurrency();
  const statusOptions = [
    { id: "", title: t("reports:inv_all_statuses") },
    { id: "low_stock", title: t("reports:status_low") },
    { id: "out_of_stock", title: t("reports:status_out") },
    { id: "low_stock,out_of_stock", title: t("reports:inv_needs_reorder") },
    { id: "in_stock", title: t("reports:status_ok") },
  ];
  const [status, setStatus] = useState(statusOptions[0]);
  const [warehouseId, setWarehouseId] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(tableRows[0]);
  const params = { status: status.id || undefined, warehouseId: warehouseId || undefined, search: search || undefined };
  const { rows, total, summary, loading, error } = useReport(erpUrls.stock, { ...params, page, limit: limit.id });

  const columns = [
    { label: t("reports:sku"), value: (r) => r.sku || "—", className: "font-mono text-xs" },
    { label: t("reports:product"), value: (r) => r.productName || "—" },
    { label: t("reports:variant"), value: (r) => r.variantName || "—" },
    { label: t("reports:inv_unit"), value: (r) => r.unit || "—" },
    { label: t("reports:on_hand"), value: (r) => r.totalQty, render: (r) => qtyFmt(r.totalQty), num: true },
    { label: t("reports:reserved"), value: (r) => r.reservedQty || 0, render: (r) => qtyFmt(r.reservedQty), num: true },
    { label: t("reports:available"), value: (r) => r.availableQty ?? r.totalQty, render: (r) => qtyFmt(r.availableQty ?? r.totalQty), num: true },
    { label: t("reports:min_qty"), value: (r) => r.minQty || 0, render: (r) => qtyFmt(r.minQty), num: true },
    { label: `${t("reports:inv_value")} (${currency})`, value: (r) => r.stockValue || 0, render: (r) => money(r.stockValue), num: true },
    { label: t("reports:status"), value: (r) => statusText(t, r.status), render: (r) => statusBadge(t, r.status) },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card label={t("reports:total_skus")} value={summary?.totalSkus ?? 0} tone="teal" />
        <Card label={t("reports:inv_qty_by_unit")} value={<span className="text-base"><UomList list={summary?.unitsByUom} /></span>} tone="blue" />
        <Card label={`${t("reports:stock_value")} (${currency})`} value={money(summary?.totalValue)} sub={t("reports:at_cost_price")} tone="purple" />
        <Card label={t("reports:low_out")} value={`${summary?.lowStockCount ?? 0} / ${summary?.outOfStockCount ?? 0}`} tone={(summary?.outOfStockCount || 0) > 0 ? "red" : "amber"} />
      </div>
      <div className={cardCls}>
        <div className="flex flex-wrap items-end gap-3 px-6 py-4 border-b border-slate-100 dark:border-white/10">
          <SearchInput onSearch={(v) => { setSearch(v); setPage(1); }} placeholder={t("reports:inv_search")} />
          <div className="min-w-[180px]">
            <SelectDropdown data={statusOptions} selected={status} setSelected={(v) => { setStatus(v || statusOptions[0]); setPage(1); }} hideClear classes="!h-9 !rounded-lg" />
          </div>
          <WarehouseFilter value={warehouseId} onChange={(v) => { setWarehouseId(v); setPage(1); }} />
          <div className="ltr:ml-auto rtl:mr-auto">
            <ExportButton
              filename={`stock-levels-${localTodayIso()}.xlsx`}
              columns={exportCols(columns)}
              fetchData={fetchAll(erpUrls.stock, params)}
            />
          </div>
        </div>
        <p className="px-6 pt-3 text-xs text-slate-400">{t("reports:inv_low_rule")}</p>
        {error && <p className="px-6 pt-2 text-sm text-rose-600">{error}</p>}
        <ReportTable columns={columns} rows={rows} loading={loading} onRowClick={(r) => navigate(`/inventory/stock/detail/${r.variantId}`)} />
        {total > 0 && <Pager page={page} total={total} limit={limit} onPage={setPage} onLimit={(v) => { setLimit(v); setPage(1); }} />}
      </div>
    </div>
  );
};

// ── Valuation ─────────────────────────────────────────────────────────────
const Valuation = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currency = tenantCurrency();
  const [warehouseId, setWarehouseId] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(tableRows[0]);
  const url = `${erpUrls.stock}/reports/valuation`;
  const params = { warehouseId: warehouseId || undefined, search: search || undefined };
  const { rows, total, summary, loading, error } = useReport(url, { ...params, page, limit: limit.id });
  const diff = summary?.difference;

  const columns = [
    { label: t("reports:sku"), value: (r) => r.sku || "—", className: "font-mono text-xs" },
    { label: t("reports:product"), value: (r) => r.productName || "—" },
    { label: t("reports:variant"), value: (r) => r.variantName || "—" },
    { label: t("reports:inv_unit"), value: (r) => r.unit || "—" },
    { label: t("reports:on_hand"), value: (r) => r.totalQty, render: (r) => qtyFmt(r.totalQty), num: true },
    { label: `${t("reports:inv_avg_cost")} (${currency})`, value: (r) => r.unitCost || 0, render: (r) => money(r.unitCost), num: true },
    { label: `${t("reports:inv_value")} (${currency})`, value: (r) => r.stockValue || 0, render: (r) => money(r.stockValue), num: true },
    {
      label: t("reports:warehouse"),
      value: (r) => (r.byWarehouse || []).filter((w) => w.qty > 0).map((w) => `${w.warehouseName || "—"}: ${qtyFmt(w.qty)}`).join(", "),
    },
  ];

  const GroupTable = ({ title, list, nameOf, filename }) => (
    <div className={`${cardCls} p-5`}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{title}</h4>
        <ExportButton
          data={list}
          filename={filename}
          columns={[
            { label: title, value: nameOf },
            { label: t("reports:inv_items"), value: (r) => r.itemCount },
            { label: `${t("reports:inv_value")} (${currency})`, value: (r) => r.value },
          ]}
        />
      </div>
      {!list?.length ? (
        <EmptyState />
      ) : (
        <table className="w-full">
          <tbody>
            {list.map((r, i) => (
              <tr key={i} className="border-b border-slate-50 dark:border-white/5">
                <td className={tdCls}>{nameOf(r)}</td>
                <td className={`${tdCls} text-end text-slate-400`}>{t("reports:inv_items_count", { count: r.itemCount })}</td>
                <td className={`${tdCls} text-end tabular-nums font-semibold`}>{money(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchInput onSearch={(v) => { setSearch(v); setPage(1); }} placeholder={t("reports:inv_search")} />
        <WarehouseFilter value={warehouseId} onChange={(v) => { setWarehouseId(v); setPage(1); }} />
      </div>
      {loading && !summary ? (
        <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card label={`${t("reports:inv_stock_at_cost")} (${currency})`} value={money(summary?.totalValue)} sub={t("reports:inv_items_count", { count: summary?.itemCount || 0 })} tone="purple" />
          <Card
            label={`${t("reports:inv_gl_balance")} (${currency})`}
            value={summary?.glBalance === null || summary?.glBalance === undefined ? "—" : money(summary.glBalance)}
            sub={summary?.glBalance === null || summary?.glBalance === undefined ? t("reports:inv_gl_whole_only") : t("reports:inv_gl_account")}
            tone="blue"
          />
          <Card
            label={`${t("reports:inv_difference")} (${currency})`}
            value={diff === null || diff === undefined ? "—" : money(diff)}
            sub={diff === null || diff === undefined ? "" : Math.abs(diff) < 0.01 ? t("reports:inv_reconciled") : t("reports:inv_not_reconciled")}
            tone={diff === null || diff === undefined ? "slate" : Math.abs(diff) < 0.01 ? "teal" : "red"}
          />
          <Card label={t("reports:inv_qty_by_unit")} value={<span className="text-base"><UomList list={summary?.unitsByUom} /></span>} tone="slate" />
        </div>
      )}
      <p className="text-xs text-slate-400">{t("reports:inv_valuation_basis")}</p>
      {error && <p className="text-sm text-rose-600">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GroupTable title={t("reports:inv_by_warehouse")} list={summary?.byWarehouse} nameOf={(r) => r.warehouseName || "—"} filename={`stock-value-by-warehouse-${localTodayIso()}.xlsx`} />
        <GroupTable title={t("reports:inv_by_category")} list={summary?.byCategory} nameOf={(r) => r.categoryName || t("reports:inv_no_category")} filename={`stock-value-by-category-${localTodayIso()}.xlsx`} />
      </div>

      <div className={cardCls}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{t("reports:inv_by_item")}</h4>
          <ExportButton filename={`stock-valuation-${localTodayIso()}.xlsx`} columns={exportCols(columns)} fetchData={fetchAll(url, params)} />
        </div>
        <ReportTable columns={columns} rows={rows} loading={loading} onRowClick={(r) => navigate(`/inventory/stock/detail/${r.variantId}`)} />
        {total > 0 && <Pager page={page} total={total} limit={limit} onPage={setPage} onLimit={(v) => { setLimit(v); setPage(1); }} />}
      </div>
    </div>
  );
};

// ── Movement ──────────────────────────────────────────────────────────────
const Movement = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currency = tenantCurrency();
  const [fromDate, setFromDate] = useState(firstOfMonth());
  const [toDate, setToDate] = useState(localTodayIso());
  const [warehouseId, setWarehouseId] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(tableRows[0]);
  const url = `${erpUrls.stock}/reports/movement`;
  const badRange = fromDate && toDate && fromDate > toDate;
  const params = { fromDate: fromDate || undefined, toDate: toDate || undefined, warehouseId: warehouseId || undefined, search: search || undefined };
  const { rows, total, summary, loading, error } = useReport(url, { ...params, page, limit: limit.id });

  const columns = [
    { label: t("reports:sku"), value: (r) => r.sku || "—", className: "font-mono text-xs" },
    { label: t("reports:product"), value: (r) => r.productName || "—" },
    { label: t("reports:variant"), value: (r) => r.variantName || "—" },
    { label: t("reports:inv_unit"), value: (r) => r.unit || "—" },
    { label: t("reports:inv_opening"), value: (r) => r.openingQty, render: (r) => qtyFmt(r.openingQty), num: true },
    { label: t("reports:inv_in"), value: (r) => r.qtyIn, render: (r) => <span className="text-emerald-600">{qtyFmt(r.qtyIn)}</span>, num: true },
    { label: t("reports:inv_out"), value: (r) => r.qtyOut, render: (r) => <span className="text-rose-600">{qtyFmt(r.qtyOut)}</span>, num: true },
    { label: t("reports:inv_closing"), value: (r) => r.closingQty, render: (r) => <b>{qtyFmt(r.closingQty)}</b>, num: true },
    { label: t("reports:inv_moves"), value: (r) => r.movements, num: true },
    { label: `${t("reports:inv_closing_value")} (${currency})`, value: (r) => r.closingValue, render: (r) => money(r.closingValue), num: true },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">{t("reports:from")}</label>
          <DateField value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className={inputCls} />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">{t("reports:to")}</label>
          <DateField value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className={inputCls} />
        </div>
        <WarehouseFilter value={warehouseId} onChange={(v) => { setWarehouseId(v); setPage(1); }} />
        <SearchInput onSearch={(v) => { setSearch(v); setPage(1); }} placeholder={t("reports:inv_search")} />
      </div>
      {badRange && <p className="text-sm text-rose-600">{t("reports:inv_bad_range")}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card label={t("reports:inv_period")} value={<span className="text-base">{formatDisplayDate(summary?.fromDate)} – {formatDisplayDate(summary?.toDate)}</span>} tone="slate" />
        <Card label={t("reports:inv_items_moved")} value={`${summary?.movedItems ?? 0} / ${summary?.itemCount ?? 0}`} tone="teal" />
        <Card label={t("reports:inv_moves")} value={summary?.movements ?? 0} tone="blue" />
        <Card label={`${t("reports:inv_closing_value")} (${currency})`} value={money(summary?.closingValue)} sub={t("reports:inv_at_current_cost")} tone="purple" />
      </div>
      <p className="text-xs text-slate-400">{t("reports:inv_movement_hint")}</p>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className={cardCls}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{t("reports:inv_tab_movement")}</h4>
          <ExportButton filename={`stock-movement-${fromDate}-${toDate}.xlsx`} columns={exportCols(columns)} fetchData={fetchAll(url, params)} />
        </div>
        <ReportTable columns={columns} rows={rows} loading={loading} onRowClick={(r) => navigate(`/inventory/stock/detail/${r.variantId}`)} />
        {total > 0 && <Pager page={page} total={total} limit={limit} onPage={setPage} onLimit={(v) => { setLimit(v); setPage(1); }} />}
      </div>
    </div>
  );
};

// ── Aging & slow / dead stock ─────────────────────────────────────────────
const AGE_KEYS = ["d0_30", "d31_90", "d91_180", "d181_365", "d365_plus", "unknown"];

const Aging = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currency = tenantCurrency();
  const idleOptions = [
    { id: 0, title: t("reports:inv_idle_all") },
    { id: 30, title: t("reports:inv_idle_days", { count: 30 }) },
    { id: 90, title: t("reports:inv_idle_days", { count: 90 }) },
    { id: 180, title: t("reports:inv_idle_days", { count: 180 }) },
    { id: 365, title: t("reports:inv_idle_days", { count: 365 }) },
  ];
  const [idle, setIdle] = useState(idleOptions[0]);
  const [warehouseId, setWarehouseId] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(tableRows[0]);
  const url = `${erpUrls.stock}/reports/aging`;
  const params = { idleDays: idle.id || undefined, warehouseId: warehouseId || undefined, search: search || undefined };
  const { rows, total, summary, loading, error } = useReport(url, { ...params, page, limit: limit.id });
  const ageLabel = (k) => t(`reports:inv_age_${k}`);

  const columns = [
    { label: t("reports:sku"), value: (r) => r.sku || "—", className: "font-mono text-xs" },
    { label: t("reports:product"), value: (r) => r.productName || "—" },
    { label: t("reports:variant"), value: (r) => r.variantName || "—" },
    { label: t("reports:inv_unit"), value: (r) => r.unit || "—" },
    { label: t("reports:on_hand"), value: (r) => r.qty, render: (r) => qtyFmt(r.qty), num: true },
    { label: `${t("reports:inv_value")} (${currency})`, value: (r) => r.value, render: (r) => money(r.value), num: true },
    ...AGE_KEYS.map((k) => ({
      label: ageLabel(k),
      value: (r) => r.buckets?.[k]?.qty || 0,
      render: (r) => (r.buckets?.[k]?.qty ? qtyFmt(r.buckets[k].qty) : <span className="text-slate-300">—</span>),
      num: true,
    })),
    { label: t("reports:inv_last_out"), value: (r) => r.lastOutDate || t("reports:inv_never"), render: (r) => (r.lastOutDate ? formatDisplayDate(r.lastOutDate) : <span className="text-slate-400">{t("reports:inv_never")}</span>) },
    {
      label: t("reports:inv_days_idle"),
      value: (r) => r.daysSinceLastOut ?? "",
      render: (r) => (
        <span className={(r.daysSinceLastOut ?? 0) >= 180 ? "text-rose-600 font-semibold" : (r.daysSinceLastOut ?? 0) >= 90 ? "text-amber-600 font-semibold" : ""}>
          {r.daysSinceLastOut ?? "—"}
        </span>
      ),
      num: true,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[200px]">
          <SelectDropdown data={idleOptions} selected={idle} setSelected={(v) => { setIdle(v || idleOptions[0]); setPage(1); }} hideClear classes="!h-9 !rounded-lg" />
        </div>
        <WarehouseFilter value={warehouseId} onChange={(v) => { setWarehouseId(v); setPage(1); }} />
        <SearchInput onSearch={(v) => { setSearch(v); setPage(1); }} placeholder={t("reports:inv_search")} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {AGE_KEYS.map((k) => (
          <Card
            key={k}
            label={ageLabel(k)}
            value={money(summary?.buckets?.[k]?.value)}
            sub={currency}
            tone={k === "d365_plus" ? "red" : k === "d181_365" ? "amber" : k === "unknown" ? "slate" : "teal"}
          />
        ))}
      </div>
      <p className="text-xs text-slate-400">{t("reports:inv_aging_hint", { date: formatDisplayDate(summary?.asOf) })}</p>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className={cardCls}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">
            {idle.id ? t("reports:inv_dead_stock_title", { count: idle.id }) : t("reports:inv_tab_aging")}
            {summary && <span className="ms-2 text-xs font-normal text-slate-400">{money(summary.totalValue)} {currency}</span>}
          </h4>
          <ExportButton filename={`stock-aging-${localTodayIso()}.xlsx`} columns={exportCols(columns)} fetchData={fetchAll(url, params)} />
        </div>
        <ReportTable columns={columns} rows={rows} loading={loading} onRowClick={(r) => navigate(`/inventory/stock/detail/${r.variantId}`)} />
        {total > 0 && <Pager page={page} total={total} limit={limit} onPage={setPage} onLimit={(v) => { setLimit(v); setPage(1); }} />}
      </div>
    </div>
  );
};

const VIEWS = ["levels", "valuation", "movement", "aging"];

const InventoryReport = () => {
  const { t } = useTranslation();
  const [view, setView] = useState("levels");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`h-9 px-4 rounded-xl text-sm font-medium border transition-all ${
              view === v
                ? "bg-teal-600 text-white border-teal-600"
                : "bg-white dark:bg-white/10 border-slate-200 dark:border-white/20 text-slate-600 dark:text-white/70 hover:bg-slate-50"
            }`}
          >
            {t(`reports:inv_tab_${v}`)}
          </button>
        ))}
      </div>
      {view === "levels" && <StockLevels />}
      {view === "valuation" && <Valuation />}
      {view === "movement" && <Movement />}
      {view === "aging" && <Aging />}
    </div>
  );
};

export default InventoryReport;
