import { formatTime12 } from "global/helper";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { defaultWeeklySchedule } from "global/helper";
import {
  weekdayLabelKeys as DAY_LABEL_KEY,
  employeeStatusOptions,
  employeeStatusBadge,
  employmentTypeOptions,
} from "global/constant";
import AuditMeta from "components/AuditMeta";
import { Card, DetailList, Badge } from "./ui";

const OfficialDetailsTab = ({ data }) => {
  const { t } = useTranslation();

  const statusTitle = employeeStatusOptions.find((s) => s.id === data?.status)?.title;
  const statusLabel = statusTitle ? t(statusTitle) : data?.status;
  const employmentTitle = employmentTypeOptions.find((o) => o.id === data?.employment_type)?.title;
  const LIFECYCLE_DATE_FIELD = {
    probation: { label: t("employees:probation_end"), value: data?.probation_end },
    resigned: { label: t("employees:resignation_date"), value: data?.resignation_date },
    retired: { label: t("employees:retirement_date"), value: data?.retirement_date },
    terminated: { label: t("employees:termination_date"), value: data?.termination_date },
    absconding: { label: t("employees:last_seen_date"), value: data?.last_seen_date },
  };
  const lifecycleDate = LIFECYCLE_DATE_FIELD[data?.status];

  const weeklySchedule = data?.weekly_schedule?.length
    ? data.weekly_schedule
    : defaultWeeklySchedule;

  // weeklyScheduleHistory is append-only: [...older entries, currentEntry].
  // The entry right before the last one is the most recent PAST schedule —
  // that's the "previous" schedule to contrast against the current one.
  const history = data?.weeklyScheduleHistory || [];
  const currentEntry = history.length ? history[history.length - 1] : null;
  const previousEntry = history.length >= 2 ? history[history.length - 2] : null;
  const previousUntil = currentEntry?.effectiveFrom
    ? dayjs(currentEntry.effectiveFrom).subtract(1, "day")
    : null;

  const renderScheduleGrid = (schedule, muted = false) => (
    <div className={`grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 ${muted ? "opacity-60" : ""}`}>
      {schedule.map((d) => (
        <div
          key={d.day}
          className={`rounded-xl border p-3 text-center ${
            d.isWorking
              ? "border-teal-500/20 bg-teal-50/60 dark:bg-teal-500/10"
              : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5"
        }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-white/60">
            {t(DAY_LABEL_KEY[d.day])}
          </p>
          {d.isWorking ? (
            <p dir="ltr" className="text-sm font-medium text-teal-700 dark:text-teal-300 mt-1">
              {formatTime12(d.start)}–{formatTime12(d.end)}
            </p>
          ) : (
            <p className="text-sm text-slate-400 dark:text-white/40 mt-1">
              {t("employees:day_off")}
            </p>
          )}
        </div>
      ))}
    </div>
  );

  const minutesOf = (time) => {
    const [hours, minutes] = String(time || "").split(":").map(Number);
    return hours * 60 + (minutes || 0);
  };
  const workingDays = weeklySchedule.filter((d) => d.isWorking);
  const weeklyHours =
    Math.round((workingDays.reduce((sum, d) => sum + Math.max(0, minutesOf(d.end) - minutesOf(d.start) || 0), 0) / 60) * 10) / 10;

  const jobRows = [
    { label: t("employees:employee_id"), value: data?.employee_id },
    { label: t("employees:department"), value: data?.department },
    { label: t("employees:role"), value: data?.role },
    { label: t("employees:manager"), value: data?.manager },
    { label: t("employees:work_location"), value: data?.work_location },
  ];
  const employmentRows = [
    { label: t("status"), value: <Badge className={employeeStatusBadge[data?.status]}>{statusLabel || "-"}</Badge> },
    { label: t("employees:employment_type"), value: employmentTitle ? t(employmentTitle) : data?.employment_type },
    ...(lifecycleDate ? [lifecycleDate] : []),
    { label: t("employees:joining_date"), value: data?.joining_date },
    { label: t("employees:biometric_id"), value: data?.biometricId },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title={t("employees:work_information")}>
          <DetailList rows={jobRows} />
        </Card>
        <Card title={t("employees:status_schedule")}>
          <DetailList rows={employmentRows} />
          <div className="pt-3">
            <AuditMeta record={data} />
          </div>
        </Card>
      </div>

      <Card
        title={t("employees:weekly_schedule")}
        action={
          <span className="text-sm text-slate-500 dark:text-white/60">
            {t("employees:schedule_summary", { days: workingDays.length, hours: weeklyHours })}
          </span>
        }
      >
        {previousEntry && (
          <p className="text-xs font-semibold text-slate-500 dark:text-white/50 uppercase tracking-wide mb-2">
            {t("employees:current_schedule")}
            {currentEntry?.effectiveFrom && (
              <> · {t("employees:effective_from")} {dayjs(currentEntry.effectiveFrom).format("DD/MM/YYYY")}</>
            )}
          </p>
        )}
        {renderScheduleGrid(weeklySchedule)}

        {previousEntry && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10">
            <p className="text-xs font-semibold text-slate-400 dark:text-white/40 uppercase tracking-wide mb-2">
              {t("employees:previous_schedule")}
              {" · "}
              {dayjs(previousEntry.effectiveFrom).format("DD/MM/YYYY")}
              {previousUntil && <> – {previousUntil.format("DD/MM/YYYY")}</>}
            </p>
            {renderScheduleGrid(previousEntry.schedule, true)}
          </div>
        )}
      </Card>
    </div>
  );
};

export default OfficialDetailsTab;
