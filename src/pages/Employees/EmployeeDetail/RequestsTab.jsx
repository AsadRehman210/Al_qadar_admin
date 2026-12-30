import EmptyResult from "components/EmptyResult";
import usePager from "hooks/usePager";
import { FiInbox } from "react-icons/fi";
import { formatDisplayDate } from "global/helper";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { requestTypeById } from "../../Requests/requestsCatalog";
import { fetchRequestsByEmployee, showRequestsByEmployee, showRequestsByEmployeeLoading, clearRequestsByEmployee } from "store/slices/requestSlice";
import { APPROVAL_STATUS_BADGE } from "global/approvalEngine";
import { SkeletonTable } from "components/Skeleton";
import { tv } from "global/translateValue";
import { Card, Table, Badge, TD, TR, LINK, PRIMARY_LINK } from "./ui";

const RequestsTab = ({ data }) => {
  const paginate = usePager(10, data?.id);
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const history = useSelector(showRequestsByEmployee);
  const isLoading = useSelector(showRequestsByEmployeeLoading);

  useEffect(() => {
    if (data?.id) dispatch(fetchRequestsByEmployee(data.id));
    return () => dispatch(clearRequestsByEmployee());
  }, [data?.id, dispatch]);

  const paged = paginate(history);

  return (
    <Card
      title={t("requests:module_title")}
      action={
        <Link to="/requests/apply" className={PRIMARY_LINK}>
          {t("requests:new_request")}
        </Link>
      }
    >
      {isLoading ? (
        <SkeletonTable rows={4} columns={5} />
      ) : history.length === 0 ? (
        <EmptyResult compact icon={FiInbox} title={t("no_record_found")} />
      ) : (
        <Table
          columns={[
            t("requests:request_no"),
            t("requests:request_type"),
            t("requests:summary"),
            t("requests:submitted_on"),
            t("requests:status"),
            "",
          ]}
        >
          {paged.rows.map((r) => (
            <tr key={r.id} className={TR}>
              <td className={`${TD} font-semibold whitespace-nowrap`}>{r.requestNumber}</td>
              <td className={TD}>{t(requestTypeById(r.type)?.name || r.type, { ns: "translation" })}</td>
              <td className={TD}>{r.summary}</td>
              <td className={TD}>{r.createdAt ? formatDisplayDate(r.createdAt) : ""}</td>
              <td className={TD}>
                <Badge className={APPROVAL_STATUS_BADGE[r.status]}>{tv(r.status)}</Badge>
              </td>
              <td className={`${TD} text-end`}>
                <Link to={`/requests/details/${r.id}`} className={LINK}>
                  {t("requests:view_details")}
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

export default RequestsTab;
