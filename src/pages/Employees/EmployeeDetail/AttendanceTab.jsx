import { formatTime12 } from "global/helper";
import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import Calendar from "react-calendar";
import dayjs from "dayjs";
import "react-calendar/dist/Calendar.css";
import "./AttendanceTab.css";
import { buildEmployeeAttendanceMap, getEmployeeSchedule, getScheduleForDate } from "./attendanceResolver";
import { erpGet } from "api/erpClient";
import { erpUrls } from "global/config";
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
    shortKey: "employees:attendance_short_present",
  },
  leave: {
    labelKey: "employees:attendance_leave",
    className: "attendance-leave",
    dot: "attendance-legend-leave",
    shortKey: "employees:attendance_short_leave",
  },
  absent: {
    labelKey: "employees:attendance_absent",
    className: "attendance-absent",
    dot: "attendance-legend-absent",
    shortKey: "employees:attendance_short_absent",
  },
  holiday: {
    labelKey: "employees:attendance_holiday",
    className: "attendance-holiday",
    dot: "attendance-legend-holiday",
    shortKey: "employees:attendance_short_holiday",
  },
  half_day: {
    labelKey: "employees:attendance_half_day",
    className: "attendance-half_day",
    dot: "attendance-legend-half-day",
    shortKey: "employees:attendance_short_half_day",
  },
  incomplete: {
    labelKey: "attendance:incomplete",
    className: "attendance-incomplete",
    dot: "attendance-legend-incomplete",
    shortKey: "employees:attendance_short_incomplete",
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
  const [unmarked, setUnmarked] = useState([]);
  useEffect(() => {
    if (!data?.id) return;
    let stale = false;
    erpGet(`${erpUrls.attendance}/unmarked/${data.id}?year=${year}`).then((res) => {
      if (!stale) setUnmarked(res?.success ? res.result || [] : []);
    });
    return () => {
      stale = true;
    };
  }, [data?.id, year]);
  useEffect(() => {
    if (!data?.id) return;
    dispatch(fetchAttendance({ employeeId: data.id, startDate: `${year}-01-01`, endDate: `${year}-12-31` }));
    dispatch(fetchLeavesByEmployee(data.id));
    dispatch(fetchHolidays());
    return () => dispatch(clearEmployeeLeaves());
  }, [data?.id, year, dispatch]);

  const monthlyMap = useMemo(
    () => buildEmployeeAttendanceMap(data, activeDate, holidays, leaves, attendanceRecords, unmarked),
    [data, activeDate, holidays, leaves, attendanceRecords, unmarked],
  );

  const yearMap = useMemo(() => {
    let merged = {};
    for (let m = 0; m < 12; m++) {
      merged = {
        ...merged,
        ...buildEmployeeAttendanceMap(data, new Date(year, m, 1), holidays, leaves, attendanceRecords, unmarked),
      };
    }
    return merged;
  }, [data, year, holidays, leaves, attendanceRecords, unmarked]);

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

  // Per-month totals for the yearly view, keyed by "YYYY-MM".
  const monthCounts = {};
  Object.keys(yearMap).forEach((dateStr) => {
    const status = statusOf(dateStr, yearMap);
    const month = dateStr.slice(0, 7);
    monthCounts[month] = monthCounts[month] || {};
    monthCounts[month][status] = (monthCounts[month][status] || 0) + 1;
  });

  const openMonth = (monthDate) => {
    setActiveDate(monthDate);
    setViewMode("monthly");
  };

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

  // Weekends have no short form; their grey tile is enough.
  // Small months have no room for the full status, so they show its short form.
  const getShortContent = ({ date, view }) => {
    if (view !== "month") return null;
    const config = STATUS_CONFIG[statusOf(dayjs(date).format("YYYY-MM-DD"), activeMap)];
    return config?.shortKey ? (
      <span className="attendance-tile-short" title={t(config.labelKey)}>
        {t(config.shortKey)}
      </span>
    ) : null;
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
              <span>
                {viewMode === "yearly" && config.shortKey && <b>{t(config.shortKey)} = </b>}
                {t(config.labelKey)}
              </span>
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
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setActiveDate((d) => new Date(d.getFullYear() - 1, d.getMonth(), 1))}
              className="h-9 w-9 cursor-pointer rounded-lg border border-slate-200 dark:border-white/20 text-lg leading-none text-slate-600 dark:text-white hover:border-teal-500/50 hover:text-teal-600"
              aria-label={t("employees:previous")}
            >
              <span className="inline-block rtl:rotate-180">‹</span>
            </button>
            <span className="text-xl font-bold text-slate-900 dark:text-white">{year}</span>
            <button
              type="button"
              onClick={() => setActiveDate((d) => new Date(d.getFullYear() + 1, d.getMonth(), 1))}
              className="h-9 w-9 cursor-pointer rounded-lg border border-slate-200 dark:border-white/20 text-lg leading-none text-slate-600 dark:text-white hover:border-teal-500/50 hover:text-teal-600"
              aria-label={t("employees:next")}
            >
              <span className="inline-block rtl:rotate-180">›</span>
            </button>
          </div>
          <div className="attendance-year grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {Array.from({ length: 12 }, (_, i) => {
              const monthDate = new Date(year, i, 1);
              const totals = monthCounts[dayjs(monthDate).format("YYYY-MM")] || {};
              const shown = ["present", "absent", "leave", "half_day", "incomplete"].filter((key) => totals[key]);
              return (
                <div
                  key={i}
                  className="flex flex-col rounded-2xl border border-slate-200 dark:border-white/15 p-3 transition-colors hover:border-teal-500/50"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <button
                      type="button"
                      onClick={() => openMonth(monthDate)}
                      className="cursor-pointer text-sm font-bold text-slate-900 dark:text-white hover:text-teal-600 dark:hover:text-teal-300"
                    >
                      {monthDate.toLocaleDateString(locale, { month: "long" })}
                    </button>
                    <div className="flex flex-wrap justify-end gap-x-2">
                      {shown.map((key) => (
                        <span
                          key={key}
                          title={t(STATUS_CONFIG[key].labelKey)}
                          className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-white/70"
                        >
                          <span className={`w-2 h-2 rounded-full ${STATUS_CONFIG[key].dot}`} aria-hidden />
                          {totals[key]}
                        </span>
                      ))}
                    </div>
                  </div>
                  <Calendar
                    locale={locale}
                    activeStartDate={monthDate}
                    onActiveStartDateChange={() => {}}
                    tileClassName={getTileClassName}
                    tileContent={getShortContent}
                    onClickDay={() => openMonth(monthDate)}
                    view="month"
                    minDetail="month"
                    maxDetail="month"
                    showNavigation={false}
                    showNeighboringMonth={false}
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
