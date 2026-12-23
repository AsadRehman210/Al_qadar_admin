import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import SearchInput from "components/SearchInput";
import DateField from "components/DateField";
import ExportButton from "components/ExportButton";
import EmptyState from "components/EmptyState";
import { SkeletonCards, SkeletonChart } from "components/Skeleton";
import { Card, useReport, fetchAll, Pager, ReportTable, exportCols, cardCls, inputCls } from "components/ReportKit";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { tableRows } from "global/constant";
import { formatDisplayDate } from "global/helper";
import { localTodayIso } from "global/today";
import { loadDepartments, departmentById } from "global/dropdownLoaders";

/**
 * HR reports, all built on the server: the headcount on a day (people who
 * left are not counted) with that day's attendance, a monthly attendance
 * register, leave taken and turnover. Every table exports.
 */

const firstOfMonth = () => `${localTodayIso().slice(0, 7)}-01`;
const firstOfYear = () => `${localTodayIso().slice(0, 4)}-01-01`;
const num = (v) => (parseFloat(v) || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

export const enumLabel = (t, prefix, v) =>
  t(`reports:${prefix}_${String(v || "").toLowerCase().replace(/[\s-]+/g, "_")}`, { defaultValue: v });

const DepartmentFilter = ({ value, onChange }) => {
  const { t } = useTranslation();
  const loader = useMemo(() => loadDepartments(), []);
  return (
    <div className="min-w-[200px]">
      <ApiSelectDropdown
        loadOptions={loader}
        resolveOption={departmentById}
        selected={value ? { id: value } : {}}
        setSelected={(v) => onChange(v?.id || null)}
        placeholder={t("reports:hr_all_departments")}
      />
    </div>
  );
};

const DateInput = ({ label, value, onChange }) => (
  <div>
    <label className="block text-xs text-slate-500 mb-1">{label}</label>
    <DateField value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />
  </div>
);

const Bars = ({ title, list, labelOf, total, color = "bg-teal-400", exportName }) => {
  const { t } = useTranslation();
  const max = Math.max(1, ...list.map((d) => d.count));
  return (
    <div className={`${cardCls} p-6`}>
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-semibold text-slate-900 dark:text-white text-base">{title}</h4>
        {exportName && (
          <ExportButton
            data={list}
            filename={exportName}
            columns={[
              { label: title, value: labelOf },
              { label: t("reports:hr_count"), value: (d) => d.count },
              { label: "%", value: (d) => (total ? Math.round((d.count / total) * 1000) / 10 : 0) },
            ]}
          />
        )}
      </div>
      {!list.length ? (
        <EmptyState />
      ) : (
        <div className="space-y-3">
          {list.map((d, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="text-sm text-slate-600 dark:text-white/70 w-28 sm:w-40 shrink-0 truncate">{labelOf(d)}</span>
              <div className="flex-1 h-2 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full`} style={{ width: `${Math.round((d.count / max) * 100)}%` }} />
              </div>
              <span className="text-sm font-semibold text-slate-900 dark:text-white w-10 text-end">{d.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Headcount & the day's attendance ──────────────────────────────────────
const Overview = () => {
  const { t } = useTranslation();
  const [date, setDate] = useState(localTodayIso());
  const [departmentId, setDepartmentId] = useState(null);
  const [hr, setHr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    erpGet(`${erpUrls.hrAnalytics}/overview?${buildQuery({ date: date || undefined, departmentId: departmentId || undefined })}`).then((res) => {
      if (cancelled) return;
      if (res?.success) setHr(res.result);
      else {
        setHr(null);
        setError(res?.error_message || res?.message || "");
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [date, departmentId]);

  const head = hr?.totalEmployees || 0;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <DateInput label={t("reports:hr_as_of")} value={date} onChange={setDate} />
        <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {loading && !hr ? (
        <>
          <SkeletonCards count={5} columns="grid-cols-2 md:grid-cols-5" />
          <SkeletonChart height={180} />
        </>
      ) : !hr ? null : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card label={t("reports:hr_headcount")} value={head} sub={t("reports:hr_headcount_sub", { active: hr.activeEmployees, probation: hr.onProbation })} tone="teal" />
            <Card label={t("reports:hr_due_today")} value={hr.dueToday} sub={t("reports:hr_off_today", { count: hr.offToday })} tone="slate" />
            <Card label={t("reports:hr_not_marked")} value={hr.notMarkedToday} sub={t("reports:hr_not_marked_sub")} tone={hr.notMarkedToday ? "amber" : "teal"} />
            <Card label={t("reports:hr_former")} value={hr.formerEmployees} sub={t("reports:hr_former_sub")} tone="slate" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <Card label={t("reports:present_today")} value={hr.presentToday} sub={t("reports:hr_incl_half", { count: hr.halfDayToday })} tone="teal" />
            <Card label={t("reports:absent_today")} value={hr.absentToday} tone="red" />
            <Card label={t("reports:hr_on_leave")} value={hr.onLeaveToday} tone="amber" />
            <Card label={t("reports:hr_half_day")} value={hr.halfDayToday} tone="blue" />
            <Card label={t("reports:hr_holiday_marked")} value={hr.holidayToday} tone="slate" />
          </div>
          <p className="text-xs text-slate-400">{t("reports:hr_overview_hint", { date: formatDisplayDate(hr.attendanceDate) })}</p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Bars title={t("reports:headcount_by_department")} list={hr.byDepartment} labelOf={(d) => d.departmentName} total={head} exportName={`headcount-by-department-${hr.attendanceDate}.xlsx`} />
            <Bars title={t("reports:employment_type")} list={hr.byEmploymentType} labelOf={(d) => enumLabel(t, "emp_type", d.type)} total={head} color="bg-purple-400" exportName={`headcount-by-type-${hr.attendanceDate}.xlsx`} />
            <Bars title={t("reports:hr_by_gender")} list={hr.byGender} labelOf={(d) => enumLabel(t, "gender", d.gender)} total={head} color="bg-sky-400" exportName={`headcount-by-gender-${hr.attendanceDate}.xlsx`} />
            <Bars
              title={t("reports:hr_all_records_status")}
              list={hr.byStatus}
              labelOf={(d) => enumLabel(t, "emp_status", d.status)}
              total={hr.byStatus.reduce((s, x) => s + x.count, 0)}
              color="bg-blue-400"
              exportName={`employees-by-status-${hr.attendanceDate}.xlsx`}
            />
          </div>
        </>
      )}
    </div>
  );
};

// ── Attendance register ───────────────────────────────────────────────────
const Register = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [fromDate, setFromDate] = useState(firstOfMonth());
  const [toDate, setToDate] = useState(localTodayIso());
  const [departmentId, setDepartmentId] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(tableRows[0]);
  const url = `${erpUrls.hrAnalytics}/reports/attendance-register`;
  const params = { fromDate: fromDate || undefined, toDate: toDate || undefined, departmentId: departmentId || undefined, search: search || undefined };
  const { rows, total, summary, loading, error } = useReport(url, { ...params, page, limit: limit.id });
  const reset = (fn) => (v) => { fn(v); setPage(1); };

  const columns = [
    { label: t("reports:hr_emp_code"), value: (r) => r.employeeCode || "—", className: "font-mono text-xs" },
    { label: t("reports:hr_employee"), value: (r) => r.employeeName },
    { label: t("reports:hr_department"), value: (r) => r.departmentName || "—" },
    { label: t("reports:hr_working_days"), value: (r) => r.workingDays, num: true },
    { label: t("reports:hr_present"), value: (r) => r.present, num: true },
    { label: t("reports:hr_half_day"), value: (r) => r.halfDay, num: true },
    { label: t("reports:hr_absent"), value: (r) => r.absent, render: (r) => <span className={r.absent ? "text-rose-600 font-semibold" : ""}>{r.absent}</span>, num: true },
    { label: t("reports:hr_leave_paid"), value: (r) => r.leavePaid, num: true },
    { label: t("reports:hr_leave_unpaid"), value: (r) => r.leaveUnpaid, num: true },
    { label: t("reports:hr_not_marked"), value: (r) => r.notMarked, render: (r) => <span className={r.notMarked ? "text-amber-600 font-semibold" : ""}>{r.notMarked}</span>, num: true },
    { label: t("reports:hr_late_days"), value: (r) => r.lateCount, num: true },
    { label: t("reports:hr_late_min"), value: (r) => r.lateMinutes, num: true },
    { label: t("reports:hr_early_min"), value: (r) => r.earlyMinutes, num: true },
    { label: t("reports:hr_overtime_h"), value: (r) => r.overtimeHours, render: (r) => num(r.overtimeHours), num: true },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <DateInput label={t("reports:from")} value={fromDate} onChange={reset(setFromDate)} />
        <DateInput label={t("reports:to")} value={toDate} onChange={reset(setToDate)} />
        <DepartmentFilter value={departmentId} onChange={reset(setDepartmentId)} />
        <SearchInput onSearch={reset(setSearch)} placeholder={t("reports:hr_search_employee")} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card label={t("reports:hr_employees")} value={summary?.employees ?? 0} tone="teal" />
        <Card label={t("reports:hr_attendance_rate")} value={summary?.attendanceRate === null || summary?.attendanceRate === undefined ? "—" : `${summary.attendanceRate}%`} sub={t("reports:hr_attendance_rate_sub")} tone="blue" />
        <Card label={t("reports:hr_absent")} value={num(summary?.absent)} tone="red" />
        <Card label={t("reports:hr_not_marked")} value={num(summary?.notMarked)} tone={summary?.notMarked ? "amber" : "slate"} />
        <Card label={t("reports:hr_late_days")} value={num(summary?.lateCount)} sub={t("reports:hr_late_min_total", { count: summary?.lateMinutes || 0 })} tone="purple" />
      </div>
      <p className="text-xs text-slate-400">{t("reports:hr_register_hint")}</p>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className={cardCls}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{t("reports:hr_tab_register")}</h4>
          <ExportButton filename={`attendance-register-${fromDate}-${toDate}.xlsx`} columns={exportCols(columns)} fetchData={fetchAll(url, params)} />
        </div>
        <ReportTable columns={columns} rows={rows} loading={loading} onRowClick={(r) => navigate(`/employees/details/${r.employeeId}`)} />
        {total > 0 && <Pager page={page} total={total} limit={limit} onPage={setPage} onLimit={(v) => { setLimit(v); setPage(1); }} />}
      </div>
    </div>
  );
};

// ── Leave taken ───────────────────────────────────────────────────────────
const Leave = () => {
  const { t } = useTranslation();
  const [fromDate, setFromDate] = useState(firstOfYear());
  const [toDate, setToDate] = useState(localTodayIso());
  const [departmentId, setDepartmentId] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(tableRows[0]);
  const url = `${erpUrls.hrAnalytics}/reports/leave`;
  const params = { fromDate: fromDate || undefined, toDate: toDate || undefined, departmentId: departmentId || undefined };
  const { rows, total, summary, loading, error } = useReport(url, { ...params, page, limit: limit.id });
  const reset = (fn) => (v) => { fn(v); setPage(1); };

  const columns = [
    { label: t("reports:hr_emp_code"), value: (r) => r.employeeCode || "—", className: "font-mono text-xs" },
    { label: t("reports:hr_employee"), value: (r) => r.employeeName },
    { label: t("reports:hr_department"), value: (r) => r.departmentName || "—" },
    { label: t("reports:hr_leave_days"), value: (r) => r.days, render: (r) => <b>{num(r.days)}</b>, num: true },
    { label: t("reports:hr_leave_paid"), value: (r) => r.paidDays, render: (r) => num(r.paidDays), num: true },
    { label: t("reports:hr_leave_unpaid"), value: (r) => r.unpaidDays, render: (r) => num(r.unpaidDays), num: true },
    { label: t("reports:hr_by_type"), value: (r) => (r.byType || []).map((x) => `${x.type}: ${x.days}`).join(", ") },
  ];
  const typeCols = [
    { label: t("reports:hr_leave_type"), value: (r) => r.type },
    { label: t("reports:hr_leave_days"), value: (r) => r.days, num: true },
    { label: t("reports:hr_leave_paid"), value: (r) => r.paidDays, num: true },
    { label: t("reports:hr_leave_unpaid"), value: (r) => r.unpaidDays, num: true },
    { label: t("reports:hr_employees"), value: (r) => r.employees, num: true },
  ];
  const deptCols = [
    { label: t("reports:hr_department"), value: (r) => r.departmentName || t("reports:hr_no_department") },
    ...typeCols.slice(1),
  ];

  const Small = ({ title, cols, list, file }) => (
    <div className={`${cardCls} p-5`}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{title}</h4>
        <ExportButton data={list || []} filename={file} columns={exportCols(cols)} />
      </div>
      <ReportTable columns={cols} rows={list || []} loading={loading && !summary} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <DateInput label={t("reports:from")} value={fromDate} onChange={reset(setFromDate)} />
        <DateInput label={t("reports:to")} value={toDate} onChange={reset(setToDate)} />
        <DepartmentFilter value={departmentId} onChange={reset(setDepartmentId)} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card label={t("reports:hr_leave_days")} value={num(summary?.totalDays)} tone="teal" />
        <Card label={t("reports:hr_leave_paid")} value={num(summary?.paidDays)} tone="blue" />
        <Card label={t("reports:hr_leave_unpaid")} value={num(summary?.unpaidDays)} tone="amber" />
        <Card label={t("reports:hr_employees_on_leave")} value={summary?.employees ?? 0} tone="slate" />
      </div>
      <p className="text-xs text-slate-400">{t("reports:hr_leave_hint")}</p>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Small title={t("reports:hr_by_type")} cols={typeCols} list={summary?.byType} file={`leave-by-type-${fromDate}-${toDate}.xlsx`} />
        <Small title={t("reports:hr_by_department")} cols={deptCols} list={summary?.byDepartment} file={`leave-by-department-${fromDate}-${toDate}.xlsx`} />
      </div>
      <div className={cardCls}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{t("reports:hr_by_employee")}</h4>
          <ExportButton filename={`leave-by-employee-${fromDate}-${toDate}.xlsx`} columns={exportCols(columns)} fetchData={fetchAll(url, params)} />
        </div>
        <ReportTable columns={columns} rows={rows} loading={loading} />
        {total > 0 && <Pager page={page} total={total} limit={limit} onPage={setPage} onLimit={(v) => { setLimit(v); setPage(1); }} />}
      </div>
    </div>
  );
};

// ── Turnover ──────────────────────────────────────────────────────────────
const Turnover = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [fromDate, setFromDate] = useState(firstOfYear());
  const [toDate, setToDate] = useState(localTodayIso());
  const [departmentId, setDepartmentId] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    erpGet(`${erpUrls.hrAnalytics}/reports/turnover?${buildQuery({ fromDate: fromDate || undefined, toDate: toDate || undefined, departmentId: departmentId || undefined })}`).then((res) => {
      if (cancelled) return;
      if (res?.success) setData(res.result);
      else {
        setData(null);
        setError(res?.error_message || res?.message || "");
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, departmentId]);

  const people = (kind) => [
    { label: t("reports:hr_emp_code"), value: (r) => r.employeeCode || "—", className: "font-mono text-xs" },
    { label: t("reports:hr_employee"), value: (r) => r.employeeName },
    { label: t("reports:hr_department"), value: (r) => r.departmentName || "—" },
    { label: t("reports:hr_designation"), value: (r) => r.designation || "—" },
    { label: t("reports:hr_joined_on"), value: (r) => r.joiningDate || "", render: (r) => formatDisplayDate(r.joiningDate) },
    ...(kind === "left"
      ? [
          { label: t("reports:hr_left_on"), value: (r) => r.exitDate || "", render: (r) => formatDisplayDate(r.exitDate) },
          { label: t("reports:hr_reason"), value: (r) => enumLabel(t, "emp_status", r.exitType) },
        ]
      : [{ label: t("reports:status"), value: (r) => enumLabel(t, "emp_status", r.status) }]),
  ];
  const deptCols = [
    { label: t("reports:hr_department"), value: (r) => r.departmentName || t("reports:hr_no_department") },
    { label: t("reports:hr_opening"), value: (r) => r.opening, num: true },
    { label: t("reports:hr_joined"), value: (r) => r.joined, num: true },
    { label: t("reports:hr_left"), value: (r) => r.left, num: true },
    { label: t("reports:hr_closing"), value: (r) => r.closing, num: true },
    { label: t("reports:hr_attrition"), value: (r) => (r.attritionRate === null ? "" : r.attritionRate), render: (r) => (r.attritionRate === null ? "—" : `${r.attritionRate}%`), num: true },
  ];

  const Section = ({ title, cols, list, file, onRow }) => (
    <div className={cardCls}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
        <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{title} <span className="text-xs font-normal text-slate-400">({list?.length || 0})</span></h4>
        <ExportButton data={list || []} filename={file} columns={exportCols(cols)} />
      </div>
      <ReportTable columns={cols} rows={list || []} loading={loading && !data} onRowClick={onRow} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <DateInput label={t("reports:from")} value={fromDate} onChange={setFromDate} />
        <DateInput label={t("reports:to")} value={toDate} onChange={setToDate} />
        <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {loading && !data ? (
        <SkeletonCards count={5} columns="grid-cols-2 md:grid-cols-5" />
      ) : data ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <Card label={t("reports:hr_opening")} value={data.openingHeadcount} sub={formatDisplayDate(data.fromDate)} tone="slate" />
            <Card label={t("reports:hr_joined")} value={data.joined} tone="teal" />
            <Card label={t("reports:hr_left")} value={data.left} tone="red" />
            <Card label={t("reports:hr_closing")} value={data.closingHeadcount} sub={formatDisplayDate(data.toDate)} tone="blue" />
            <Card label={t("reports:hr_attrition")} value={data.attritionRate === null ? "—" : `${data.attritionRate}%`} sub={t("reports:hr_attrition_sub", { avg: data.averageHeadcount })} tone="amber" />
          </div>
          {data.byReason.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.byReason.map((r) => (
                <span key={r.type} className="text-xs px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-white/70">
                  {enumLabel(t, "emp_status", r.type)}: <b>{r.count}</b>
                </span>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-400">{t("reports:hr_turnover_hint")}</p>
          <Section title={t("reports:hr_by_department")} cols={deptCols} list={data.byDepartment} file={`turnover-by-department-${data.fromDate}-${data.toDate}.xlsx`} />
          <Section title={t("reports:hr_joiners")} cols={people("joined")} list={data.joiners} file={`joiners-${data.fromDate}-${data.toDate}.xlsx`} onRow={(r) => navigate(`/employees/details/${r.employeeId}`)} />
          <Section title={t("reports:hr_leavers")} cols={people("left")} list={data.leavers} file={`leavers-${data.fromDate}-${data.toDate}.xlsx`} onRow={(r) => navigate(`/employees/details/${r.employeeId}`)} />
        </>
      ) : null}
    </div>
  );
};

const VIEWS = ["overview", "register", "leave", "turnover"];

const HRReport = () => {
  const { t } = useTranslation();
  const [view, setView] = useState("overview");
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
            {t(`reports:hr_tab_${v}`)}
          </button>
        ))}
      </div>
      {view === "overview" && <Overview />}
      {view === "register" && <Register />}
      {view === "leave" && <Leave />}
      {view === "turnover" && <Turnover />}
    </div>
  );
};

export default HRReport;
