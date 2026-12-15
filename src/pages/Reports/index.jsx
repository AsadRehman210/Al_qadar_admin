import { formatDisplayDate } from "global/helper";
import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router";
import { TabGroup, TabList, Tab, TabPanels, TabPanel } from "@headlessui/react";
import Pagination from "components/Pagination";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import {
  FiUsers, FiPackage, FiTrendingUp, FiDollarSign,
  FiBarChart2, FiClock, FiShoppingCart, FiCreditCard,
} from "react-icons/fi";
import PayrollReport from "./PayrollReport";
import {
  fetchHrOverview, showHrOverview, showHrOverviewLoading,
  fetchInventoryOverview, showInventoryOverview, showInventoryOverviewLoading,
  fetchExpiryBuckets, showExpiryBuckets, showExpiryBucketsLoading,
  fetchSalesOverview, showSalesOverview, showSalesOverviewLoading,
  fetchProfitTrend, showProfitTrend, showProfitTrendLoading,
  fetchTopProducts, showTopProducts, showTopProductsLoading,
} from "store/slices/analyticsSlice";
import { fetchStock, showStock, showStockLoading } from "store/slices/stockSlice";
import { fetchReceivables, showReceivables, showReceivablesLoading } from "store/slices/saleInvoiceSlice";
import { fetchPayables, showPayables, showPayablesLoading } from "store/slices/purchaseInvoiceSlice";
import { fetchExpiryBucketDetail } from "global/drilldownFetchers";
import { tableRows, agingBucketLabels, expiryBucketOrder, agingReportTypeOptions } from "global/constant";
import { agingBucketOf, formatMoneyWithCurrency, formatReportDate } from "global/helper";
import { SkeletonCards, SkeletonChart, SkeletonList, SkeletonTable } from "components/Skeleton";
import EmptyState from "components/EmptyState";
import TableState from "components/TableState";
import SelectDropdown from "components/SelectDropdown";
import DateField from "components/DateField";
import { useListFilters } from "hooks/useListFilters";
import { tenantCurrency } from "global/currency";
import { localTodayIso } from "global/today";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine } from "recharts";

const compactNum = (n) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(parseFloat(n) || 0);

// Every amount here is in the signed-in tenant's own currency (Account.currency),
// never a hard-coded SAR.
const money = (v) => formatMoneyWithCurrency(v, tenantCurrency());

// -- Shared helpers ------------------------------------------------------------
const inputCls = "h-9 px-3 rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-white";
const sectionTitle = "font-semibold text-slate-900 dark:text-white text-base mb-4";
const TH = ({ children }) => <th className="px-4 py-3 text-start text-xs font-medium text-slate-500 dark:text-white/40">{children}</th>;
const TD = ({ children, className = "" }) => <td className={`px-4 py-3 text-sm text-slate-700 dark:text-white/80 ${className}`}>{children}</td>;

const SummaryCard = ({ label, value, sub, color = "teal" }) => {
  const clr = {
    teal: "bg-teal-50 border-teal-200 text-teal-700 dark:bg-teal-500/10 dark:border-teal-500/20 dark:text-teal-300",
    blue: "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/10 dark:border-blue-500/20 dark:text-blue-300",
    amber:"bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-300",
    red:  "bg-red-50 border-red-200 text-red-700 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-300",
    purple:"bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-500/10 dark:border-purple-500/20 dark:text-purple-300",
    emerald:"bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-300",
  };
  return (
    <div className={`rounded-2xl border p-4 ${clr[color]}`}>
      <p className="text-xs mb-1 opacity-70">{label}</p>
      <p className="text-xl font-bold">{value}</p>
      {sub && <p className="text-xs mt-1 opacity-60">{sub}</p>}
    </div>
  );
};

// Aging bucket labels double as identifiers (agingBucketOf returns them), so
// they are only translated at display time.
const AGING_KEYS = { "0–30 days": "bucket_0_30", "31–60 days": "bucket_31_60", "61–90 days": "bucket_61_90", "90+ days": "bucket_90_plus" };
const agingLabel = (t, b) => t(`reports:${AGING_KEYS[b] || b}`, { defaultValue: b });
const expiryLabel = (t, b) => (b ? t(`reports:expiry_${b.key}`, { defaultValue: b.label }) : "");
const enumLabel = (t, prefix, v) => t(`reports:${prefix}_${String(v || "").toLowerCase().replace(/[\s-]+/g, "_")}`, { defaultValue: v });

// -- HR Reports Tab ------------------------------------------------------------
const HRReport = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const hr = useSelector(showHrOverview);
  const loading = useSelector(showHrOverviewLoading);

  useEffect(() => {
    dispatch(fetchHrOverview());
  }, [dispatch]);

  if (loading && !hr) {
    return (
      <div className="space-y-6">
        <SkeletonCards count={5} columns="grid-cols-2 md:grid-cols-5" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SkeletonChart height={180} />
          <SkeletonChart height={180} />
        </div>
      </div>
    );
  }
  if (!hr) return null;

  const maxDept = Math.max(1, ...hr.byDepartment.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <SummaryCard label={t("reports:total_employees")} value={hr.totalEmployees} color="teal" />
        <SummaryCard label={t("reports:active")} value={hr.activeEmployees} color="blue" />
        <SummaryCard label={t("reports:on_probation")} value={hr.onProbation} color="amber" />
        <SummaryCard label={t("reports:present_today")} value={hr.presentToday} color="emerald" />
        <SummaryCard label={t("reports:absent_today")} value={hr.absentToday} color="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
          <h4 className={sectionTitle}>{t("reports:headcount_by_department")}</h4>
          <div className="space-y-3">
            {hr.byDepartment.map((d) => (
              <div key={d.departmentId} className="flex items-center gap-3">
                <span className="text-sm text-slate-600 dark:text-white/70 w-36 shrink-0">{d.departmentName}</span>
                <div className="flex-1 h-2 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-teal-400 rounded-full" style={{ width: `${Math.round((d.count / maxDept) * 100)}%` }} />
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white w-8 text-end">{d.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
          <h4 className={sectionTitle}>{t("reports:employment_status")}</h4>
          <div className="space-y-3">
            {hr.byStatus.map((s) => (
              <div key={s.status} className="flex items-center gap-3">
                <span className="text-sm text-slate-600 dark:text-white/70 w-36 shrink-0 capitalize">{enumLabel(t, "emp_status", s.status)}</span>
                <div className="flex-1 h-2 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-400 rounded-full" style={{ width: `${Math.round((s.count / hr.totalEmployees) * 100)}%` }} />
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white w-8 text-end">{s.count}</span>
              </div>
            ))}
          </div>
          <h4 className={`${sectionTitle} mt-6`}>{t("reports:employment_type")}</h4>
          <div className="space-y-3">
            {hr.byEmploymentType.map((s) => (
              <div key={s.type} className="flex items-center gap-3">
                <span className="text-sm text-slate-600 dark:text-white/70 w-36 shrink-0 capitalize">{enumLabel(t, "emp_type", s.type)}</span>
                <div className="flex-1 h-2 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-purple-400 rounded-full" style={{ width: `${Math.round((s.count / hr.totalEmployees) * 100)}%` }} />
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white w-8 text-end">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// -- Inventory Reports Tab -----------------------------------------------------
const InventoryReport = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const overview = useSelector(showInventoryOverview);
  const overviewLoading = useSelector(showInventoryOverviewLoading);
  const stockRows = useSelector(showStock);
  const stockLoading = useSelector(showStockLoading);

  useEffect(() => {
    dispatch(fetchInventoryOverview());
    dispatch(fetchStock({ limit: 1000 }));
  }, [dispatch]);

  const lowStock = useMemo(() => stockRows.filter((r) => r.status === "low_stock"), [stockRows]);
  const outStock = useMemo(() => stockRows.filter((r) => r.status === "out_of_stock"), [stockRows]);

  return (
    <div className="space-y-6">
      {overviewLoading && !overview ? (
        <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <SummaryCard label={t("reports:total_skus")} value={overview?.totalSkus ?? 0} color="teal" />
          <SummaryCard label={t("reports:total_units")} value={(overview?.totalUnits ?? 0).toLocaleString()} color="blue" />
          <SummaryCard label={t("reports:stock_value")} value={money(overview?.totalStockValue)} color="purple" sub={t("reports:at_cost_price")} />
          <SummaryCard label={t("reports:low_out")} value={`${overview?.lowStockCount ?? 0} / ${overview?.outOfStockCount ?? 0}`} color={(overview?.outOfStockCount || 0) > 0 ? "red" : "amber"} />
        </div>
      )}

      {lowStock.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-2xl p-5">
          <h4 className="font-semibold text-amber-800 dark:text-amber-300 mb-3">⚠ {t("reports:low_stock_items", { count: lowStock.length })}</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-amber-200"><TH>{t("reports:sku")}</TH><TH>{t("reports:product")}</TH><TH>{t("reports:qty")}</TH><TH>{t("reports:min_qty")}</TH></tr></thead>
              <tbody>
                {lowStock.map((r) => (
                  <tr key={r.variantId} className="border-b border-amber-100 cursor-pointer hover:bg-amber-100/50" onClick={() => navigate(`/inventory/stock/detail/${r.variantId}`)}>
                    <td className="px-4 py-2 font-mono text-xs text-amber-600">{r.sku}</td>
                    <TD>{r.productName}</TD>
                    <td className="px-4 py-2 font-bold text-amber-700">{r.totalQty}</td>
                    <TD>{r.minQty}</TD>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10"><h4 className="font-semibold text-slate-900 dark:text-white text-sm">{t("reports:stock_levels")}</h4></div>
        <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white dark:bg-slate-800">
              <tr className="border-b border-slate-100 dark:border-white/10 text-xs font-medium text-slate-500 dark:text-white/40">
                <TH>{t("reports:sku")}</TH><TH>{t("reports:product")}</TH><TH>{t("reports:variant")}</TH><TH>{t("reports:on_hand")}</TH><TH>{t("reports:reserved")}</TH><TH>{t("reports:available")}</TH><TH>{t("reports:status")}</TH>
              </tr>
            </thead>
            <tbody>
              <TableState loading={stockLoading} data={stockRows} colSpan={7}>
                {stockRows.map((r) => (
                  <tr key={r.variantId} className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer" onClick={() => navigate(`/inventory/stock/detail/${r.variantId}`)}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{r.sku}</td>
                    <TD className="font-medium">{r.productName}</TD>
                    <TD className="text-slate-400">{r.variantName || "—"}</TD>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{r.totalQty}</td>
                    <td className="px-4 py-3 text-slate-500">{r.reservedQty || 0}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{r.availableQty ?? r.totalQty}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${r.status === "out_of_stock" ? "bg-red-100 text-red-700" : r.status === "low_stock" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                        {r.status === "out_of_stock" ? t("reports:status_out") : r.status === "low_stock" ? t("reports:status_low") : t("reports:status_ok")}
                      </span>
                    </td>
                  </tr>
                ))}
              </TableState>
            </tbody>
          </table>
        </div>
      </div>
      {outStock.length > 0 && <p className="text-xs text-slate-400">{t("reports:out_of_stock_note", { count: outStock.length })}</p>}
    </div>
  );
};

// -- Profit & Loss Report Tab --------------------------------------------------
// Revenue and gross profit come off the ledger (Operating Revenue less Cost
// of Goods Sold, credit notes included — analytics/sales/overview), so they
// match Finance's own P&L for the same range. Top products are net of
// returns in the range.
const ProfitLossReport = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const sales = useSelector(showSalesOverview);
  const salesLoading = useSelector(showSalesOverviewLoading);
  const trend = useSelector(showProfitTrend);
  const trendLoading = useSelector(showProfitTrendLoading);
  const topProducts = useSelector(showTopProducts);
  const topProductsLoading = useSelector(showTopProductsLoading);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  useEffect(() => {
    const range = { fromDate: fromDate || undefined, toDate: toDate || undefined };
    dispatch(fetchSalesOverview(range));
    // Top products follow the same From/To range as the summary cards.
    dispatch(fetchTopProducts({ limit: 10, ...range }));
  }, [dispatch, fromDate, toDate]);

  useEffect(() => {
    dispatch(fetchProfitTrend({ months: 12 }));
  }, [dispatch]);

  const grossMargin = sales?.totalRevenue > 0 ? (sales.totalProfit / sales.totalRevenue) * 100 : 0;
  const maxQty = Math.max(1, ...topProducts.map((p) => p.qtySold));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-xs font-medium text-slate-500 dark:text-white/50 block mb-1">{t("reports:from")}</label>
          <DateField value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500 dark:text-white/50 block mb-1">{t("reports:to")}</label>
          <DateField value={toDate} onChange={(e) => setToDate(e.target.value)} className={inputCls} />
        </div>
        {(fromDate || toDate) && (
          <button onClick={() => { setFromDate(""); setToDate(""); }} className="h-9 px-4 rounded-xl bg-slate-100 dark:bg-white/10 text-sm font-medium text-slate-600 dark:text-white/70 hover:bg-slate-200">
            {t("reports:clear")}
          </button>
        )}
      </div>

      {salesLoading && !sales ? (
        <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <SummaryCard label={t("reports:sales_revenue")} value={money(sales?.totalRevenue)} sub={t("reports:net_of_returns")} color="teal" />
          <SummaryCard label={t("reports:invoices")} value={sales?.totalInvoices ?? 0} color="blue" />
          <SummaryCard label={t("reports:gross_profit")} value={money(sales?.totalProfit)} color={(sales?.totalProfit || 0) >= 0 ? "teal" : "red"} />
          <SummaryCard label={t("reports:gross_margin")} value={`${grossMargin.toFixed(1)}%`} color={grossMargin >= 0 ? "blue" : "red"} />
        </div>
      )}

      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
        <h4 className={sectionTitle}>{t("reports:monthly_pnl")}</h4>
        {trend.some((m) => m.revenue || m.expenses || m.profit) && (
          <div className="mb-6">
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.25)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} tickFormatter={compactNum} width={56} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => money(v)} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine y={0} stroke="#94a3b8" />
                <Bar dataKey="revenue" name={t("reports:revenue")} fill="#14b8a6" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenses" name={t("reports:expenses")} fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Line type="monotone" dataKey="profit" name={t("reports:net_profit")} stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[600px]">
            <thead><tr className="border-b border-slate-100 dark:border-white/10"><TH>{t("reports:month")}</TH><TH>{t("reports:revenue")}</TH><TH>{t("reports:expenses")}</TH><TH>{t("reports:profit")}</TH></tr></thead>
            <tbody>
              <TableState loading={trendLoading} data={trend} colSpan={4}>
                {trend.map((m) => (
                  <tr key={m.month} className="border-b border-slate-50 dark:border-white/5">
                    <TD className="font-medium">{m.month}</TD>
                    <td className="px-4 py-3 tabular-nums">{money(m.revenue)}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-500">{money(m.expenses)}</td>
                    <td className={`px-4 py-3 tabular-nums font-semibold ${m.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{money(m.profit)}</td>
                  </tr>
                ))}
              </TableState>
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
        <h4 className={sectionTitle}>{t("reports:top_products_by_qty")}</h4>
        {topProductsLoading && !topProducts.length ? (
          <SkeletonList rows={5} />
        ) : !topProducts.length ? (
          <p className="text-slate-400 text-sm py-6 text-center">{t("reports:no_sales_in_range")}</p>
        ) : (
          <div className="space-y-3">
            {topProducts.map((p) => (
              <button key={p.variantId} type="button" onClick={() => navigate(`/inventory/stock/detail/${p.variantId}`)}
                className="w-full flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl p-2 -m-2 text-start">
                <span className="text-sm text-slate-600 dark:text-white/70 w-40 shrink-0">{p.productName}</span>
                <div className="flex-1 h-2 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-teal-400 rounded-full" style={{ width: `${Math.round((p.qtySold / maxQty) * 100)}%` }} />
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white w-16 text-end shrink-0">{p.qtySold}</span>
                <span className="text-sm text-emerald-600 w-24 text-end shrink-0">{money(p.profit)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// -- AR/AP Aging Report Tab ----------------------------------------------------
// Aged from each invoice's own date — this app has no separate payment-terms
// due-date field yet, so "days outstanding since invoice date" is the real
// number available, rather than fabricating a due date that doesn't exist.
const AgingReport = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const receivables = useSelector(showReceivables);
  const receivablesLoading = useSelector(showReceivablesLoading);
  const payables = useSelector(showPayables);
  const payablesLoading = useSelector(showPayablesLoading);
  const [typeFilter, setTypeFilter] = useState(agingReportTypeOptions[0].id);

  useEffect(() => {
    // Every open row — a fixed page size silently left the rest out.
    dispatch(fetchReceivables({ limit: "all" }));
    dispatch(fetchPayables({ limit: "all" }));
  }, [dispatch]);

  const rows = typeFilter === "AR" ? receivables : payables;
  const loading = typeFilter === "AR" ? receivablesLoading : payablesLoading;

  const ageRows = useMemo(() => {
    const now = new Date();
    return rows
      .filter((r) => (r.balanceDue || 0) > 0)
      .map((r) => {
        // Payables age from the day the goods were received (agingDate).
        const since = r.agingDate || r.date;
        const days = Math.max(0, Math.floor((now - new Date(since)) / 86400000));
        return { ...r, since, days, bucket: agingBucketOf(days) };
      });
  }, [rows]);

  const bucketTotals = agingBucketLabels.map((b) => ({
    label: b,
    total: ageRows.filter((r) => r.bucket === b).reduce((s, r) => s + (r.balanceDue || 0), 0),
    count: ageRows.filter((r) => r.bucket === b).length,
  }));
  const grandTotal = ageRows.reduce((s, r) => s + (r.balanceDue || 0), 0);
  // Money owed the other way (overpaid / returned after payment) — not aged,
  // but shown so the net position is visible.
  const refundRows = rows.filter((r) => (r.refundDue || 0) > 0);
  const refundTotal = refundRows.reduce((s, r) => s + (r.refundDue || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 mb-2">
        <h4 className="font-semibold text-slate-900 dark:text-white">{t("reports:aging_report")}</h4>
        <div className="flex rounded-xl border border-slate-200 dark:border-white/20 overflow-hidden">
          {agingReportTypeOptions.map((opt) => (
            <button key={opt.id} onClick={() => setTypeFilter(opt.id)} className={`px-4 py-1.5 text-sm font-medium transition-colors ${typeFilter === opt.id ? "bg-[var(--color-teal-500)] text-white" : "bg-white dark:bg-white/10 text-slate-600 dark:text-white/60 hover:bg-slate-50"}`}>
              {opt.id === "AR" ? t("reports:accounts_receivable") : t("reports:accounts_payable")}
            </button>
          ))}
        </div>
      </div>

      {loading && !rows.length ? (
        <SkeletonCards count={agingBucketLabels.length} columns="grid-cols-2 md:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {bucketTotals.map(({ label, total, count }) => (
            <SummaryCard key={label} label={agingLabel(t, label)} value={money(total)} sub={t("reports:invoices_count", { count })} color={label === "90+ days" ? "red" : label === "0–30 days" ? "teal" : "amber"} />
          ))}
        </div>
      )}

      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{typeFilter === "AR" ? t("reports:outstanding_receivables") : t("reports:outstanding_payables")}</h4>
          <span className="text-sm font-bold text-teal-600">{t("reports:total_amount", { amount: money(grandTotal) })}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-white/10 text-xs font-medium text-slate-500 dark:text-white/40">
                <TH>{t("reports:invoice")}</TH><TH>{typeFilter === "AR" ? t("reports:customer") : t("reports:supplier")}</TH><TH>{t("reports:amount_due")}</TH><TH>{t("reports:invoice_date")}</TH><TH>{t("reports:days_outstanding")}</TH><TH>{t("reports:aging_bucket")}</TH>
              </tr>
            </thead>
            <tbody>
              <TableState loading={loading} data={ageRows} colSpan={6}>
              {ageRows.map((r) => (
                <tr key={r.id} className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5">
                  <TD className="font-mono text-xs text-blue-600">{r.invoiceNumber}</TD>
                  <TD className="font-medium">{typeFilter === "AR" ? r.customerName : r.supplierName}</TD>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{money(r.balanceDue)}</td>
                  <TD className="text-slate-400">{formatReportDate(r.since)}</TD>
                  <TD className={r.days > 60 ? "text-red-600 font-semibold" : "text-slate-500"}>{t("reports:days_count", { count: r.days })}</TD>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${r.bucket === "0–30 days" ? "bg-emerald-100 text-emerald-700" : r.bucket === "90+ days" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>{agingLabel(t, r.bucket)}</span>
                  </td>
                </tr>
              ))}
              </TableState>
            </tbody>
          </table>
        </div>
        {refundTotal > 0 && (
          <div className="px-6 py-3 border-t border-slate-100 dark:border-white/10 text-sm text-amber-700 dark:text-amber-300">
            {typeFilter === "AR"
              ? t("reports:refund_due_to_customers", { amount: money(refundTotal), count: refundRows.length })
              : t("reports:refund_due_from_suppliers", { amount: money(refundTotal), count: refundRows.length })}
          </div>
        )}
      </div>
    </div>
  );
};

// -- Purchases Report Tab -------------------------------------------------------
// Goods received in the range (by received date, opening stock left out),
// less debit notes in the range — ex-VAT, by supplier or by product.
const PurchaseReport = () => {
  const { t } = useTranslation();
  const [fromDate, setFromDate] = useState(localTodayIso().slice(0, 7) + "-01");
  const [toDate, setToDate] = useState(localTodayIso());
  const [groupBy, setGroupBy] = useState("supplier");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ result: [], totals: null, total_records: 0 });
  const [loading, setLoading] = useState(false);
  const limit = 20;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    erpGet(`${erpUrls.salesAnalytics}/purchase-report?${buildQuery({ fromDate: fromDate || undefined, toDate: toDate || undefined, groupBy, page, limit })}`)
      .then((res) => {
        if (alive) setData(res?.success ? res.result : { result: [], totals: null, total_records: 0 });
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [fromDate, toDate, groupBy, page]);

  const rows = data?.result || [];
  const totals = data?.totals || { purchased: 0, returned: 0, net: 0 };
  const totalPages = Math.max(1, Math.ceil((data?.total_records || 0) / limit));
  const byProduct = groupBy === "product";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-xs font-medium text-slate-500 dark:text-white/50 block mb-1">{t("reports:from")}</label>
          <DateField value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className={inputCls} />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500 dark:text-white/50 block mb-1">{t("reports:to")}</label>
          <DateField value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className={inputCls} />
        </div>
        <div className="flex rounded-xl border border-slate-200 dark:border-white/20 overflow-hidden">
          {["supplier", "product"].map((g) => (
            <button key={g} onClick={() => { setGroupBy(g); setPage(1); }} className={`px-4 py-1.5 text-sm font-medium transition-colors ${groupBy === g ? "bg-[var(--color-teal-500)] text-white" : "bg-white dark:bg-white/10 text-slate-600 dark:text-white/60 hover:bg-slate-50"}`}>
              {g === "supplier" ? t("reports:by_supplier") : t("reports:by_product")}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SummaryCard label={t("reports:purchases_received")} value={money(totals.purchased)} color="blue" />
        <SummaryCard label={t("reports:purchase_returns")} value={money(totals.returned)} color="amber" />
        <SummaryCard label={t("reports:net_purchases")} value={money(totals.net)} color="teal" />
      </div>

      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-white/10">
                <TH>{byProduct ? t("reports:product") : t("reports:supplier")}</TH>
                <TH>{byProduct ? t("reports:qty_received") : t("reports:invoices")}</TH>
                <TH>{t("reports:purchases_received")}</TH>
                <TH>{t("reports:purchase_returns")}</TH>
                <TH>{t("reports:net_purchases")}</TH>
              </tr>
            </thead>
            <tbody>
              <TableState loading={loading} data={rows} colSpan={5}>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-slate-50 dark:border-white/5">
                    <TD className="font-medium">
                      {r.name}
                      {r.sku && <span className="block text-xs text-slate-400">{r.sku}</span>}
                    </TD>
                    <TD>{byProduct ? `${r.qty || 0}${r.returnedQty ? ` (−${r.returnedQty})` : ""}` : r.invoices || 0}</TD>
                    <td className="px-4 py-3 tabular-nums">{money(r.purchased)}</td>
                    <td className="px-4 py-3 tabular-nums text-amber-700 dark:text-amber-300">{r.returned ? money(r.returned) : "—"}</td>
                    <td className="px-4 py-3 tabular-nums font-semibold">{money(r.net)}</td>
                  </tr>
                ))}
              </TableState>
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="px-6 py-4 flex justify-end">
            <Pagination
              breakLabel="..."
              nextLabel={<FaAngleRight />}
              previousLabel={<FaAngleLeft />}
              onPageChange={(e) => setPage(e.selected + 1)}
              pageRangeDisplayed={3}
              marginPagesDisplayed={1}
              pageCount={totalPages}
              forcePage={page - 1}
              renderOnZeroPageCount={null}
              containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
            />
          </div>
        )}
      </div>
    </div>
  );
};

// -- Stock Expiry Report Tab ----------------------------------------------------
const ExpiryReport = ({ initialBucket }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const summaryLoading = useSelector(showExpiryBucketsLoading);
  const summary = useSelector(showExpiryBuckets);

  const [filters, setFilters] = useListFilters("reports-expiry", {
    bucket: initialBucket && expiryBucketOrder.includes(initialBucket) ? initialBucket : "expired",
    page: 1,
    limitId: tableRows[0].id,
  });
  const limit = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("idle"); // idle | pending | success | error

  useEffect(() => {
    dispatch(fetchExpiryBuckets());
  }, [dispatch]);

  useEffect(() => {
    let cancelled = false;
    setStatus("pending");
    fetchExpiryBucketDetail(filters.bucket)({ page: filters.page, limit: limit.id })
      .then((res) => {
        if (cancelled) return;
        setRows(res.result || []);
        setTotal(res.total_records || 0);
        setStatus("success");
      })
      .catch(() => {
        if (!cancelled) {
          setRows([]);
          setTotal(0);
          setStatus("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [filters.bucket, filters.page, limit.id]);

  const totalPages = Math.max(1, Math.ceil(total / limit.id));
  const bucketSummaryByKey = new Map((summary?.buckets || []).map((b) => [b.key, b]));
  const currentSummary = bucketSummaryByKey.get(filters.bucket);

  return (
    <div className="space-y-6">
      {summary?.asOf && <p className="text-xs text-slate-400">{t("reports:as_of", { date: summary.asOf })}</p>}
      {summaryLoading && !summary ? (
        <SkeletonCards count={expiryBucketOrder.length} columns="grid-cols-2 md:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {(summary?.buckets || []).map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => setFilters({ bucket: b.key, page: 1 })}
              className={`text-start rounded-2xl border p-4 transition-all ${filters.bucket === b.key ? "ring-2 ring-teal-500" : ""} ${
                b.key === "expired" ? "bg-red-50 border-red-200 dark:bg-red-500/10 dark:border-red-500/20" :
                b.key === "within_1_month" ? "bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20" :
                "bg-slate-50 border-slate-200 dark:bg-white/5 dark:border-white/10"
              }`}
            >
              <p className="text-xs text-slate-500 dark:text-white/60 mb-1">{expiryLabel(t, b)}</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{b.count}</p>
              <p className="text-xs text-slate-400 dark:text-white/40">{b.totalQty} {t("reports:units")}</p>
            </button>
          ))}
        </div>
      )}

      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{expiryLabel(t, currentSummary)}</h4>
        </div>

        {status === "pending" ? (
          <div className="p-6">
            <SkeletonTable rows={limit.id > 10 ? 8 : limit.id} columns={7} />
          </div>
        ) : status === "error" || !rows.length ? (
          <EmptyState />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-white/10 text-xs font-medium text-slate-500 dark:text-white/40">
                    <TH>{t("reports:sku")}</TH><TH>{t("reports:product")}</TH><TH>{t("reports:variant")}</TH><TH>{t("reports:warehouse")}</TH><TH>{t("reports:expiry_date")}</TH><TH>{t("reports:days_left")}</TH><TH>{t("reports:qty_remaining")}</TH>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.batchId} className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer" onClick={() => navigate(`/inventory/stock/detail/${r.variantId}`)}>
                      <td className="px-4 py-3 font-mono text-xs text-blue-600">{r.sku}</td>
                      <TD className="font-medium">{r.productName}</TD>
                      <TD className="text-slate-400">{r.variantName || "—"}</TD>
                      <TD className="text-slate-500">{r.warehouseName || "—"}</TD>
                      <TD>{formatDisplayDate(r.expiryDate)}</TD>
                      <td className={`px-4 py-3 font-semibold ${r.daysLeft < 0 ? "text-red-600" : r.daysLeft <= 30 ? "text-amber-600" : "text-slate-600"}`}>
                        {r.daysLeft < 0 ? t("reports:days_overdue", { count: Math.abs(r.daysLeft) }) : t("reports:days_short", { count: r.daysLeft })}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{r.remainingQty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center flex-wrap gap-4 px-6 py-4 border-t border-slate-100 dark:border-white/10">
              <div className="flex items-center gap-3">
                <SelectDropdown
                  data={tableRows}
                  selected={limit}
                  setSelected={(v) => setFilters({ limitId: v.id, page: 1 })}
                  hideClear
                  classes="!h-9 !rounded-lg !min-w-[80px]"
                />
                <span className="text-xs text-slate-500 dark:text-white/50 whitespace-nowrap">{t("reports:per_page")}</span>
              </div>
              <div className="pagination ltr:ml-auto rtl:mr-auto">
                <Pagination
                  breakLabel="..."
                  nextLabel={<FaAngleRight />}
                  previousLabel={<FaAngleLeft />}
                  onPageChange={(e) => setFilters({ page: e.selected + 1 })}
                  pageRangeDisplayed={3}
                  marginPagesDisplayed={1}
                  pageCount={totalPages}
                  forcePage={filters.page - 1}
                  renderOnZeroPageCount={null}
                  containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// -- Main Reports Hub ----------------------------------------------------------
const TAB_KEYS = ["hr", "inventory", "pnl", "purchases", "aging", "expiry", "payroll"];

const Reports = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTabKey = searchParams.get("tab");
  const initialBucket = searchParams.get("bucket");
  const initialIndex = Math.max(0, TAB_KEYS.indexOf(initialTabKey));
  const [tabIndex, setTabIndex] = useState(initialIndex);

  const tabCls = ({ selected }) =>
    `flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all outline-none ${selected ? "bg-[var(--color-teal-500)] text-white shadow-sm" : "text-slate-600 dark:text-white/60 hover:bg-slate-100 dark:hover:bg-white/10"}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{t("reports:title")}</h1>
          <p className="text-slate-500 dark:text-white/50 text-sm mt-1">{t("reports:subtitle")}</p>
        </div>
        <button onClick={() => navigate("/finance/reports")} className="flex items-center gap-2 h-9 px-4 rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-slate-700 dark:text-white text-sm font-medium hover:bg-slate-50">
          <FiDollarSign size={14} />{t("reports:finance_reports")}
        </button>
      </div>

      <TabGroup selectedIndex={tabIndex} onChange={setTabIndex}>
        <TabList className="flex flex-wrap gap-1 p-1.5 bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
          <Tab className={tabCls}><FiUsers size={14} />{t("reports:tab_hr")}</Tab>
          <Tab className={tabCls}><FiPackage size={14} />{t("reports:tab_inventory")}</Tab>
          <Tab className={tabCls}><FiTrendingUp size={14} />{t("reports:tab_pnl")}</Tab>
          <Tab className={tabCls}><FiShoppingCart size={14} />{t("reports:tab_purchases")}</Tab>
          <Tab className={tabCls}><FiBarChart2 size={14} />{t("reports:tab_aging")}</Tab>
          <Tab className={tabCls}><FiClock size={14} />{t("reports:tab_expiry")}</Tab>
          <Tab className={tabCls}><FiCreditCard size={14} />{t("reports:tab_payroll")}</Tab>
        </TabList>
        <TabPanels className="mt-6">
          <TabPanel><HRReport /></TabPanel>
          <TabPanel><InventoryReport /></TabPanel>
          <TabPanel><ProfitLossReport /></TabPanel>
          <TabPanel><PurchaseReport /></TabPanel>
          <TabPanel><AgingReport /></TabPanel>
          <TabPanel><ExpiryReport initialBucket={initialBucket} /></TabPanel>
          <TabPanel><PayrollReport /></TabPanel>
        </TabPanels>
      </TabGroup>
    </div>
  );
};

export default Reports;
