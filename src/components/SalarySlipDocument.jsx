import { forwardRef } from "react";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { formatDisplayDate, formatAmount, tenantDisplayName } from "global/helper";
import { showUserData } from "store/slices/uniqueSlice";
import { tenantCurrency } from "global/currency";
import { slipEarnings, slipDeductions, amountInWords } from "global/payslip";

// "December 2026" in the portal's language, with Latin digits like the rest of the slip.
export const formatMonth = (month, language) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString(["ar", "ur"].includes(language) ? `${language}-u-nu-latn` : "en-US", { month: "long", year: "numeric" });

/**
 * The printable salary slip for one payroll line — shared by the Salary
 * module and the Employee page. The company block comes from the signed-in
 * tenant (name, logo, address, phone, email); amounts are in the tenant's
 * currency; every component of the line is listed, so the columns add up
 * to the gross, deductions and net shown. A slip of a run that is not paid
 * yet is marked as not final.
 */
const SalarySlipDocument = forwardRef(({ line, month, runNumber, runStatus, employee }, ref) => {
  const { t, i18n } = useTranslation();
  const userData = useSelector(showUserData);
  const tenant = userData?.tenant || {};
  const currency = tenantCurrency();
  const companyName = tenantDisplayName(userData);
  const address = [tenant.address, tenant.city, tenant.country].filter(Boolean).join(", ");
  const contact = [tenant.phone, tenant.email].filter(Boolean).join(" • ");
  const monthLabel = month ? formatMonth(month, i18n.language) : "-";
  const earnings = slipEarnings(line || {});
  const deductions = slipDeductions(line || {});
  const rows = Math.max(earnings.length, deductions.length, 1);
  const notFinal = runStatus && runStatus !== "Paid";

  const info = [
    [t("payroll:employee_name"), employee?.name || "-"],
    [t("payroll:department"), employee?.department || line?.departmentName || "-"],
    [t("payroll:employee_id"), employee?.code || "-"],
    [t("payroll:slip_bank_account"), [line?.bankName, line?.bankAccountNo].filter(Boolean).join(" — ") || "-"],
    [t("payroll:designation"), employee?.designation || "-"],
    [t("payroll:slip_join_date"), formatDisplayDate(employee?.joiningDate, "-")],
  ];

  return (
    <div ref={ref} className="salary-slip-content relative w-[210mm] max-w-full mx-auto bg-white text-slate-800 font-sans text-[11px]">
      {notFinal && (
        <div className="mb-2 rounded border border-amber-300 bg-amber-50 px-3 py-1.5 text-[10px] font-semibold text-amber-800">
          {t("payroll:slip_not_final", { status: runStatus })}
        </div>
      )}
      <div className="border border-slate-300 rounded-lg overflow-hidden">
        <div className="flex justify-between items-start p-4 pb-3 border-b border-slate-200">
          <div className="flex items-start gap-2">
            {tenant.logoUrl && <img src={tenant.logoUrl} alt="" crossOrigin="anonymous" className="h-9 w-9 rounded object-contain" />}
            <div>
              <p className="text-sm font-semibold text-slate-900">{companyName || "—"}</p>
              {address && <p className="text-[10px] text-slate-500 leading-relaxed"><bdi>{address}</bdi></p>}
              {contact && <p className="text-[10px] text-slate-500 mt-0.5"><bdi dir="ltr">{contact}</bdi></p>}
            </div>
          </div>
          <div className="text-right">
            <h1 className="text-base font-bold text-slate-900 uppercase tracking-wide">{t("payroll:payslip")}</h1>
            <p className="text-[10px] text-slate-600 mt-0.5">{t("payroll:slip_pay_period")}: {monthLabel}</p>
            {runNumber && <p className="text-[10px] text-slate-500 mt-0.5">{t("payroll:slip_run")}: {runNumber}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1 p-4 pb-3">
          {info.map(([label, value]) => (
            <p key={label} className="text-[10px]">
              <span className="font-semibold text-slate-900">{label}:</span> <span className="text-slate-700">{value}</span>
            </p>
          ))}
        </div>

        <div className="px-4 pb-3">
          <div className="grid grid-cols-4 border-b border-slate-300">
            <div className="py-2 px-2 font-semibold text-slate-900 text-[10px]">{t("payroll:earnings")}</div>
            <div className="py-2 px-2 font-semibold text-slate-900 text-[10px] text-right">{t("payroll:slip_amount", { currency })}</div>
            <div className="py-2 px-2 font-semibold text-slate-900 text-[10px]">{t("payroll:deductions")}</div>
            <div className="py-2 px-2 font-semibold text-slate-900 text-[10px] text-right">{t("payroll:slip_amount", { currency })}</div>
          </div>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="grid grid-cols-4 border-b border-slate-100">
              <div className="py-1.5 px-2 text-slate-700 text-[10px]">{earnings[i] ? t(earnings[i].label) : ""}</div>
              <div className="py-1.5 px-2 text-slate-900 text-[10px] text-right font-medium">{earnings[i] ? formatAmount(earnings[i].value) : ""}</div>
              <div className="py-1.5 px-2 text-slate-700 text-[10px]">
                {deductions[i] ? t(deductions[i].label) : ""}
                {deductions[i]?.key === "attendanceDeduction" && (line?.absentDays || line?.unpaidLeaveDays || line?.halfDays)
                  ? ` (${[line.absentDays ? `${line.absentDays} ${t("payroll:absent_short", "absent")}` : null, line.unpaidLeaveDays ? `${line.unpaidLeaveDays} ${t("payroll:unpaid_leave_short", "unpaid lv")}` : null, line.halfDays ? `${line.halfDays} ${t("payroll:half_day_short", "half")}` : null].filter(Boolean).join(", ")})`
                  : ""}
                {deductions[i]?.key === "lateDeduction" && line?.lateMinutes ? ` (${line.lateMinutes} min)` : ""}
              </div>
              <div className="py-1.5 px-2 text-slate-900 text-[10px] text-right font-medium">{deductions[i] ? formatAmount(deductions[i].value) : ""}</div>
            </div>
          ))}
          <div className="grid grid-cols-4 border-t border-slate-300 bg-slate-50/50">
            <div className="py-2 px-2 font-semibold text-slate-900 text-[10px]">{t("payroll:gross_earnings")}</div>
            <div className="py-2 px-2 font-semibold text-slate-900 text-[10px] text-right">{formatAmount((line?.grossEarnings || 0) + (line?.advanceGiven || 0))}</div>
            <div className="py-2 px-2 font-semibold text-slate-900 text-[10px]">{t("payroll:total_deductions")}</div>
            <div className="py-2 px-2 font-semibold text-slate-900 text-[10px] text-right">{formatAmount(line?.totalDeductions)}</div>
          </div>
        </div>

        <div className="mx-4 mb-3 p-3 bg-slate-100 rounded border border-slate-200">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-900 text-[10px]">{t("payroll:net_pay")}</span>
            <span className="font-bold text-sm text-slate-900">{currency} {formatAmount(line?.netPay)}</span>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 space-y-1">
          <p className="text-[10px] font-semibold text-slate-900">
            {t("payroll:slip_in_words")}: {amountInWords(line?.netPay, currency)}.
          </p>
          <p className="text-[9px] text-slate-500 italic text-center pt-1">*{t("payroll:computer_generated")}</p>
        </div>
      </div>
    </div>
  );
});

SalarySlipDocument.displayName = "SalarySlipDocument";

export default SalarySlipDocument;
