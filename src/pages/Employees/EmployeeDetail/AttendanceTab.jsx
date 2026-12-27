import { formatTime12 } from "global/helper";
import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import Calendar from "react-calendar";
import dayjs from "dayjs";
import "react-calendar/dist/Calendar.css";
import "./AttendanceTab.css";
import { buildEmployeeAttendanceMap, getEmployeeSchedule, getScheduleForDate } from "./attendanceResolver";
import { fetchAttendance, showAttendanceList, showAttendanceLoading } from "store/slices/attendanceSlice";
import { fetchLeavesByEmployee, showEmployeeLeaves, showEmployeeLeavesLoading, clearEmployeeLeaves } from "store/slices/leaveSlice";
import { fetchHolidays, showHolidays, showHolidaysLoading } from "store/slices/holidaySlice";
import { SkeletonChart } from "components/Skeleton";
import { weekdayLabelKeys } from "global/constant";
import { WEEKLY_DAY_KEYS } from "../../Attendance/attendancePolicyStorage";
import { Card, Stats } from "./ui";

const STATUS_CONFIG = {
  present: {
    labelKey: "employees:attendance_present",
    className: "attendance-present",
    dot: "attendance-legend-present",
  },
  leave: {
    labelKey: "employees:attendance_leave",
    className: "attendance-leave",
    dot: "attendance-legend-leave",
  },
  absent: {
    labelKey: "employees:attendance_absent",
    className: "attendance-absent",
    dot: "attendance-legend-absent",
  },
  holiday: {
    labelKey: "employees:attendance_holiday",
    className: "attendance-holiday",
    dot: "attendance-legend-holiday",
  },
  half_day: {
    labelKey: "employees:attendance_half_day",
    className: "attendance-half_day",
    dot: "attendance-legend-half-day",
  },
  incomplete: {
    labelKey: "attendance:incomplete",
    className: "attendance-incomplete",
    dot: "attendance-legend-incomplete",
  },
  off: {
    labelKey: "employees:day_off",
    className: "attendance-off",
    dot: "attendance-legend-off",
  },
};

const AttendanceTab = ({ data }) => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const [viewMode, setViewMode] = useState("monthly"); // monthly | yearly
  const [activeDate, setActiveDate] = useState(new Date());

  const schedule = useMemo(() => getEmployeeSchedule(data), [data]);

  const attendanceRecords = useSelector(showAttendanceList);
  const leaves = useSelector(showEmployeeLeaves);
  const holidays = useSelector(showHolidays);
  const attendanceLoading = useSelector(showAttendanceLoading);
  const leavesLoading = useSelector(showEmployeeLeavesLoading);
  const holidaysLoading = useSelector(showHolidaysLoading);
  const isLoading = attendanceLoading || leavesLoading || holidaysLoading;

  const year = activeDate.getFullYear();
  useEffect(() => {
    if (!data?.id) return;
    dispatch(fetchAttendance({ employeeId: data.id, startDate: `${year}-01-01`, endDate: `${year}-12-31` }));
    dispatch(fetchLeavesByEmployee(data.id));
    dispatch(fetchHolidays());
    return () => dispatch(clearEmployeeLeaves());
  }, [data?.id, year, dispatch]);

  const monthlyMap = useMemo(
    () => buildEmployeeAttendanceMap(data, activeDate, holidays, leaves, attendanceRecords),
    [data, activeDate, holidays, leaves, attendanceRecords],
  );

  const yearMap = useMemo(() => {
    let merged = {};
    for (let m = 0; m < 12; m++) {
      merged = {
        ...merged,
        ...buildEmployeeAttendanceMap(data, new Date(year, m, 1), holidays, leaves, attendanceRecords),
      };
    }
    return merged;
  }, [data, year, holidays, leaves, attendanceRecords]);

  const todayStr = dayjs().format("YYYY-MM-DD");

  // The map marks weekly-off days as "holiday" too; show those as days off.
  const statusOf = (dateStr, map) => {
    const status = map[dateStr];
    if (status !== "holiday") return status;
    const weekday = WEEKLY_DAY_KEYS[(dayjs(dateStr).day() + 6) % 7];
    const day = getScheduleForDate(data, dateStr).find((d) => d.day === weekday);
    return day && !day.isWorking ? "off" : status;
  };

  const activeMap = viewMode === "yearly" ? yearMap : monthlyMap;

  // Totals for what is on screen: the month, or the whole year.
  const counts = {};
  Object.keys(activeMap).forEach((dateStr) => {
    const status = statusOf(dateStr, activeMap);
    counts[status] = (counts[status] || 0) + 1;
  });

  const getTileClassName = ({ date, view }) => {
    if (view !== "month") return null;
    const dateStr = dayjs(date).format("YYYY-MM-DD");
    const status = statusOf(dateStr, activeMap);
    // A real status (a scheduled holiday, weekly-off, or actual attendance)
    // always wins over the plain "future" grayout — a holiday added for next
    // week must still show as a holiday, not get hidden behind a generic
    // "hasn't happened yet" style just because its date hasn't arrived.
    if (status && STATUS_CONFIG[status]) return STATUS_CONFIG[status].className;
    if (dateStr > todayStr) return "attendance-future";
    return null;
  };

  const getTileContent = ({ date, view }) => {
    if (view !== "month") return null;
    const config = STATUS_CONFIG[statusOf(dayjs(date).format("YYYY-MM-DD"), activeMap)];
    return config ? <span className="attendance-tile-label">{t(config.labelKey)}</span> : null;
  };

  const locale = ["ar", "ur"].includes(i18n.language) ? i18n.language : "en";

  return (
    <div className="space-y-4">
      <Stats
        items={["present", "absent", "leave", "half_day", "incomplete", "holiday", "off"].map((key) => ({
          label: t(STATUS_CONFIG[key].labelKey),
          value: isLoading ? "-" : counts[key] || 0,
        }))}
      />

      <Card
        title={t("employees:attendance_calendar")}
        action={
      <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/20 w-fit">
        <button
          type="button"
          onClick={() => setViewMode("monthly")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            viewMode === "monthly"
              ? "bg-teal-500 text-white shadow-sm"
              : "text-slate-600 dark:text-white/70 hover:bg-slate-200/50 dark:hover:bg-white/10"
        }`}
        >
          {t("employees:monthly")}
        </button>
        <button
          type="button"
          onClick={() => setViewMode("yearly")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            viewMode === "yearly"
              ? "bg-teal-500 text-white shadow-sm"
              : "text-slate-600 dark:text-white/70 hover:bg-slate-200/50 dark:hover:bg-white/10"
        }`}
        >
          {t("employees:yearly")}
        </button>
      </div>
        }
      >
        {/* Status legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
          {Object.entries(STATUS_CONFIG).map(([key, config]) => (
            <div key={key} className="flex items-center gap-2 text-[0.8125rem] text-slate-700 dark:text-white/90">
              <span className={`w-3 h-3 rounded-full shrink-0 ${config.dot}`} aria-hidden />
              <span>{t(config.labelKey)}</span>
            </div>
          ))}
        </div>

        {isLoading ? (
          <SkeletonChart height={380} />
        ) : viewMode === "monthly" ? (
        <div className="attendance-calendar-wrapper">
          <Calendar
            locale={locale}
            value={activeDate}
            onActiveStartDateChange={({ activeStartDate }) =>
              setActiveDate(activeStartDate)
            }
            tileClassName={getTileClassName}
            tileContent={getTileContent}
            view="month"
            minDetail="month"
            maxDetail="month"
            showNeighboringMonth={false}
            className="attendance-month"
          />
        </div>
        ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setActiveDate(
                  (d) => new Date(d.getFullYear() - 1, d.getMonth(), 1)
                )
              }
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-white transition-colors"
              aria-label={t("employees:previous")}
            >
              ‹
            </button>
            <span className="text-lg font-semibold text-slate-900 dark:text-white">
              {activeDate.getFullYear()}
            </span>
            <button
              type="button"
              onClick={() =>
                setActiveDate(
                  (d) => new Date(d.getFullYear() + 1, d.getMonth(), 1)
                )
              }
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-white transition-colors"
              aria-label={t("employees:next")}
            >
              ›
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 12 }, (_, i) => {
            const monthDate = new Date(activeDate.getFullYear(), i, 1);
            return (
              <div
                key={i}
                className="rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/5 overflow-hidden"
              >
                <div className="px-3 py-2 border-b border-slate-200 dark:border-white/20 text-sm font-semibold text-slate-900 dark:text-white">
                  {dayjs(monthDate).format("MMMM")}
                </div>
                <Calendar
                  locale={locale}
                  activeStartDate={monthDate}
                  onActiveStartDateChange={() => {}}
                  tileClassName={getTileClassName}
                  view="month"
                  minDetail="month"
                  maxDetail="month"
                  showNavigation={false}
                  showNeighboringMonth={false}
                  className="!border-0 [&_.react-calendar__navigation]:hidden [&_.react-calendar__month-view__weekdays__weekday]:text-[10px] [&_.react-calendar__tile]:text-xs [&_.react-calendar__tile]:!p-1 [&_.react-calendar__month-view__days]:gap-0 [&_.react-calendar__month-view__weekdays]:mb-1 rounded-b-xl"
                />
              </div>
            );
          })}
          </div>
        </div>
        )}

        {/* Each employee can have their own hours per day. */}
        <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-white/10">
          <p className="w-full text-xs font-semibold text-slate-500 dark:text-white/50">{t("employees:weekly_schedule")}</p>
          {schedule.weeklySchedule.map((d) => (
            <span
              key={d.day}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                d.isWorking
                  ? "bg-teal-500/10 text-teal-700 dark:text-teal-300"
                  : "bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-white/50"
              }`}
            >
              {t(weekdayLabelKeys[d.day])}{" "}
              <span dir="ltr">{d.isWorking ? `${formatTime12(d.start)}–${formatTime12(d.end)}` : ""}</span>
              {d.isWorking ? "" : t("employees:day_off")}
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default AttendanceTab;
