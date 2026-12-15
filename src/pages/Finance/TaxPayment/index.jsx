import { localTodayIso } from "global/today";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { checkRoleAuth, formatAmount } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { fetchVatSummary, showVatSummary, showVatSummaryLoading } from "store/slices/financeSlice";
import { SkeletonDetail } from "components/Skeleton";
import FinancePage from "../FinancePage";
import FormInput from "components/FormInput";
import VatSettlementPanel from "./VatSettlementPanel";

const { view_finance_vat } = alqadar_role_ids;


// Collected tax (Output VAT, from Sales) minus recoverable tax (Input VAT,
// from Purchases) for a date range — read live off the Ledger's VAT
// Payable/Receivable accounts (see getVatSummary in reports-service.ts), the
// exact same figures the Recoverable Tax / Collected Tax modules total up
// per-invoice. Never a separate manual calculation.
const TaxPayment = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  const today = localTodayIso();
  const firstOfMonth = today.slice(0, 7) + "-01";
  const [fromDate, setFromDate] = useState(firstOfMonth);
  const [toDate, setToDate] = useState(today);

  const vatSummary = useSelector(showVatSummary);
  const vatSummaryLoading = useSelector(showVatSummaryLoading);

  useEffect(() => {
    dispatch(fetchVatSummary({ fromDate, toDate }));
  }, [dispatch, fromDate, toDate]);

  return (
    <FinancePage title={t("finance:tax_payment_title")} description={t("finance:tax_payment_desc")}>
      {checkRoleAuth(view_finance_vat) && (
        <>
          <div className="flex flex-wrap gap-4 items-end mb-6 bg-slate-50 dark:bg-white/5 rounded-2xl p-4 border border-slate-200 dark:border-white/10">
            <FormInput
              label={t("finance:from_date")}
              labelClass="!text-xs font-medium text-slate-500"
              name="fromDate"
              type="date"
              value={fromDate}
              onValueChange={setFromDate}
              wrapperClass="min-w-[160px]"
              inputClass="!h-10 !rounded-lg"
            />
            <FormInput
              label={t("finance:to_date")}
              labelClass="!text-xs font-medium text-slate-500"
              name="toDate"
              type="date"
              value={toDate}
              onValueChange={setToDate}
              wrapperClass="min-w-[160px]"
              inputClass="!h-10 !rounded-lg"
            />
          </div>

          {vatSummaryLoading ? (
            <SkeletonDetail fields={3} />
          ) : (
            <dl className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-white/10 p-4">
                <dt className="text-sm text-mutedForeground">{t("finance:vat_output")}</dt>
                <dd className="text-2xl font-bold tabular-nums mt-1 text-emerald-700 dark:text-emerald-300">{formatAmount(vatSummary.outputVat)}</dd>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-white/10 p-4">
                <dt className="text-sm text-mutedForeground">{t("finance:vat_input")}</dt>
                <dd className="text-2xl font-bold tabular-nums mt-1 text-blue-700 dark:text-blue-300">{formatAmount(vatSummary.inputVat)}</dd>
              </div>
              <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/50 dark:bg-amber-500/10 p-4">
                <dt className="text-sm text-mutedForeground">{t("finance:vat_net")}</dt>
                <dd className={`text-2xl font-bold tabular-nums mt-1 ${vatSummary.netVat >= 0 ? "text-red-600" : "text-emerald-600"}`}>{formatAmount(vatSummary.netVat)}</dd>
              </div>
            </dl>
          )}
          {/* Settlement journals are left out of the figures above, so a
              settled period still shows what was collected and paid. */}
          {(vatSummary.outstandingOutput || vatSummary.outstandingInput) ? (
            <p className="mt-3 text-xs text-slate-500">
              {t("finance:vat_outstanding_note", {
                output: formatAmount(vatSummary.outstandingOutput),
                input: formatAmount(vatSummary.outstandingInput),
                date: toDate,
              })}
            </p>
          ) : null}
        </>
      )}
      <VatSettlementPanel onChanged={() => dispatch(fetchVatSummary({ fromDate, toDate }))} />
    </FinancePage>
  );
};

export default TaxPayment;
