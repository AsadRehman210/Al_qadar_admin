import { monthText } from "global/translateValue";
import usePager from "hooks/usePager";
import EmptyResult from "components/EmptyResult";
import { FiInbox } from "react-icons/fi";
import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { SP_STATUS_BADGE } from "global/constant";
import { fetchSpecialPayments, showSpecialPayments, showSpecialPaymentsLoading } from "store/slices/payrollBatchSlice";
import { SkeletonTable } from "components/Skeleton";
import { formatAmount } from "global/helper";
import { tenantCurrency } from "global/currency";
import { tv } from "global/translateValue";
import dayjs from "dayjs";
import { Card, Table, Badge, TD, TR, LINK, OUTLINE_LINK } from "./ui";

const SpecialPaymentsTab = ({ data }) => {
  const paginate = usePager(10, data?.id);
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const employeeId = data?.id;
  const payments = useSelector(showSpecialPayments);
  const isLoading = useSelector(showSpecialPaymentsLoading);

  useEffect(() => {
    dispatch(fetchSpecialPayments());
  }, [dispatch]);

  const history = useMemo(() => {
    return payments
      .filter((p) => p.employees?.some((e) => e.employeeId === employeeId))
      .map((p) => ({ ...p, myEntry: p.employees.find((e) => e.employeeId === employeeId) }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  }, [payments, employeeId]);

  const paged = paginate(history);

  return (
    <Card
      title={t("payroll:special_payments")}
      action={
        <Link to="/special-payments" className={OUTLINE_LINK}>
          {t("payroll:view_in_special_payments")}
        </Link>
      }
    >
      {isLoading ? (
        <SkeletonTable rows={4} columns={4} />
      ) : history.length === 0 ? (
        <EmptyResult compact icon={FiInbox} title={t("no_record_found")} />
      ) : (
        <Table
          columns={[
            t("employees:description"),
            t("employees:date"),
            { label: t("employees:amount"), end: true },
            t("payroll:status"),
            t("payment_status"),
            "",
          ]}
        >
          {paged.rows.map((p) => (
            <tr key={p.id} className={TR}>
              <td className={`${TD} font-semibold`}>{p.title}</td>
              <td className={TD}>{p.period ? monthText(`${p.period}-01`) : p.paidOn ? dayjs(p.paidOn).format("DD/MM/YYYY") : "-"}</td>
              <td className={`${TD} text-end font-bold whitespace-nowrap`}>
                {tenantCurrency()} {formatAmount(p.myEntry?.amount)}
              </td>
              <td className={TD}>
                <Badge className={SP_STATUS_BADGE[p.status]}>{tv(p.status)}</Badge>
              </td>
              <td className={TD}>
                <Badge tone={p.myEntry?.paymentStatus === "Paid" ? "green" : "amber"}>{tv(p.myEntry?.paymentStatus)}</Badge>
              </td>
              <td className={`${TD} text-end`}>
                <Link to={`/special-payments/details/${p.id}`} className={LINK}>
                  {t("view_details")}
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {!isLoading && paged.pager}
    </Card>
  );
};

export default SpecialPaymentsTab;
