import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import FormInput from "components/FormInput";
import ExportButton from "components/ExportButton";
import EmptyState from "components/EmptyState";
import { SkeletonCards, SkeletonTable } from "components/Skeleton";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { checkRoleAuth, formatAmount } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tenantCurrency } from "global/currency";
import { loadDepartments, departmentById } from "global/dropdownLoaders";

const { view_payroll_run } = alqadar_role_ids;

const thisMonth = () => dayjs().format("YYYY-MM");
const fmtMonth = (m) => (m ? dayjs(`${m}-01`).format("MMM YYYY") : "—");

const cardCls = "bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6";
const thCls = "px-4 py-3 text-start text-xs font-medium text-slate-500 dark:text-white/40 whitespace-nowrap";
const tdCls = "px-4 py-2.5 text-sm text-slate-700 dark:text-white/80 whitespace-nowrap";

/**
 * Payroll reports for a month range, built on the server from the payroll
 * runs themselves (submitted, not cancelled or reversed; optionally only
 * paid ones): cost per month, per department and a per-employee statement
 * of earnings, tax and PF withheld (year-to-date when the range is a year).
 */
const PayrollReport = () => {
  const { t } = useTranslation();
  const currency = tenantCurrency();
  const departmentLoader = useMemo(() => loadDepartments(), []);
  const [fromMonth, setFromMonth] = useState(`${dayjs().format("YYYY")}-01`);
  const [toMonth, setToMonth] = useState(thisMonth());
  const [departmentId, setDepartmentId] = useState(null);
  const [paidOnly, setPaidOnly] = useState(true);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!checkRoleAuth(view_payroll_run) || !fromMonth || !toMonth || fromMonth > toMonth) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    erpGet(`${erpUrls.payrollRuns}/reports/period?${buildQuery({ fromMonth, toMonth, departmentId: departmentId || undefined, paidOnly: paidOnly ? "true" : undefined })}`)
      .then((res) => {
        if (cancelled) return;
        if (res?.success) setData(res.result);
        else { setData(null); setError(res?.error_message || res?.message || ""); }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [fromMonth, toMonth, departmentId, paidOnly]);

  if (!checkRoleAuth(view_payroll_run)) {
    return <EmptyState title={t("payroll:report_no_access")} />;
  }

  const money = (v) => formatAmount(v);
  const totalsColumns = [
    { label: t("payroll:gross"), value: (r) => r.gross },
    { label: t("payroll:slip_absence"), value: (r) => r.absenceLate },
    { label: t("payroll:earned"), value: (r) => r.earned },
    { label: t("payroll:slip_income_tax"), value: (r) => r.incomeTax },
    { label: t("payroll:slip_pf_employee"), value: (r) => r.pfEmployee },
    { label: t("payroll:pf_employer"), value: (r) => r.pfEmployer },
    { label: t("payroll:slip_loan"), value: (r) => r.loanDeduction },
    { label: t("payroll:report_other_withheld"), value: (r) => r.insurance + r.advance + r.otherDeductions },
    { label: t("payroll:net_pay"), value: (r) => r.netPay },
    { label: t("payroll:employer_cost"), value: (r) => r.employerCost },
  ];

  const Table = ({ rows, lead, filename }) => (
    <>
      <div className="flex justify-end mb-3">
        <ExportButton
          data={rows}
          filename={filename}
          title={t("payroll:export_report")}
          columns={[...lead, ...totalsColumns.map((c) => ({ label: `${c.label} (${currency})`, value: c.value }))]}
        />
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-white/5">
              {lead.map((c) => <th key={c.label} className={thCls}>{c.label}</th>)}
              {totalsColumns.map((c) => <th key={c.label} className={`${thCls} text-end`}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-slate-50 dark:border-white/5">
                {lead.map((c) => <td key={c.label} className={tdCls}>{c.value(r)}</td>)}
                {totalsColumns.map((c) => <td key={c.label} className={`${tdCls} text-end tabular-nums`}>{money(c.value(r))}</td>)}
              </tr>
            ))}
            {data?.total && (
              <tr className="bg-slate-50 dark:bg-white/5 font-semibold">
                <td className={tdCls} colSpan={lead.length}>{t("payroll:total")}</td>
                {totalsColumns.map((c) => <td key={c.label} className={`${tdCls} text-end tabular-nums`}>{money(c.value(data.total))}</td>)}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );

  return (
    <div className="space-y-6">
      <div className={`${cardCls} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end`}>
        <FormInput label={t("payroll:from_month")} type="month" value={fromMonth} onValueChange={setFromMonth} max={toMonth || thisMonth()} inputClass="!h-10 !rounded-lg" />
        <FormInput label={t("payroll:to_month")} type="month" value={toMonth} onValueChange={setToMonth} min={fromMonth} max={thisMonth()} inputClass="!h-10 !rounded-lg" />
        <ApiSelectDropdown
          label={t("payroll:department")}
          loadOptions={departmentLoader}
          resolveOption={departmentById}
          selected={departmentId ? { id: departmentId } : {}}
          setSelected={(v) => setDepartmentId(v?.id || null)}
          placeholder={t("payroll:all_departments")}
        />
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-white/80 h-10">
          <input type="checkbox" checked={paidOnly} onChange={(e) => setPaidOnly(e.target.checked)} className="h-4 w-4 accent-teal-600" />
          {t("payroll:report_paid_only")}
        </label>
        <p className="sm:col-span-2 lg:col-span-4 text-xs text-slate-400">{t("payroll:report_hint")}</p>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}
      {fromMonth && toMonth && fromMonth > toMonth && <p className="text-sm text-rose-600">{t("reports:inv_bad_range")}</p>}

      {loading && !data ? (
        <>
          <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
          <SkeletonTable rows={6} columns={8} />
        </>
      ) : !data || !data.total?.lines || fromMonth > toMonth ? (
        <EmptyState title={t("payroll:report_empty")} />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              [t("payroll:report_employees_paid"), data.total.headcount],
              [`${t("payroll:earned")} (${currency})`, money(data.total.earned)],
              [`${t("payroll:net_pay")} (${currency})`, money(data.total.netPay)],
              [`${t("payroll:employer_cost")} (${currency})`, money(data.total.employerCost)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-teal-200 bg-teal-50 dark:bg-teal-500/10 dark:border-teal-500/20 p-4">
                <p className="text-xs text-teal-700 dark:text-teal-300 opacity-80">{label}</p>
                <p className="text-xl font-bold text-teal-800 dark:text-teal-200">{value}</p>
              </div>
            ))}
          </div>

          <div className={cardCls}>
            <h4 className="font-semibold text-slate-900 dark:text-white mb-1">{t("payroll:report_by_month")}</h4>
            <Table
              rows={data.byMonth}
              filename={`payroll-by-month-${fromMonth}-${toMonth}.xlsx`}
              lead={[
                { label: t("payroll:month"), value: (r) => fmtMonth(r.month) },
                { label: t("payroll:employees"), value: (r) => r.headcount },
              ]}
            />
          </div>

          <div className={cardCls}>
            <h4 className="font-semibold text-slate-900 dark:text-white mb-1">{t("payroll:report_by_department")}</h4>
            <Table
              rows={data.byDepartment}
              filename={`payroll-by-department-${fromMonth}-${toMonth}.xlsx`}
              lead={[
                { label: t("payroll:department"), value: (r) => r.departmentName || t("payroll:no_department") },
                { label: t("payroll:employees"), value: (r) => r.headcount },
              ]}
            />
          </div>

          <div className={cardCls}>
            <h4 className="font-semibold text-slate-900 dark:text-white mb-1">{t("payroll:report_by_employee")}</h4>
            <p className="text-xs text-slate-400 mb-2">{t("payroll:report_by_employee_hint")}</p>
            <Table
              rows={data.byEmployee}
              filename={`payroll-employee-statement-${fromMonth}-${toMonth}.xlsx`}
              lead={[
                { label: t("payroll:employee_id"), value: (r) => r.employeeCode || "—" },
                { label: t("payroll:employee"), value: (r) => r.employeeName || "—" },
                { label: t("payroll:report_months"), value: (r) => r.months },
              ]}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default PayrollReport;
