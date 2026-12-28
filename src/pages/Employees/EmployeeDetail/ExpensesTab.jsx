import { useEffect, useState } from "react";
import { tv } from "global/translateValue";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { Receipt } from "lucide-react";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import { rows } from "global/constant";
import { formatAmount } from "global/helper";
import { EXPENSE_STATUS } from "global/constant";
import { fetchExpensesByEmployee, showEmployeeExpenses, showEmployeeExpensesLoading, clearEmployeeExpenses } from "store/slices/expenseSlice";
import { SkeletonCards, SkeletonTable } from "components/Skeleton";
import { Card, Stats, Table, Badge, DetailList, EmptyState, TD, TR, LINK } from "./ui";

const ExpensesTab = ({ data }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [page, setPage] = useState(1);
  const [selRows, setSelRows] = useState(rows[0]);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const employeeExpenses = useSelector(showEmployeeExpenses);
  const isLoading = useSelector(showEmployeeExpensesLoading);

  useEffect(() => {
    if (data?._id) dispatch(fetchExpensesByEmployee(data._id));
    return () => dispatch(clearEmployeeExpenses());
  }, [data?._id, dispatch]);

  const fullList = employeeExpenses || [];
  const totalPages = Math.ceil(fullList.length / selRows?.id) || 1;
  const startIndex = (page - 1) * selRows?.id;
  const paginatedList = fullList.slice(startIndex, startIndex + selRows?.id);

  const handlePageClick = (event) => setPage(event.selected + 1);

  // Dates come back from the API as full ISO timestamps — show just the date.
  const fmtDate = (d) => (d ? dayjs(d).format("DD/MM/YYYY") : "-");

  const totalAmount = fullList.reduce((s, e) => s + (e.amount || 0), 0);
  const approvedAmount = fullList
    .filter((e) => e.approvalStatus === EXPENSE_STATUS.APPROVED)
    .reduce((s, e) => s + (e.amount || 0), 0);
  const pendingAmount = fullList
    .filter((e) => [EXPENSE_STATUS.PENDING_MANAGER, EXPENSE_STATUS.PENDING_HR].includes(e.approvalStatus))
    .reduce((s, e) => s + (e.amount || 0), 0);

  const statusTone = (status) =>
    status === EXPENSE_STATUS.APPROVED ? "green" : status === EXPENSE_STATUS.REJECTED ? "red" : "amber";
  const typeLabel = (type) => (type ? t(`expenses:${type}`) : "-");

  if (isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
        <SkeletonTable rows={5} columns={6} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Stats
        items={[
          { label: t("employees:total_expenses"), value: fullList.length },
          { label: t("employees:total_amount"), value: formatAmount(totalAmount) },
          { label: t("employees:approved"), value: formatAmount(approvedAmount) },
          { label: t("employees:pending"), value: formatAmount(pendingAmount) },
        ]}
      />

      {fullList.length === 0 ? (
        <EmptyState title={t("no_record_found")} />
      ) : (
        <Card title={t("employees:expenses")}>
          <Table
            columns={[
              t("employees:date"),
              t("employees:description"),
              t("employees:category"),
              t("employees:payment_method"),
              { label: t("employees:amount"), end: true },
              t("employees:status"),
              t("employees:reimbursement"),
            ]}
          >
            {paginatedList.map((exp) => (
              <tr
                key={exp.id}
                onClick={() => setSelectedExpense(selectedExpense?.id === exp.id ? null : exp)}
                className={`${TR} cursor-pointer hover:bg-teal-50/60 dark:hover:bg-teal-500/10`}
              >
                <td className={`${TD} whitespace-nowrap`}>{fmtDate(exp.expenseDate)}</td>
                <td className={TD}>
                  <button type="button" className={`${LINK} !text-slate-900 dark:!text-white text-start`}>
                    {exp.description || "-"}
                  </button>
                  {exp.notes && <p className="text-xs text-slate-500 dark:text-white/50">{exp.notes}</p>}
                </td>
                <td className={TD}>{typeLabel(exp.expenseType)}</td>
                <td className={TD}>{tv(exp.paymentMethod) || "-"}</td>
                <td className={`${TD} text-end font-bold whitespace-nowrap`}>
                  {formatAmount(exp.amount)} {exp.currency}
                </td>
                <td className={TD}>
                  <Badge tone={statusTone(exp.approvalStatus)}>{tv(exp.approvalStatus)}</Badge>
                </td>
                <td className={TD}>
                  {exp.paymentStatus === "Reimbursed" ? (
                    <Badge tone="green">{t("employees:paid_back")}</Badge>
                  ) : exp.approvalStatus === EXPENSE_STATUS.APPROVED ? (
                    <Badge tone="amber">{t("employees:not_paid_back")}</Badge>
                  ) : (
                    "-"
                  )}
                </td>
              </tr>
            ))}
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-white/10">
            <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-white/70">
              <SelectDropdown
                data={rows}
                selected={selRows}
                setSelected={(newVal) => {
                  setSelRows(newVal);
                  setPage(1);
                }}
                hideClear
                classes="!h-10 !rounded-lg"
              />
              <span className="whitespace-nowrap">{t("per_page")}</span>
            </div>
            <Pagination
              breakLabel="..."
              nextLabel={<FaAngleRight />}
              previousLabel={<FaAngleLeft />}
              onPageChange={handlePageClick}
              pageRangeDisplayed={3}
              marginPagesDisplayed={1}
              pageCount={totalPages}
              forcePage={page - 1}
              renderOnZeroPageCount={null}
              containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
            />
          </div>
        </Card>
      )}

      {selectedExpense && (
        <Card
          title={
            <span className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-teal-500" />
              {t("employees:expense_details")}
            </span>
          }
          action={
            <button type="button" onClick={() => setSelectedExpense(null)} className={LINK}>
              {t("employees:close")}
            </button>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
            <DetailList
              rows={[
                { label: t("employees:date"), value: fmtDate(selectedExpense.expenseDate) },
                { label: t("employees:description"), value: selectedExpense.description },
                { label: t("employees:category"), value: typeLabel(selectedExpense.expenseType) },
                { label: t("employees:amount"), value: `${formatAmount(selectedExpense.amount)} ${selectedExpense.currency}`, ltr: true },
                { label: t("employees:payment_method"), value: tv(selectedExpense.paymentMethod) },
              ]}
            />
            <DetailList
              rows={[
                { label: t("employees:status"), value: tv(selectedExpense.approvalStatus) },
                { label: t("expenses:payment_status"), value: tv(selectedExpense.paymentStatus) },
                { label: t("employees:approved_by"), value: selectedExpense.approvedBy },
                { label: t("employees:approved_date"), value: fmtDate(selectedExpense.approvalDate) },
                { label: t("employees:notes"), value: selectedExpense.notes },
              ]}
            />
          </div>
        </Card>
      )}
    </div>
  );
};

export default ExpensesTab;
