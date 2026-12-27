import { formatDisplayDate } from "global/helper";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { HiOutlineCurrencyDollar } from "react-icons/hi2";

import { salaryAllowanceKeys as ALLOWANCE_KEYS, salaryDeductionKeys as DEDUCTION_KEYS } from "global/constant";
import { formatAmount } from "global/helper";
import { showSalaryLoading } from "store/slices/salarySlice";
import { SkeletonCards, SkeletonDetail } from "components/Skeleton";
import { Card, Stats, DetailList, EmptyState } from "./ui";

// `salary` is the employee's real, current /api/salary/employee/:id record —
// allowances/deductions are nested objects there (see salary-model.ts), not
// flat top-level keys, and gross_salary/net_salary are always server-computed.
const SalaryTab = ({ salary }) => {
  const { t } = useTranslation();
  const isLoading = useSelector(showSalaryLoading);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
        <SkeletonDetail fields={8} />
      </div>
    );
  }

  if (!salary) {
    return (
      <EmptyState
        icon={HiOutlineCurrencyDollar}
        title={t("employees:no_salary_record")}
        hint={t("employees:no_salary_record_hint")}
      />
    );
  }

  const basicSalary = parseFloat(salary.basic_salary) || 0;
  const totalAllowances = ALLOWANCE_KEYS.reduce(
    (sum, key) => sum + (parseFloat(salary.allowances?.[key]) || 0),
    0,
  );
  const totalDeductions = DEDUCTION_KEYS.reduce(
    (sum, key) => sum + (parseFloat(salary.deductions?.[key]) || 0),
    0,
  );
  const netSalary = salary.net_salary ?? basicSalary + totalAllowances - totalDeductions;

  const allowanceItems = [
    { key: "hra", label: t("employees:hra") },
    { key: "medical_allowance", label: t("employees:medical_allowance") },
    { key: "transport_allowance", label: t("employees:transport_allowance") },
    { key: "food_allowance", label: t("employees:food_allowance") },
    { key: "mobile_allowance", label: t("employees:mobile_allowance") },
    { key: "travel_allowance", label: t("employees:travel_allowance") },
    { key: "other_allowances", label: t("employees:other_allowances") },
  ];

  const deductionItems = [
    { key: "tax", label: t("employees:tax") },
    { key: "provident_fund", label: t("employees:provident_fund") },
    { key: "loan_deduction", label: t("employees:loan_deduction") },
    { key: "advance_salary", label: t("employees:advance_salary") },
    { key: "insurance_deduction", label: t("employees:insurance_deduction") },
    { key: "other_deductions", label: t("employees:other_deductions") },
  ];

  const fmtDate = (d) => (d ? formatDisplayDate(d) : "-");

  // Every head is listed, zero or not.
  const amountRows = (items, group) =>
    items.map(({ key, label }) => ({ label, value: formatAmount(salary[group]?.[key]), ltr: true }));

  const bankRows = [
    { label: t("employees:bank_name"), value: salary.bank_name },
    { label: t("employees:branch_name"), value: salary.branch_name },
    { label: t("employees:branch_code"), value: salary.branch_code },
    { label: t("employees:account_no"), value: salary.account_no, ltr: true },
    { label: t("employees:ifsc"), value: salary.ifsc, ltr: true },
    { label: t("employees:salary_effective_from"), value: fmtDate(salary.effective_from) },
    { label: t("employees:salary_effective_to"), value: fmtDate(salary.effective_to) },
  ];

  return (
    <div className="space-y-4">
      <Stats
        items={[
          { label: t("employees:basic_salary"), value: formatAmount(basicSalary) },
          { label: `${t("employees:total")} ${t("employees:allowances")}`, value: `+${formatAmount(totalAllowances)}` },
          {
            label: `${t("employees:total")} ${t("employees:deductions")}`,
            value: `${totalDeductions > 0 ? "-" : ""}${formatAmount(totalDeductions)}`,
          },
          { label: t("employees:net_salary"), value: formatAmount(netSalary) },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <Card title={t("employees:allowances")}>
          <DetailList rows={amountRows(allowanceItems, "allowances")} />
        </Card>
        <Card title={t("employees:deductions")}>
          <DetailList rows={amountRows(deductionItems, "deductions")} />
        </Card>
        <Card title={t("employees:bank_payment_details")}>
          <DetailList rows={bankRows} />
          {salary.salary_notes && (
            <div className="pt-3 text-sm">
              <p className="text-slate-500 dark:text-white/60">{t("employees:notes")}</p>
              <p className="text-slate-900 dark:text-white mt-0.5">{salary.salary_notes}</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default SalaryTab;
