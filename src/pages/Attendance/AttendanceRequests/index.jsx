import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "react-toastify";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { FiArrowLeft, FiArrowRight, FiPlus } from "react-icons/fi";
import Button from "components/Button";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import { SkeletonCards } from "components/Skeleton";
import { erpGet, erpPatch, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { askReason } from "global/askReason";
import { checkRoleAuth, formatDisplayDate, formatTime12 } from "global/helper";
import { tv } from "global/translateValue";
import { alqadar_role_ids } from "global/alqadarRoles";
import RequestForm from "./RequestForm";

const { view_attendance_request, add_attendance_request } = alqadar_role_ids;

const PAGE_SIZE = 10;

const STATUSES = ["Pending Manager", "Pending HR", "Approved", "Rejected", "Cancelled"];

const BADGE = {
  "Pending Manager": "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  "Pending HR": "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  Approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  Rejected: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
  Cancelled: "bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300",
};

const Decision = ({ label, decision }) =>
  decision ? (
    <p className="text-xs text-slate-500 dark:text-white/50">
      {label}: {tv(decision.status)}
      {decision.byName ? ` · ${decision.byName}` : ""}
      {decision.comments ? ` · "${decision.comments}"` : ""}
    </p>
  ) : null;

const AttendanceRequests = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isRTL = i18n.dir() === "rtl";
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    const response = await erpGet(`${erpUrls.attendanceRequests}?${buildQuery({ page, limit: PAGE_SIZE, status: status?.id })}`);
    setRows(response?.success ? response.result || [] : []);
    setTotal(response?.success ? response.total_records || 0 : 0);
    setLoading(false);
  }, [page, status]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (row, action) => {
    let comments;
    if (action.endsWith("reject")) {
      comments = await askReason(t, t("attendance:request_reject_reason"));
      if (comments === null) return;
    }
    setBusyId(row.id);
    const response = await erpPatch(`${erpUrls.attendanceRequests}/${row.id}/${action}`, { comments });
    setBusyId(null);
    if (!response?.success) toast.error(response?.message);
    else toast.success(t("attendance:request_updated"));
    load();
  };

  if (!checkRoleAuth(view_attendance_request)) return null;

  const actionButton = (row, action, title, primary) => (
    <Button
      type="button"
      title={title}
      btn={primary ? "primary" : "secondary"}
      disabled={busyId === row.id}
      onClick={() => act(row, action)}
      className={`!w-auto !h-9 !px-4 !rounded-lg ${primary ? "!text-white" : ""}`}
    />
  );

  return (
    <div className="relative min-h-[60vh] space-y-6">
      <div className="flex flex-wrap items-center gap-4 dark:text-white">
        <Button
          type="button"
          onClick={() => navigate("/attendance")}
          icon={isRTL ? FiArrowRight : FiArrowLeft}
          className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md bg-white border border-slate-200 dark:bg-white/10 dark:border-white/20"
          iconClass="!text-lg"
        />
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-3xl font-bold tracking-tight">{t("attendance:requests_title")}</h1>
          <p className="text-mutedForeground">{t("attendance:requests_desc")}</p>
        </div>
        <div className="w-52">
          <SelectDropdown
            data={STATUSES.map((id) => ({ id, title: tv(id) }))}
            selected={status || { title: t("attendance:all_status") }}
            setSelected={(v) => {
              setStatus(v?.id ? v : null);
              setPage(1);
            }}
          />
        </div>
        {checkRoleAuth(add_attendance_request) && (
          <Button
            type="button"
            title={t("attendance:request_new")}
            icon={FiPlus}
            btn="primary"
            onClick={() => setAdding(true)}
            className="!w-auto !rounded-lg !h-10 !px-4 !text-white"
            iconClass="h-4 w-4 text-white"
          />
        )}
      </div>

      {adding && (
        <RequestForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            setPage(1);
            load();
          }}
        />
      )}

      {loading ? (
        <SkeletonCards count={4} columns="grid-cols-1 lg:grid-cols-2" />
      ) : rows.length === 0 ? (
        <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-white/60">
          {t("attendance:requests_none")}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {rows.map((row) => (
            <div key={row.id} className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-6 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{row.employeeName}</p>
                  <p className="text-xs text-slate-500 dark:text-white/60">
                    {row.employeeCode} · {formatDisplayDate(String(row.date).slice(0, 10))}
                  </p>
                </div>
                <span className={`inline-flex whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold ${BADGE[row.status]}`}>{tv(row.status)}</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-white/80">
                {t("attendance:check_in")}: <span dir="ltr">{formatTime12(row.checkIn, "—")}</span> · {t("attendance:check_out")}: <span dir="ltr">{formatTime12(row.checkOut, "—")}</span>
                {row.onDuty ? ` · ${t("attendance:on_duty")}` : ""}
              </p>
              <p className="text-sm text-slate-600 dark:text-white/70 break-words">{row.reason}</p>
              <Decision label={t("attendance:request_manager")} decision={row.managerDecision} />
              <Decision label={t("attendance:request_hr")} decision={row.hrDecision} />
              {(row.canManagerDecide || row.canHrDecide || row.canCancel) && (
                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
                  {row.canManagerDecide && (
                    <>
                      {actionButton(row, "manager-approve", t("attendance:request_approve_manager"), true)}
                      {actionButton(row, "manager-reject", t("attendance:request_reject"))}
                    </>
                  )}
                  {row.canHrDecide && (
                    <>
                      {actionButton(row, "hr-approve", t("attendance:request_approve_hr"), true)}
                      {actionButton(row, "hr-reject", t("attendance:request_reject"))}
                    </>
                  )}
                  {row.canCancel && actionButton(row, "cancel", t("attendance:request_cancel"))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="flex justify-end">
          <Pagination
            breakLabel="..."
            nextLabel={<FaAngleRight />}
            previousLabel={<FaAngleLeft />}
            onPageChange={(e) => setPage(e.selected + 1)}
            pageCount={Math.ceil(total / PAGE_SIZE)}
            forcePage={page - 1}
          />
        </div>
      )}
    </div>
  );
};

export default AttendanceRequests;
