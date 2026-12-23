import { useEffect, useState } from "react";
import i18nLng from "i18next";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Helmet } from "react-helmet";
import { checkRoleAuth, canOpen } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tenantCurrency } from "global/currency";
import { useSelector, useDispatch } from "react-redux";
import { showUserStatus } from "store/slices/authSlice";
import { showUserData } from "store/slices/uniqueSlice";
import { usePageReset } from "hooks/usePageReset";
import AnalyticsDrilldownModal from "components/AnalyticsDrilldownModal";
import {
  employeeColumns,
  fetchProductsByCategory,
  productColumns,
  productRowLink,
  expiryColumns,
  fetchExpiryBucketDetail,
  expiryRowLink,
  topProductColumns,
  fetchTopProductsPaginated,
  fetchEmployeesByDepartment,
  employeeRowLink,
} from "global/drilldownFetchers";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
} from "recharts";
import {
  FiUsers, FiUserCheck, FiUserX, FiPackage, FiLayers, FiAlertTriangle,
  FiTrendingUp, FiDollarSign, FiCreditCard, FiArrowDownLeft, FiArrowUpRight,
  FiShoppingCart, FiTrendingDown,
} from "react-icons/fi";
import {
  fetchHrOverview,
  fetchAttendanceTrend,
  fetchInventoryOverview,
  fetchExpiryBuckets,
  fetchSalesOverview,
  fetchProfitTrend,
  fetchTopProducts,
  fetchBusinessSummary,
  showHrOverview,
  showHrOverviewLoading,
  showAttendanceTrend,
  showAttendanceTrendLoading,
  showInventoryOverview,
  showInventoryOverviewLoading,
  showExpiryBuckets,
  showExpiryBucketsLoading,
  showSalesOverview,
  showSalesOverviewLoading,
  showProfitTrend,
  showProfitTrendLoading,
  showTopProducts,
  showTopProductsLoading,
  showBusinessSummary,
  showBusinessSummaryLoading,
} from "store/slices/analyticsSlice";
import { SkeletonCards, SkeletonChart, SkeletonList } from "components/Skeleton";

const { view_dashboard, view_analytics_hr, view_analytics_inventory, view_analytics_sales } = alqadar_role_ids;

const COLORS = ["#14b8a6", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899", "#22c55e", "#06b6d4", "#ef4444"];
const GRID = "rgba(148, 163, 184, 0.25)";
const AXIS_TICK = { fontSize: 11, fill: "#94a3b8" };

// A missing figure (the request failed) shows "—", never a made-up 0.
const fmtNum = (n) => (n === undefined || n === null ? "—" : (parseFloat(n) || 0).toLocaleString());
// Axis ticks stay short ("1.2M", "-1.4B") so big ledger totals never get
// clipped at the chart's left edge.
const compact = (n) =>
  new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(parseFloat(n) || 0);
const monthLabel = (ym) => {
  if (!ym) return "";
  const [y, m] = String(ym).split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, 1)).toLocaleDateString((["ar", "ur"].includes(i18nLng.language) ? `${i18nLng.language}-u-nu-latn` : undefined), { month: "short", year: "2-digit", timeZone: "UTC" });
};
const pctChange = (now, before) => {
  const a = parseFloat(now) || 0;
  const b = parseFloat(before) || 0;
  if (!b) return null;
  return ((a - b) / Math.abs(b)) * 100;
};

const CARD_COLORS = {
  teal: "bg-teal-50 border-teal-200 text-teal-700 dark:bg-teal-500/10 dark:border-teal-500/20 dark:text-teal-300",
  blue: "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/10 dark:border-blue-500/20 dark:text-blue-300",
  amber: "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-300",
  red: "bg-red-50 border-red-200 text-red-700 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-300",
  emerald: "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-300",
  purple: "bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-500/10 dark:border-purple-500/20 dark:text-purple-300",
};

const KpiCard = ({ icon: Icon, label, value, fullValue, sub, trend, color = "teal", onClick }) => {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`rounded-2xl border p-4 text-start w-full ${CARD_COLORS[color]} ${onClick ? "hover:-translate-y-0.5 transition-transform cursor-pointer" : ""}`}
    >
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs opacity-70">{label}</p>
        {Icon && <Icon className="h-4 w-4 opacity-60" />}
      </div>
      <p className="text-xl font-bold truncate" title={fullValue || (typeof value === "string" ? value : undefined)}>{value}</p>
      {trend}
      {sub && <p className="text-xs mt-1 opacity-60">{sub}</p>}
    </Comp>
  );
};

// Month-over-month badge; for costs (expenses) a rise is shown in red.
const TrendBadge = ({ pct, label, costLike = false }) => {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return null;
  const up = pct >= 0;
  const good = costLike ? !up : up;
  return (
    <p className={`text-xs mt-1 font-medium inline-flex items-center gap-1 ${good ? "text-emerald-600 dark:text-emerald-300" : "text-red-600 dark:text-red-300"}`}>
      {up ? <FiTrendingUp className="h-3 w-3" /> : <FiTrendingDown className="h-3 w-3" />}
      {`${up ? "+" : ""}${pct.toFixed(1)}%`} <span className="opacity-70 font-normal">{label}</span>
    </p>
  );
};

const Panel = ({ title, action, children, className = "" }) => (
  <div className={`bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-6 ${className}`}>
    <div className="flex items-center justify-between mb-4 gap-3">
      <h3 className="font-semibold text-slate-900 dark:text-white text-base">{title}</h3>
      {action}
    </div>
    {children}
  </div>
);

const SectionTitle = ({ children }) => (
  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-white/40 pt-2">{children}</h2>
);

const Empty = ({ t, h = 240 }) => (
  <div className="flex items-center justify-center text-sm text-slate-400 dark:text-white/50" style={{ height: h }}>
    {t("dashboard:no_data")}
  </div>
);

// Shared tooltip so every chart reads the same in light and dark mode.
const ChartTooltip = ({ active, payload, label, formatter, labelFormatter }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-slate-800 px-3 py-2 shadow-lg text-xs">
      {label !== undefined && (
        <p className="font-semibold text-slate-700 dark:text-white mb-1">{labelFormatter ? labelFormatter(label) : label}</p>
      )}
      {payload.map((p) => (
        <p key={p.dataKey ?? p.name} className="flex items-center gap-2 text-slate-600 dark:text-white/70">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />
          <span>{p.name}:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{formatter ? formatter(p.value) : fmtNum(p.value)}</span>
        </p>
      ))}
    </div>
  );
};

// Donut + legend list (label, value, share) — readable with many slices,
// unlike labels drawn around the pie.
const DonutWithLegend = ({ data, nameKey, valueKey, format = fmtNum, legendFormat, onSlice }) => {
  const total = data.reduce((s, d) => s + (parseFloat(d[valueKey]) || 0), 0) || 1;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="w-full sm:w-1/2 h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey={valueKey}
              nameKey={nameKey}
              innerRadius={55}
              outerRadius={90}
              paddingAngle={2}
              onClick={onSlice}
            >
              {data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} className={onSlice ? "cursor-pointer outline-none" : "outline-none"} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip formatter={format} />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full sm:w-1/2 space-y-2 max-h-[220px] overflow-y-auto">
        {data.map((d, i) => (
          <li key={`${d[nameKey]}-${i}`}>
            <button
              type="button"
              disabled={!onSlice}
              onClick={() => onSlice?.(d)}
              className="w-full flex items-center gap-2 text-sm text-start rounded-lg px-1 py-0.5 enabled:hover:bg-slate-50 dark:enabled:hover:bg-white/5"
            >
              <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
              <span className="flex-1 min-w-0 truncate text-slate-600 dark:text-white/70" title={d[nameKey]}>{d[nameKey]}</span>
              <span className="font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap" title={format(d[valueKey])}>{(legendFormat || format)(d[valueKey])}</span>
              <span className="w-12 text-end text-xs text-slate-400 tabular-nums">{(((parseFloat(d[valueKey]) || 0) / total) * 100).toFixed(0)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Dashboard = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isViewDashboard = checkRoleAuth(view_dashboard);
  // The numbers come from three analytics areas, each with its own permission.
  // A section the role cannot read is hidden — never shown as misleading zeros.
  const canHr = checkRoleAuth(view_analytics_hr);
  const canInventory = checkRoleAuth(view_analytics_inventory);
  const canSales = checkRoleAuth(view_analytics_sales);
  const userStatus = useSelector(showUserStatus);
  const userData = useSelector(showUserData);
  usePageReset();
  const [drilldown, setDrilldown] = useState(null);

  const hr = useSelector(showHrOverview);
  const hrLoading = useSelector(showHrOverviewLoading);
  const attendanceTrend = useSelector(showAttendanceTrend);
  const attendanceTrendLoading = useSelector(showAttendanceTrendLoading);
  const inventory = useSelector(showInventoryOverview);
  const inventoryLoading = useSelector(showInventoryOverviewLoading);
  const expiry = useSelector(showExpiryBuckets);
  const expiryLoading = useSelector(showExpiryBucketsLoading);
  const sales = useSelector(showSalesOverview);
  const salesLoading = useSelector(showSalesOverviewLoading);
  const profitTrend = useSelector(showProfitTrend);
  const profitTrendLoading = useSelector(showProfitTrendLoading);
  const topProducts = useSelector(showTopProducts);
  const topProductsLoading = useSelector(showTopProductsLoading);
  const business = useSelector(showBusinessSummary);
  const businessLoading = useSelector(showBusinessSummaryLoading);

  const currency = tenantCurrency();
  const fmtMoney = (n) => `${(parseFloat(n) || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} ${currency}`;
  // KPI cards: 1M+ shown compact ("-1.4B SAR") so it fits; full value on hover.
  const fmtKpi = (n) =>
    n === undefined || n === null ? "—" : Math.abs(parseFloat(n) || 0) >= 1e6 ? `${compact(n)} ${currency}` : fmtMoney(n);
  // Click-through only where the role may open the target page.
  const goTo = (path) => (canOpen(path) ? () => navigate(path) : undefined);

  // Skeletons only stand in for the very first load — once a panel has data,
  // refetches keep the previous numbers on screen instead of flashing back
  // to placeholders.
  const hrPending = hrLoading && !hr;
  const inventoryPending = inventoryLoading && !inventory;
  const salesPending = salesLoading && !sales;
  const businessPending = businessLoading && !business;

  useEffect(() => {
    if (!isViewDashboard || userStatus) return;
    // The Reports page shares these slices with its own date range / limit,
    // so the Dashboard always refetches its own (all-time) view on mount.
    if (canHr) {
      dispatch(fetchHrOverview());
      dispatch(fetchAttendanceTrend({ days: 14 }));
    }
    if (canInventory) {
      dispatch(fetchInventoryOverview());
      dispatch(fetchExpiryBuckets());
    }
    if (canSales) {
      dispatch(fetchSalesOverview());
      dispatch(fetchProfitTrend({ months: 12 }));
      dispatch(fetchTopProducts({ limit: 5 }));
      dispatch(fetchBusinessSummary({ months: 12 }));
    }
  }, [dispatch, isViewDashboard, userStatus, canHr, canInventory, canSales]);

  if (userStatus) {
    return null;
  }
  if (!isViewDashboard) {
    return (
      <div>
        <div className="relative md:size-[480px] h-[480px] flex items-center justify-center bg-bottom m-auto">
          <h1 className="text-center text-xl text-black dark:text-white tracking-[0.2px] font-bold">
            {t("dashboard:welcome_admin_dashboard")}
          </h1>
        </div>
      </div>
    );
  }

  const openExpiryDrilldown = (bucketKey, label) =>
    setDrilldown({
      title: `${t("dashboard:expiry_overview")} — ${t(`reports:expiry_${bucketKey}`, { defaultValue: label })}`,
      columns: expiryColumns,
      fetcher: fetchExpiryBucketDetail(bucketKey),
      onRowClick: canOpen("/inventory/stock") ? expiryRowLink : undefined,
    });

  const orgName = userData?.companyName || userData?.organizationData?.name || userData?.name || "";
  const thisMonth = business?.thisMonth;
  const lastMonth = business?.lastMonth;
  const workingCount = (hr?.activeEmployees || 0) + (hr?.onProbation || 0);
  const hasTrend = profitTrend.some((m) => m.revenue || m.expenses || m.profit);
  const hasSalesPurchases = (business?.monthly || []).some((m) => m.sales || m.purchases);
  const categories = [...(inventory?.byCategory || [])]
    .map((c) => ({ ...c, categoryName: c.categoryName || "—" }))
    .sort((a, b) => (b.productCount || 0) - (a.productCount || 0))
    .slice(0, 8);
  const expenseSlices = (business?.expenseBreakdown || []).map((e) => ({
    ...e,
    name: e.name === "Other" ? t("dashboard:other_label") : e.name,
  }));

  return (
    <>
      <Helmet>
        <title>{t("dashboard")}</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex items-center justify-between mb-2 gap-6 flex-wrap">
          <div className="flex flex-col space-y-2">
            <h1 className="md:hidden text-3xl font-bold tracking-tight">{t("dashboard")}</h1>
            <p className="text-mutedForeground text-sm sm:text-base">
              {t("dashboard:welcome_back_to")}{" "}
              <span className="font-semibold text-slate-900 dark:text-white">{orgName}</span>
            </p>
          </div>
        </div>

        {/* Finance — cash position, AR/AP, this month vs last month */}
        {!canHr && !canInventory && !canSales && (
          <p className="text-sm text-slate-500 dark:text-white/60 py-10 text-center">
            {t("dashboard:no_analytics_access", { defaultValue: "Your role can open the dashboard but has no analytics permission (HR, Inventory or Sales), so there is nothing to show here yet." })}
          </p>
        )}
        {canSales && (
        <>
        <SectionTitle>{t("dashboard:finance_section")}</SectionTitle>
        {businessPending && salesPending ? (
          <SkeletonCards count={5} columns="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <KpiCard
              icon={FiCreditCard}
              label={t("dashboard:cash_and_bank")}
              value={businessPending ? "…" : fmtKpi(business?.cash?.total)}
              sub={business ? `${t("dashboard:cash_label")} ${compact(business.cash.cash)} · ${t("dashboard:bank_label")} ${compact(business.cash.bank)}` : null}
              color={(business?.cash?.total || 0) < 0 ? "red" : "teal"}
              onClick={goTo("/finance/bank-cash")}
            />
            <KpiCard
              icon={FiArrowDownLeft}
              label={t("dashboard:receivable")}
              value={salesPending ? "…" : fmtKpi(sales?.totalReceivable)}
              sub={t("dashboard:receivable_hint")}
              color="blue"
              onClick={goTo("/reports?tab=aging")}
            />
            <KpiCard
              icon={FiArrowUpRight}
              label={t("dashboard:payable")}
              value={salesPending ? "…" : fmtKpi(sales?.totalPayable)}
              sub={t("dashboard:payable_hint")}
              color="amber"
              onClick={goTo("/reports?tab=aging")}
            />
            <KpiCard
              icon={FiShoppingCart}
              label={t("dashboard:sales_this_month")}
              value={businessPending ? "…" : fmtKpi(thisMonth?.sales)}
              trend={<TrendBadge pct={pctChange(thisMonth?.sales, lastMonth?.sales)} label={t("dashboard:vs_last_month")} />}
              sub={thisMonth ? t("dashboard:invoices_count", { count: thisMonth.salesCount }) : null}
              color="emerald"
            />
            <KpiCard
              icon={FiTrendingDown}
              label={t("dashboard:expenses_this_month")}
              value={businessPending ? "…" : fmtKpi(thisMonth?.expenses)}
              trend={<TrendBadge pct={pctChange(thisMonth?.expenses, lastMonth?.expenses)} label={t("dashboard:vs_last_month")} costLike />}
              sub={thisMonth ? `${t("dashboard:purchases_this_month")}: ${compact(thisMonth.purchases)}` : null}
              color="red"
            />
          </div>
        )}

        {/* Revenue / expenses / net profit (ledger P&L per month) */}
        {profitTrendLoading && !profitTrend.length ? (
          <SkeletonChart height={300} />
        ) : (
          <Panel title={t("dashboard:revenue_expenses_profit")}>
            {!hasTrend ? (
              <Empty t={t} h={300} />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={profitTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="month" tick={AXIS_TICK} tickFormatter={monthLabel} axisLine={false} tickLine={false} />
                  <YAxis tick={AXIS_TICK} tickFormatter={compact} width={56} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip formatter={fmtMoney} labelFormatter={monthLabel} />} cursor={{ fill: "rgba(148,163,184,0.12)" }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine y={0} stroke="#94a3b8" />
                  <Bar dataKey="revenue" name={t("dashboard:revenue")} fill="#14b8a6" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="expenses" name={t("dashboard:expenses")} fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Line type="monotone" dataKey="profit" name={t("dashboard:net_profit")} stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </Panel>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Sales vs purchases per month (invoices) */}
          {businessPending ? (
            <SkeletonChart height={260} />
          ) : (
            <Panel title={t("dashboard:sales_vs_purchases")}>
              {!hasSalesPurchases ? (
                <Empty t={t} h={260} />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={business.monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={GRID} vertical={false} />
                    <XAxis dataKey="month" tick={AXIS_TICK} tickFormatter={monthLabel} axisLine={false} tickLine={false} />
                    <YAxis tick={AXIS_TICK} tickFormatter={compact} width={52} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip formatter={fmtMoney} labelFormatter={monthLabel} />} cursor={{ fill: "rgba(148,163,184,0.12)" }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="sales" name={t("dashboard:sales")} fill="#14b8a6" radius={[6, 6, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="purchases" name={t("dashboard:purchases")} fill="#8b5cf6" radius={[6, 6, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Panel>
          )}

          {/* Year-to-date expense breakdown */}
          {businessPending ? (
            <SkeletonChart height={260} />
          ) : (
            <Panel title={t("dashboard:expense_breakdown")}>
              {!expenseSlices.length ? (
                <Empty t={t} h={220} />
              ) : (
                <DonutWithLegend data={expenseSlices} nameKey="name" valueKey="amount" format={fmtMoney} legendFormat={fmtKpi} />
              )}
            </Panel>
          )}
        </div>

        </>
        )}

        {/* People */}
        {canHr && (
        <>
        <SectionTitle>{t("dashboard:people_section")}</SectionTitle>
        {hrPending ? (
          <SkeletonCards count={5} columns="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <KpiCard
              icon={FiUsers}
              label={t("dashboard:total_employees")}
              value={fmtNum(hr?.totalEmployees)}
              sub={t("dashboard:working_employees", { working: workingCount, active: hr?.activeEmployees || 0, probation: hr?.onProbation || 0 })}
              color="teal"
              onClick={goTo("/employees")}
            />
            <KpiCard icon={FiUserCheck} label={t("dashboard:present_today")} value={fmtNum(hr?.presentToday)} sub={hr?.halfDayToday ? t("dashboard:incl_half_day", { count: hr.halfDayToday }) : undefined} color="emerald" />
            <KpiCard icon={FiUserX} label={t("dashboard:absent_today")} value={fmtNum(hr?.absentToday)} color="red" />
            <KpiCard icon={FiUsers} label={t("dashboard:on_leave_today")} value={fmtNum(hr?.onLeaveToday)} color="amber" />
            <KpiCard
              icon={FiUsers}
              label={t("dashboard:not_marked_today")}
              value={fmtNum(hr?.notMarkedToday)}
              sub={t("dashboard:attendance_not_marked_hint")}
              color="blue"
            />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {attendanceTrendLoading && !attendanceTrend.length ? (
            <SkeletonChart height={240} />
          ) : (
            <Panel title={t("dashboard:attendance_trend")}>
              {!attendanceTrend.some((d) => d.present || d.halfDay || d.absent || d.leave) ? (
                <Empty t={t} />
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={attendanceTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={GRID} vertical={false} />
                    <XAxis dataKey="date" tick={AXIS_TICK} tickFormatter={(v) => v?.slice(5)} axisLine={false} tickLine={false} />
                    <YAxis tick={AXIS_TICK} allowDecimals={false} width={36} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(148,163,184,0.12)" }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="present" stackId="a" name={t("dashboard:present")} fill="#22c55e" maxBarSize={26} />
                    <Bar dataKey="halfDay" stackId="a" name={t("dashboard:half_day")} fill="#86efac" maxBarSize={26} />
                    <Bar dataKey="leave" stackId="a" name={t("dashboard:leave")} fill="#f59e0b" maxBarSize={26} />
                    <Bar dataKey="absent" stackId="a" name={t("dashboard:absent")} fill="#ef4444" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Panel>
          )}

          {hrPending ? (
            <SkeletonChart height={240} />
          ) : (
            <Panel title={t("dashboard:employees_by_department")}>
              {(hr?.byDepartment || []).length === 0 ? (
                <Empty t={t} h={220} />
              ) : (
                <DonutWithLegend
                  data={hr.byDepartment}
                  nameKey="departmentName"
                  valueKey="count"
                  onSlice={
                    canOpen("/employees")
                      ? (d) =>
                          setDrilldown({
                            title: d.departmentName,
                            columns: employeeColumns,
                            fetcher: fetchEmployeesByDepartment(d.departmentId),
                            onRowClick: employeeRowLink,
                          })
                      : undefined
                  }
                />
              )}
            </Panel>
          )}
        </div>

        </>
        )}

        {/* Inventory & sales */}
        {(canInventory || canSales) && (
        <>
        <SectionTitle>{t("dashboard:inventory_section")}</SectionTitle>
        {inventoryPending && salesPending ? (
          <SkeletonCards count={5} columns="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {canInventory && (
            <>
            <KpiCard
              icon={FiPackage}
              label={t("dashboard:total_products")}
              value={inventoryPending ? "…" : fmtNum(inventory?.totalProducts)}
              color="teal"
              onClick={goTo("/inventory/products")}
            />
            <KpiCard
              icon={FiLayers}
              label={t("dashboard:total_variants")}
              value={inventoryPending ? "…" : fmtNum(inventory?.totalVariants)}
              color="blue"
            />
            <KpiCard
              icon={FiAlertTriangle}
              label={t("dashboard:low_out_of_stock")}
              value={inventoryPending ? "…" : `${fmtNum(inventory?.lowStockCount)} / ${fmtNum(inventory?.outOfStockCount)}`}
              color={(inventory?.outOfStockCount || 0) > 0 ? "red" : "amber"}
              onClick={goTo("/reports?tab=inventory")}
            />
            </>
            )}
            {canSales && (
            <>
            <KpiCard
              icon={FiDollarSign}
              label={t("dashboard:sales_revenue")}
              value={salesPending ? "…" : fmtKpi(sales?.totalRevenue)}
              sub={t("dashboard:from_invoices")}
              color="purple"
            />
            <KpiCard
              icon={FiTrendingUp}
              label={t("dashboard:gross_profit")}
              value={salesPending ? "…" : fmtKpi(sales?.totalProfit)}
              sub={(sales?.totalRevenue || 0) > 0 ? `${((sales.totalProfit / sales.totalRevenue) * 100).toFixed(1)}%` : null}
              color={(sales?.totalProfit || 0) < 0 ? "red" : "emerald"}
            />
            </>
            )}
          </div>
        )}

        {/* Expiry buckets — clickable, each opens a paginated drilldown popup */}
        {canInventory && (
        <Panel title={t("dashboard:expiry_overview")}>
          {expiryLoading && !expiry ? (
            <SkeletonCards count={4} />
          ) : !(expiry?.buckets || []).length ? (
            <p className="text-sm text-slate-400 dark:text-white/50 text-center py-8">{t("dashboard:no_data")}</p>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {(expiry?.buckets || []).map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => openExpiryDrilldown(b.key, b.label)}
                  className={`text-start rounded-2xl border p-4 transition-transform hover:-translate-y-0.5 ${
                    b.key === "expired" ? "bg-red-50 border-red-200 dark:bg-red-500/10 dark:border-red-500/20" :
                    b.key === "within_1_month" ? "bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20" :
                    "bg-slate-50 border-slate-200 dark:bg-white/5 dark:border-white/10"
                  }`}
                >
                  <p className="text-xs text-slate-500 dark:text-white/60 mb-1">{t(`reports:expiry_${b.key}`, { defaultValue: b.label })}</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">{b.count}</p>
                  <p className="text-xs text-slate-400 dark:text-white/40">{fmtNum(b.totalQty)} {t("dashboard:units")}</p>
                </button>
              ))}
            </div>
          )}
        </Panel>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Inventory by category — top 8 as horizontal bars (readable names) */}
          {!canInventory ? null : inventoryPending ? (
            <SkeletonChart height={260} />
          ) : (
            <Panel title={t("dashboard:inventory_by_category")}>
              {!categories.length ? (
                <Empty t={t} h={260} />
              ) : (
                <ResponsiveContainer width="100%" height={Math.max(180, categories.length * 34)}>
                  <BarChart data={categories} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={GRID} horizontal={false} />
                    <XAxis type="number" tick={AXIS_TICK} allowDecimals={false} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="categoryName" tick={AXIS_TICK} width={110} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(148,163,184,0.12)" }} />
                    <Bar
                      dataKey="productCount"
                      name={t("dashboard:total_products")}
                      radius={[0, 6, 6, 0]}
                      maxBarSize={20}
                      className={canOpen("/inventory/products") ? "cursor-pointer" : ""}
                      onClick={(d) =>
                        canOpen("/inventory/products") &&
                        setDrilldown({
                          title: d.categoryName,
                          columns: productColumns,
                          fetcher: fetchProductsByCategory(d.categoryId),
                          onRowClick: productRowLink,
                        })
                      }
                    >
                      {categories.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Panel>
          )}

          {/* Top selling products */}
          {canSales && (
          <Panel
            title={t("dashboard:top_selling_products")}
            action={
              <button
                onClick={() =>
                  setDrilldown({
                    title: t("dashboard:top_selling_products"),
                    columns: topProductColumns,
                    fetcher: fetchTopProductsPaginated(),
                    onRowClick: canOpen("/inventory/stock") ? (row, nav) => nav(`/inventory/stock/detail/${row.variantId}`) : undefined,
                  })
                }
                className="text-xs font-medium text-teal-600 dark:text-teal-300 hover:underline"
              >
                {t("dashboard:view_all")}
              </button>
            }
          >
            {topProductsLoading && !topProducts.length ? (
              <SkeletonList rows={5} />
            ) : topProducts.length === 0 ? (
              <Empty t={t} h={200} />
            ) : (
              <div className="space-y-3">
                {topProducts.map((p, i) => (
                  <button
                    key={p.variantId}
                    type="button"
                    onClick={goTo(`/inventory/stock/detail/${p.variantId}`)}
                    disabled={!canOpen("/inventory/stock")}
                    className="w-full flex items-center gap-3 text-start enabled:hover:bg-slate-50 dark:enabled:hover:bg-white/5 rounded-xl p-2 -m-2 transition-colors"
                  >
                    <span className="h-6 w-6 shrink-0 rounded-full bg-slate-100 dark:bg-white/10 text-xs font-semibold flex items-center justify-center text-slate-600 dark:text-white/70">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-slate-700 dark:text-white/80 truncate">{p.productName}</span>
                      <span className="block h-1.5 mt-1 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                        <span className="block h-full bg-teal-400 rounded-full" style={{ width: `${Math.min(100, Math.round((p.qtySold / (topProducts[0]?.qtySold || 1)) * 100))}%` }} />
                      </span>
                    </span>
                    <span className="text-end shrink-0">
                      <span className="block text-sm font-semibold text-slate-900 dark:text-white">{fmtNum(p.qtySold)}</span>
                      <span className="block text-xs text-slate-400">{compact(p.revenue)} {currency}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Panel>
          )}
        </div>

        {/* Top customers by sales */}
        {canSales && (
        <Panel title={t("dashboard:top_customers")}>
          {businessPending ? (
            <SkeletonList rows={5} />
          ) : !(business?.topCustomers || []).length ? (
            <Empty t={t} h={120} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
              {business.topCustomers.map((c, i) => (
                <button
                  key={c.customerId}
                  type="button"
                  onClick={goTo(`/customers/detail/${c.customerId}`)}
                  disabled={!canOpen("/customers")}
                  className="text-start rounded-2xl border border-slate-200 dark:border-white/10 p-4 enabled:hover:-translate-y-0.5 transition-transform"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="h-6 w-6 rounded-full text-xs font-semibold flex items-center justify-center text-white" style={{ background: COLORS[i % COLORS.length] }}>{i + 1}</span>
                    <span className="text-sm font-medium text-slate-700 dark:text-white/80 truncate">{c.name}</span>
                  </div>
                  <p className="text-lg font-bold text-slate-900 dark:text-white">{fmtMoney(c.total)}</p>
                  <p className="text-xs text-slate-400">{t("dashboard:invoices_count", { count: c.invoices })}</p>
                </button>
              ))}
            </div>
          )}
        </Panel>
        )}
        </>
        )}
      </div>

      <AnalyticsDrilldownModal config={drilldown} onClose={() => setDrilldown(null)} />
    </>
  );
};

export default Dashboard;
