import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import DateField from "components/DateField";
import ExportButton from "components/ExportButton";
import TableState from "components/TableState";
import { erpGet, buildQuery, isEmptyListResponse } from "api/erpClient";
import { erpUrls } from "global/config";
import { tableRows } from "global/constant";
import { formatAmount } from "global/helper";
import { tenantCurrency } from "global/currency";

const inputCls = "h-9 px-3 rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-white";
const qtyFmt = (v) => (parseFloat(v) || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });
const when = (v) => (v ? new Date(v).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

/**
 * Every stock change (sale, purchase, transfer, issue, production, count…)
 * for one warehouse and/or one item, newest first: date range, in/out
 * filter, server pagination and a full export. The value column is only
 * indicative — today's average cost × the change.
 */
const StockMovementHistory = ({ warehouseId, variantId, showWarehouse = !warehouseId, showItem = !variantId, onTotal }) => {
  const { t } = useTranslation("reports");
  const currency = tenantCurrency();
  const directions = [
    { id: "", title: t("mv_all") },
    { id: "in", title: t("mv_in_only") },
    { id: "out", title: t("mv_out_only") },
  ];
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [direction, setDirection] = useState(directions[0]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(tableRows[0]);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const params = {
    warehouseId: warehouseId || undefined,
    variantId: variantId || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    direction: direction.id || undefined,
  };
  const key = JSON.stringify({ ...params, page, limit: limit.id });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    erpGet(`${erpUrls.stock}/adjustment-history?${buildQuery({ ...params, page, limit: limit.id })}`).then((res) => {
      if (cancelled) return;
      if (res?.success) {
        setRows(res.result || []);
        setTotal(res.total_records || 0);
      } else {
        setRows([]);
        setTotal(0);
        if (!isEmptyListResponse(res)) setError(res?.error_message || res?.message || "");
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (onTotal) onTotal(total);
  }, [total, onTotal]);

  const columns = [
    { label: t("mv_date"), value: (a) => when(a.createdAt) },
    ...(showItem ? [{ label: t("sku"), value: (a) => a.sku || "—" }, { label: t("variant"), value: (a) => a.variantName || "—" }] : []),
    ...(showWarehouse ? [{ label: t("warehouse"), value: (a) => a.warehouseName || "—" }] : []),
    { label: t("mv_change"), value: (a) => a.change },
    { label: t("mv_before"), value: (a) => a.balanceBefore },
    { label: t("mv_after"), value: (a) => a.balanceAfter },
    { label: t("inv_unit"), value: (a) => a.unit || "" },
    { label: `${t("mv_approx_value")} (${currency})`, value: (a) => a.approxValue },
    { label: t("mv_reason"), value: (a) => a.reason || "" },
  ];
  const pages = Math.max(1, Math.ceil(total / limit.id));

  return (
    <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
      <div className="flex flex-wrap items-end gap-3 px-6 py-4 border-b border-slate-100 dark:border-white/10">
        <div>
          <label className="block text-xs text-slate-500 mb-1">{t("from")}</label>
          <DateField value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className={inputCls} />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">{t("to")}</label>
          <DateField value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className={inputCls} />
        </div>
        <div className="min-w-[160px]">
          <SelectDropdown data={directions} selected={direction} setSelected={(v) => { setDirection(v || directions[0]); setPage(1); }} hideClear classes="!h-9 !rounded-lg" />
        </div>
        <div className="ltr:ml-auto rtl:mr-auto">
          <ExportButton
            filename={`stock-movements${fromDate ? `-${fromDate}` : ""}${toDate ? `-${toDate}` : ""}.xlsx`}
            columns={columns}
            fetchData={() =>
              erpGet(`${erpUrls.stock}/adjustment-history?${buildQuery({ ...params, page: 1, limit: 0 })}`).then((res) => (res?.success ? res.result || [] : []))
            }
          />
        </div>
      </div>
      {error && <p className="px-6 pt-3 text-sm text-rose-600">{error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-start text-xs font-medium text-slate-500 dark:text-white/40 border-b border-slate-100 dark:border-white/10">
              <th className="px-6 py-3 text-start">{t("mv_date")}</th>
              {showItem && <th className="px-4 py-3 text-start">{t("product")}</th>}
              {showWarehouse && <th className="px-4 py-3 text-start">{t("warehouse")}</th>}
              <th className="px-4 py-3 text-end">{t("mv_change")}</th>
              <th className="px-4 py-3 text-end">{t("mv_before")}</th>
              <th className="px-4 py-3 text-end">{t("mv_after")}</th>
              <th className="px-4 py-3 text-end">{t("mv_approx_value")}</th>
              <th className="px-4 py-3 text-start">{t("mv_reason")}</th>
            </tr>
          </thead>
          <tbody>
            <TableState loading={loading} data={rows} colSpan={6 + (showItem ? 1 : 0) + (showWarehouse ? 1 : 0)} filtered={Boolean(fromDate || toDate || direction.id)}>
              {rows.map((a) => (
                <tr key={a.id} className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5">
                  <td className="px-6 py-3 text-slate-500 whitespace-nowrap">{when(a.createdAt)}</td>
                  {showItem && (
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">{a.variantName || "—"}</p>
                      <p className="text-xs font-mono text-slate-400">{a.sku}</p>
                    </td>
                  )}
                  {showWarehouse && <td className="px-4 py-3 text-slate-600 dark:text-white/70">{a.warehouseName || "—"}</td>}
                  <td className={`px-4 py-3 text-end font-bold tabular-nums ${a.change > 0 ? "text-emerald-600" : a.change < 0 ? "text-rose-600" : "text-slate-500"}`}>
                    {a.change > 0 ? "+" : ""}{qtyFmt(a.change)} <span className="text-xs font-normal text-slate-400">{a.unit || ""}</span>
                  </td>
                  <td className="px-4 py-3 text-end text-slate-500 tabular-nums">{qtyFmt(a.balanceBefore)}</td>
                  <td className="px-4 py-3 text-end font-semibold text-slate-900 dark:text-white tabular-nums">{qtyFmt(a.balanceAfter)}</td>
                  <td className="px-4 py-3 text-end text-slate-500 tabular-nums">{formatAmount(a.approxValue)}</td>
                  <td className="px-4 py-3 text-slate-500 max-w-[320px] truncate" title={a.reason}>{a.reason || "—"}</td>
                </tr>
              ))}
            </TableState>
          </tbody>
        </table>
      </div>
      <p className="px-6 pt-3 text-xs text-slate-400">{t("mv_value_hint")}</p>
      {total > 0 && (
        <div className="flex items-center flex-wrap gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <SelectDropdown data={tableRows} selected={limit} setSelected={(v) => { setLimit(v); setPage(1); }} hideClear classes="!h-9 !rounded-lg !min-w-[80px]" />
            <span className="text-xs text-slate-500 dark:text-white/50 whitespace-nowrap">{t("per_page")}</span>
            <span className="text-xs text-slate-400">{t("inv_rows_total", { count: total })}</span>
          </div>
          <div className="pagination ltr:ml-auto rtl:mr-auto">
            <Pagination
              breakLabel="..."
              nextLabel={<FaAngleRight />}
              previousLabel={<FaAngleLeft />}
              onPageChange={(e) => setPage(e.selected + 1)}
              pageRangeDisplayed={3}
              marginPagesDisplayed={1}
              pageCount={pages}
              forcePage={Math.min(page, pages) - 1}
              renderOnZeroPageCount={null}
              containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default StockMovementHistory;
