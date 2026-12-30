import { formatDisplayDate } from "global/helper";
import usePager from "hooks/usePager";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { fetchLoansByEmployee, showEmployeeLoans, showEmployeeLoansLoading, clearEmployeeLoans } from "store/slices/loanSlice";
import { formatAmount } from "global/helper";
import { SkeletonCards, SkeletonList } from "components/Skeleton";
import { tv } from "global/translateValue";
import { Card, Stats, Table, Badge, Progress, EmptyState, TD, TR } from "./ui";

// Real loans have no `remainingAmount`/`paidAmount`/`startDate` fields —
// derived from `emiSchedule` (empty until disbursed) and `createdAt` instead.
const paidAmountOf = (loan) => (loan.emiSchedule || []).filter((r) => r.paid).reduce((s, r) => s + (r.emiAmount || 0), 0);
// Once paid, show the date it was actually paid (e.g. by payroll) rather
// than the original due date — and just the date, not the full ISO
// timestamp the API returns.
const installmentDateOf = (inst) => {
  const d = inst.paid && inst.paidDate ? inst.paidDate : inst.dueDate;
  return d ? dayjs(d).format("DD/MM/YYYY") : "-";
};
const remainingAmountOf = (loan) => {
  const schedule = loan.emiSchedule || [];
  return schedule.length ? schedule.filter((r) => !r.paid).reduce((s, r) => s + (r.emiAmount || 0), 0) : loan.loanAmount || 0;
};

const LoansTab = ({ data }) => {
  const paginate = usePager(5, data?.id);
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const loans = useSelector(showEmployeeLoans);
  const isLoading = useSelector(showEmployeeLoansLoading);

  useEffect(() => {
    if (data?.id) dispatch(fetchLoansByEmployee(data.id));
    return () => dispatch(clearEmployeeLoans());
  }, [data?.id, dispatch]);

  const ACTIVE_STATUSES = ["Pending Manager", "Pending HR", "Pending", "Approved", "Ongoing"];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
        <SkeletonList rows={3} />
      </div>
    );
  }

  const paged = paginate(loans);

  return (
    <div className="space-y-4">
      <Stats
        items={[
          { label: t("employees:total_loans"), value: loans.length },
          { label: t("employees:active_loans"), value: loans.filter((l) => ACTIVE_STATUSES.includes(l.status)).length },
          { label: t("employees:cleared_loans"), value: loans.filter((l) => l.status === "Completed").length },
          { label: t("employees:total_remaining"), value: formatAmount(loans.reduce((s, l) => s + remainingAmountOf(l), 0)) },
        ]}
      />

      {loans.length === 0 ? (
        <EmptyState title={t("no_record_found")} />
      ) : (
        paged.rows.map((loan) => {
          const schedule = loan.emiSchedule || [];
          const paidCount = schedule.filter((i) => i.paid).length;
          const tone = ACTIVE_STATUSES.includes(loan.status) ? "amber" : loan.status === "Rejected" ? "red" : "green";
          return (
            <Card
              key={loan.id}
              title={`${t("employees:loan_amount")}: ${formatAmount(loan.loanAmount)}`}
              action={<Badge tone={tone}>{tv(loan.status)}</Badge>}
            >
              <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-[0.8125rem] text-slate-500 dark:text-white/60">
                <span>
                  {t("employees:paid_amount")}: {formatAmount(paidAmountOf(loan))} · {t("employees:remaining")}:{" "}
                  {formatAmount(remainingAmountOf(loan))}
                </span>
                <span>
                  {t("employees:installments_paid")}: {paidCount} / {schedule.length} · {t("employees:monthly_installment")}:{" "}
                  {formatAmount(loan.monthlyDeduction)} · {t("employees:tenure")}: {loan.numberOfInstallments}{" "}
                  {t("employees:months")} · {t("employees:start_date")}:{" "}
                  {loan.createdAt ? formatDisplayDate(loan.createdAt) : "-"}
                </span>
              </div>
              <Progress percent={loan.loanAmount ? (paidAmountOf(loan) / loan.loanAmount) * 100 : 0} />

              {schedule.length > 0 && (
                <Table
                  columns={[
                    "#",
                    t("employees:installment_date"),
                    { label: t("employees:installment_amount"), end: true },
                    t("employees:payment_status"),
                  ]}
                >
                  {schedule.map((inst) => (
                    <tr key={inst.installmentNo} className={TR}>
                      <td className={TD}>{inst.installmentNo}</td>
                      <td className={TD}>{installmentDateOf(inst)}</td>
                      <td className={`${TD} text-end`}>{formatAmount(inst.emiAmount)}</td>
                      <td className={TD}>
                        <Badge tone={inst.paid ? "green" : "amber"}>
                          {inst.paid ? t("employees:paid") : t("employees:pending")}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          );
        })
      )}
      {paged.pager}
    </div>
  );
};

export default LoansTab;
