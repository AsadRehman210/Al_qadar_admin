import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import useAttendanceReview from "./useAttendanceReview";

const { view_attendance } = alqadar_role_ids;

/** Shown while preparing a payroll run. It warns; it does not stop the run. */
const ReviewNotice = ({ month }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const review = useAttendanceReview(month, checkRoleAuth(view_attendance));
  if (!review?.totals.employees) return null;

  const { totals } = review;
  return (
    <div className="rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300 flex flex-wrap items-center gap-3">
      <p className="flex-1 min-w-[220px]">
        {t("attendance:review_notice", {
          employees: totals.employees,
          waiting: totals.pendingRequests + totals.pendingLeaves + totals.incomplete,
          deducted: totals.noRecord + totals.absent,
        })}
      </p>
      <button type="button" onClick={() => navigate(`/attendance/review?month=${month}`)} className="font-semibold underline">
        {t("attendance:review_open")}
      </button>
    </div>
  );
};

export default ReviewNotice;
