import EmptyResult from "components/EmptyResult";
import usePager from "hooks/usePager";
import { FiInbox } from "react-icons/fi";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  fetchLeavesByEmployee,
  showEmployeeLeaves,
  showEmployeeLeavesLoading,
  fetchLeaveBalance,
  showLeaveBalance,
  showLeaveBalanceLoading,
  clearEmployeeLeaves,
  clearLeaveBalance,
} from "store/slices/leaveSlice";
import { fetchLeaveTypes, showLeaveTypes } from "store/slices/leaveTypeSlice";
import { leaveStatusBadge } from "global/constant";
import { SkeletonCards, SkeletonTable } from "components/Skeleton";
import { formatCalendarDate } from "global/helper";
import { tv } from "global/translateValue";
import { Card, Table, Badge, Progress, EmptyState, TD, TR, LINK, OUTLINE_LINK, PRIMARY_LINK } from "./ui";

const LeaveTab = ({ data }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const paginate = usePager(10, data?.id);
  const history = useSelector(showEmployeeLeaves);
  const historyLoading = useSelector(showEmployeeLeavesLoading);
  const balance = useSelector(showLeaveBalance);
  const balanceLoading = useSelector(showLeaveBalanceLoading);
  const leaveTypes = useSelector(showLeaveTypes);

  useEffect(() => {
    if (data?.id) {
      dispatch(fetchLeavesByEmployee(data.id));
      dispatch(fetchLeaveBalance(data.id));
    }
    dispatch(fetchLeaveTypes());
    return () => {
      dispatch(clearEmployeeLeaves());
      dispatch(clearLeaveBalance());
    };
  }, [data?.id, dispatch]);

  const leaveTypesById = Object.fromEntries(leaveTypes.map((x) => [x.id, x.name]));

  const paged = paginate(history);

  return (
    <div className="space-y-4">
      {balanceLoading ? (
        <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
      ) : balance.length === 0 ? (
        <EmptyState title={t("no_record_found")} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {balance.map((b) => (
            <Card key={b.leaveTypeId} title={b.leaveTypeName}>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">
                {b.remaining}{" "}
                <span className="text-[0.8125rem] font-medium text-slate-500 dark:text-white/60">
                  / {b.entitled} {t("leave:remaining")}
                </span>
              </p>
              <Progress percent={b.entitled ? ((b.entitled - b.remaining) / b.entitled) * 100 : 0} />
              {b.pending > 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-300">
                  {b.pending} {t("leave:pending")}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Card
        title={t("leave:all_requests")}
        action={
          <>
            <Link to="/leave-management/balances" className={OUTLINE_LINK}>
              {t("leave:view_in_leave_management")}
            </Link>
            <Link to="/leave-management/apply" className={PRIMARY_LINK}>
              {t("leave:apply_leave")}
            </Link>
          </>
        }
      >
        {historyLoading ? (
          <SkeletonTable rows={4} columns={5} />
        ) : history.length === 0 ? (
          <EmptyResult compact icon={FiInbox} title={t("no_record_found")} />
        ) : (
          <Table
            columns={[
              t("leave:leave_type"),
              t("leave:from_date"),
              t("leave:to_date"),
              t("leave:days"),
              t("leave:status"),
              "",
            ]}
          >
            {paged.rows.map((l) => (
              <tr key={l.id} className={TR}>
                <td className={`${TD} font-semibold`}>{leaveTypesById[l.leaveTypeId] || "—"}</td>
                <td className={TD}>{formatCalendarDate(l.fromDate)}</td>
                <td className={TD}>{formatCalendarDate(l.toDate)}</td>
                <td className={TD}>{l.days}</td>
                <td className={TD}>
                  <Badge className={leaveStatusBadge[l.status]}>{tv(l.status)}</Badge>
                </td>
                <td className={`${TD} text-end`}>
                  <Link to={`/leave-management/details/${l.id}`} className={LINK}>
                    {t("view_details")}
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        )}
        {!historyLoading && paged.pager}
      </Card>
    </div>
  );
};

export default LeaveTab;
