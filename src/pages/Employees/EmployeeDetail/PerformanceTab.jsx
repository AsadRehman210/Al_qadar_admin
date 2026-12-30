import EmptyResult from "components/EmptyResult";
import usePager from "hooks/usePager";
import { FiInbox } from "react-icons/fi";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  fetchAppraisals,
  showAppraisals,
  showAppraisalsLoading,
} from "store/slices/performanceSlice";
import { appraisalStatusOptions } from "global/constant";
import { statusColor, ratingLabelKey, weightedScore } from "../../Performance/performanceHelpers";
import { SkeletonTable } from "components/Skeleton";
import { Card, Table, Badge, Progress, TD, TR, LINK, OUTLINE_LINK } from "./ui";

const statusTitle = (status) =>
  appraisalStatusOptions.find((o) => o.id === status)?.title || status;

const PerformanceTab = ({ data }) => {
  const paginate = usePager(10, data?.id);
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const employeeId = data?.id || data?._id;
  const history = useSelector(showAppraisals);
  const loading = useSelector(showAppraisalsLoading);

  useEffect(() => {
    if (!employeeId) return;
    dispatch(fetchAppraisals({ page: 1, limit: 50, employeeId }));
  }, [dispatch, employeeId]);

  const paged = paginate(history);

  return (
    <Card
      title={t("performance:title")}
      action={
        <Link to="/performance" className={OUTLINE_LINK}>
          {t("performance:view_in_performance")}
        </Link>
      }
    >
      {loading ? (
        <SkeletonTable rows={4} columns={5} />
      ) : history.length === 0 ? (
        <EmptyResult compact icon={FiInbox} title={t("no_record_found")} />
      ) : (
        <Table
          columns={[
            t("performance:col_appraisal_no"),
            t("performance:col_cycle"),
            t("performance:col_score"),
            t("performance:overall_rating"),
            t("performance:col_status"),
            "",
          ]}
        >
          {paged.rows.map((a) => {
            const ws = weightedScore(a.kpis);
            const rk = ratingLabelKey(a.overallRating);
            return (
              <tr key={a.id} className={TR}>
                <td className={`${TD} font-semibold whitespace-nowrap`}>{a.appraisalNo}</td>
                <td className={`${TD} whitespace-nowrap`}>
                  {a.cycle} {a.year}
                </td>
                <td className={TD}>
                  <div className="w-36">
                    <span className="font-bold">{ws ? `${ws} / 5` : t("performance:pending")}</span>
                    {ws ? <Progress percent={(Number(ws) / 5) * 100} /> : null}
                  </div>
                </td>
                <td className={TD}>{rk ? t(rk) : "—"}</td>
                <td className={TD}>
                  <Badge className={statusColor(a.status)}>{t(statusTitle(a.status))}</Badge>
                </td>
                <td className={`${TD} text-end`}>
                  <Link to={`/performance/detail/${a.id}`} className={LINK}>
                    {t("view_details")}
                  </Link>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {!loading && paged.pager}
    </Card>
  );
};

export default PerformanceTab;
