import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import Button from "components/Button";
import FormInput from "components/FormInput";
import Pagination from "components/Pagination";
import { SkeletonCards } from "components/Skeleton";
import { checkRoleAuth, formatDisplayDate } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import useAttendanceReview from "./useAttendanceReview";

const { view_attendance, add_attendance, edit_attendance } = alqadar_role_ids;

const PAGE_SIZE = 10;

const lastMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const TONES = {
  waiting: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  deducted: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
};

const Days = ({ label, items, tone, onOpen }) =>
  items.length ? (
    <div>
      <p className="text-xs font-semibold text-slate-500 dark:text-white/60 mb-1.5">
        {label} ({items.length})
      </p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            disabled={!onOpen}
            onClick={() => onOpen(item)}
            className={`text-xs px-2.5 py-1 rounded-full ${TONES[tone]} ${onOpen ? "hover:underline" : ""}`}
          >
            {item.text}
          </button>
        ))}
      </div>
    </div>
  ) : null;

const AttendanceReview = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isRTL = i18n.dir() === "rtl";
  const [params, setParams] = useSearchParams();
  const month = params.get("month") || lastMonth();
  const [page, setPage] = useState(1);
  const review = useAttendanceReview(month);

  if (!checkRoleAuth(view_attendance)) return null;

  const rows = review?.rows || [];
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const date = (value) => ({ key: value, text: formatDisplayDate(value), date: value });
  const record = (entry) => ({ ...date(entry.date), key: entry.id, id: entry.id });
  const openRecord = checkRoleAuth(edit_attendance) ? (item) => navigate(`/attendance/edit/${item.id}`) : null;

  const totals = review
    ? [
        ["review_pending_requests", review.totals.pendingRequests],
        ["review_pending_leaves", review.totals.pendingLeaves],
        ["review_incomplete", review.totals.incomplete],
        ["review_no_record", review.totals.noRecord],
        ["review_absent", review.totals.absent],
      ]
    : [];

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
          <h1 className="text-3xl font-bold tracking-tight">{t("attendance:review_title")}</h1>
          <p className="text-mutedForeground">{t("attendance:review_desc")}</p>
        </div>
        <div className="w-48">
          <FormInput
            type="month"
            value={month}
            onValueChange={(v) => {
              if (!v) return;
              setParams({ month: v });
              setPage(1);
            }}
          />
        </div>
      </div>

      {!review ? (
        <SkeletonCards count={4} columns="grid-cols-1 lg:grid-cols-2" />
      ) : (
        <>
          <p className="text-sm text-slate-500 dark:text-white/60">
            {review.through ? t("attendance:review_through", { date: formatDisplayDate(review.through) }) : t("attendance:review_not_started")}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {totals.map(([label, count]) => (
              <div key={label} className="rounded-2xl p-4 bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20">
                <p className="text-xs text-slate-500 dark:text-white/60">{t(`attendance:${label}`)}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{count}</p>
              </div>
            ))}
          </div>

          {rows.length === 0 && (
            <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-white/60">
              {t("attendance:review_clear")}
            </div>
          )}

          {shown.map((row) => (
            <div key={row.employeeId} className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-6 space-y-3">
              <p className="font-bold text-slate-900 dark:text-white">
                {row.employeeName} <span className="text-xs font-normal text-slate-500 dark:text-white/60">{row.employeeCode}</span>
              </p>
              <Days
                label={t("attendance:review_pending_requests")}
                tone="waiting"
                items={row.pendingRequests.map(date)}
                onOpen={() => navigate("/attendance/requests")}
              />
              <Days
                label={t("attendance:review_pending_leaves")}
                tone="waiting"
                items={row.pendingLeaves.map((leave) => ({
                  key: leave.id,
                  id: leave.id,
                  text: `${formatDisplayDate(leave.from)} → ${formatDisplayDate(leave.to)}`,
                }))}
                onOpen={(item) => navigate(`/leave-management/details/${item.id}`)}
              />
              <Days label={t("attendance:review_incomplete")} tone="waiting" items={row.incomplete.map(record)} onOpen={openRecord} />
              <Days
                label={t("attendance:review_no_record")}
                tone="deducted"
                items={row.noRecord.map(date)}
                onOpen={checkRoleAuth(add_attendance) ? (item) => navigate(`/attendance/add?employee=${row.employeeId}&date=${item.date}`) : null}
              />
              <Days label={t("attendance:review_absent")} tone="deducted" items={row.absent.map(record)} onOpen={openRecord} />
            </div>
          ))}

          {rows.length > PAGE_SIZE && (
            <div className="flex justify-end">
              <Pagination
                breakLabel="..."
                nextLabel={<FaAngleRight />}
                previousLabel={<FaAngleLeft />}
                onPageChange={(e) => setPage(e.selected + 1)}
                pageCount={Math.ceil(rows.length / PAGE_SIZE)}
                forcePage={page - 1}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AttendanceReview;
