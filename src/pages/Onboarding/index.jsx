import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, Link } from "react-router";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import {
  LuBriefcase,
  LuCalendarDays,
  LuCheck,
  LuCircleCheckBig,
  LuSettings2,
} from "react-icons/lu";
import { FiGrid, FiList, FiEye } from "react-icons/fi";
import { AiOutlineEdit } from "react-icons/ai";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import SearchInput from "components/SearchInput";
import DataState from "components/DataState";
import Table from "components/Table";
import TableState from "components/TableState";
import { SkeletonCards } from "components/Skeleton";
import { cardRows, onboardingTaskCategoryOptions } from "global/constant";
import { onboardingProgressOf, onboardingCategoryLabel, checkRoleAuth } from "global/helper";
import { useListFilters } from "hooks/useListFilters";
import Button from "components/Button";
import { ONBOARDING_STATUS } from "global/constant";
import {
  fetchOnboardings,
  fetchOnboardingsSummary,
  showOnboardings,
  showOnboardingsTotal,
  showOnboardingsLoading,
  showOnboardingsSummary,
  toggleOnboardingTask,
} from "store/slices/onboardingSlice";
import { alqadar_role_ids } from "global/alqadarRoles";
import { AuditLine } from "components/AuditMeta";
import ResetFiltersButton from "components/ResetFiltersButton";

const { view_onboarding, edit_onboarding, view_onboarding_template } = alqadar_role_ids;

const FILTERS = [
  { id: "all", labelKey: "hrhub:all" },
  { id: ONBOARDING_STATUS.IN_PROGRESS, labelKey: "hrhub:in_progress" },
  { id: ONBOARDING_STATUS.COMPLETED, labelKey: "hrhub:completed" },
];

const joiningBadge = (t, joiningDate) => {
  if (!joiningDate) return "—"; // no joining date recorded: nothing to count from
  const diff = dayjs(joiningDate).startOf("day").diff(dayjs().startOf("day"), "day");
  if (diff === 0) return t("hrhub:joins_today");
  if (diff > 0) return t("hrhub:joins_in_days", { count: diff });
  return t("hrhub:started_days_ago", { count: Math.abs(diff) });
};

const groupTasksByCategory = (tasks) => {
  const groups = {};
  (tasks || []).forEach((task) => {
    if (!groups[task.category]) groups[task.category] = [];
    groups[task.category].push(task);
  });
  return Object.entries(groups);
};

const ViewToggle = ({ viewMode, onChange, t }) => (
  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 p-0.5 shrink-0">
    <button
      type="button"
      onClick={() => onChange("cards")}
      title={t("hrhub:view_cards")}
      aria-label={t("hrhub:view_cards")}
      aria-pressed={viewMode === "cards"}
      className={`h-9 w-9 inline-flex items-center justify-center rounded-md transition-colors ${
        viewMode === "cards"
          ? "bg-teal-500 text-white"
          : "text-slate-500 dark:text-white/60 hover:bg-slate-50 dark:hover:bg-white/10"
      }`}
    >
      <FiGrid size={16} />
    </button>
    <button
      type="button"
      onClick={() => onChange("table")}
      title={t("hrhub:view_table")}
      aria-label={t("hrhub:view_table")}
      aria-pressed={viewMode === "table"}
      className={`h-9 w-9 inline-flex items-center justify-center rounded-md transition-colors ${
        viewMode === "table"
          ? "bg-teal-500 text-white"
          : "text-slate-500 dark:text-white/60 hover:bg-slate-50 dark:hover:bg-white/10"
      }`}
    >
      <FiList size={16} />
    </button>
  </div>
);

const Onboarding = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [filters, setFilters, resetFilters, isFiltered] = useListFilters("talent-onboarding", {
    filter: "all",
    search: "",
    page: 1,
    limitId: cardRows[0].id,
    viewMode: "cards",
  });
  const { filter, search, page } = filters;
  const viewMode = filters.viewMode === "table" ? "table" : "cards";
  const selRows = cardRows.find((r) => r.id === filters.limitId) || cardRows[0];

  const list = useSelector(showOnboardings);
  const totalRecords = useSelector(showOnboardingsTotal);
  const loading = useSelector(showOnboardingsLoading);
  const summary = useSelector(showOnboardingsSummary);

  const refreshList = () => dispatch(fetchOnboardings({
    page,
    limit: selRows.id,
    search: search || undefined,
    status: filter === "all" ? undefined : filter,
  }));
  const refreshSummary = () => dispatch(fetchOnboardingsSummary());

  useEffect(() => {
    refreshList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, page, selRows.id, search, filter]);

  useEffect(() => {
    refreshSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  const handleToggleTask = async (onboardingId, templateId) => {
    try {
      await dispatch(toggleOnboardingTask({ id: onboardingId, templateId })).unwrap();
      await refreshList();
      refreshSummary();
    } catch (err) {
      toast.error(err || t("hrhub:task_update_failed"));
    }
  };

  const totalPages = Math.ceil((totalRecords || 0) / selRows.id) || 1;
  const handleRowsChange = (v) => setFilters({ limitId: v.id, page: 1 });
  const handleFilterChange = (id) => setFilters({ filter: id, page: 1 });
  const handleViewChange = (mode) => setFilters({ viewMode: mode });

  if (!checkRoleAuth(view_onboarding)) return null;

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        {/* Header */}
        <div className="mb-7 flex flex-wrap items-start justify-between gap-4 dark:text-white">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t("hrhub:onb_title")}</h1>
            <p className="text-mutedForeground mt-1">{t("hrhub:onb_desc")}</p>
          </div>
          {checkRoleAuth(view_onboarding_template) && (
            <Button
              type="button"
              title={t("hrhub:manage_checklist")}
              icon={LuSettings2}
              onClick={() => navigate("/onboarding/templates")}
              className="!w-auto !rounded-md !h-11 !px-5 !border border-slate-200 dark:!border-white/25 !text-slate-700 dark:!text-white dark:!bg-white/10 hover:!bg-slate-50 dark:hover:!bg-white/20"
            />
          )}
        </div>

        {/* Stat cards */}
        {loading ? (
          <div className="mb-6">
            <SkeletonCards count={3} columns="grid-cols-2 lg:grid-cols-3" />
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-500 to-slate-600 text-white">
              <p className="text-sm font-medium opacity-80">{t("hrhub:new_hires")}</p>
              <p className="text-3xl font-bold mt-1">{summary.total}</p>
            </div>
            <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white">
              <p className="text-sm font-medium opacity-80">{t("hrhub:in_progress")}</p>
              <p className="text-3xl font-bold mt-1">{summary.inProgress}</p>
            </div>
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white col-span-2 lg:col-span-1">
              <p className="text-sm font-medium opacity-80">{t("hrhub:completed")}</p>
              <p className="text-3xl font-bold mt-1">{summary.completed}</p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/20 w-fit">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => handleFilterChange(f.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  filter === f.id
                    ? "bg-teal-500 text-white shadow-sm"
                    : "text-slate-600 dark:text-white/70 hover:bg-slate-200/50 dark:hover:bg-white/10"
                }`}
              >
                {t(f.labelKey)}
              </button>
            ))}
          </div>
          <div className="flex-1 min-w-[200px] max-w-xs">
            <SearchInput
              onSearch={(v) => setFilters({ search: v, page: 1 })}
              initialValue={search}
              placeholder={t("hrhub:search_onboarding")}
            />
          </div>
          <ViewToggle viewMode={viewMode} onChange={handleViewChange} t={t} />
          <ResetFiltersButton show={isFiltered} onClick={resetFilters} />
        </div>

        {viewMode === "cards" ? (
          <DataState loading={loading} data={list} text={t("hrhub:no_onboarding")}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {list.map((o) => {
                const p = onboardingProgressOf(o);
                const isDone = o.status === ONBOARDING_STATUS.COMPLETED;
                const grouped = groupTasksByCategory(o.tasks);
                return (
                  <div
                    key={o.id}
                    className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-6"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link to={`/employees/details/${o.employeeId}`} className="flex items-center gap-3 min-w-0 group">
                        <div className="h-11 w-11 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold shrink-0">
                          {(o.employeeName || "—").split(" ").map((n) => n[0]).join("").slice(0, 2)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-300">
                            {o.employeeName || "—"}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-white/50 flex items-center gap-1.5">
                            <LuBriefcase className="h-3.5 w-3.5" /> {o.position} · {o.department}
                          </p>
                        </div>
                      </Link>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${isDone ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"}`}>
                        {isDone ? t("hrhub:completed") : t("hrhub:in_progress")}
                      </span>
                    </div>

                    <AuditLine record={o} className="mt-2" />
                    <p className="text-xs text-slate-500 dark:text-white/50 flex items-center gap-1.5 mt-2">
                      <LuCalendarDays className="h-3.5 w-3.5" /> {joiningBadge(t, o.joiningDate)}
                    </p>

                    <div className="mt-4">
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-slate-500 dark:text-white/60">
                          {t("hrhub:required_progress", { done: p.requiredDone, total: p.requiredTotal })}
                          {p.optionalTotal > 0 && (
                            <span className="text-slate-400 dark:text-white/40">
                              {" · "}
                              {t("hrhub:optional_progress", { done: p.optionalDone, total: p.optionalTotal })}
                            </span>
                          )}
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-white/80">{p.pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                        <div className={`h-full rounded-full transition-all ${isDone ? "bg-emerald-500" : "bg-teal-500"}`} style={{ width: `${p.pct}%` }} />
                      </div>
                    </div>

                    <div className="mt-4 space-y-3">
                      {grouped.map(([catId, tasks]) => (
                        <div key={catId}>
                          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-mutedForeground dark:text-white/40 mb-1">
                            {t(onboardingCategoryLabel(catId, onboardingTaskCategoryOptions))}
                          </h4>
                          <div className="space-y-1">
                            {tasks.map((task) => (
                              <button
                                key={task.templateId}
                                type="button"
                                disabled={!checkRoleAuth(edit_onboarding)}
                                onClick={() => handleToggleTask(o.id, task.templateId)}
                                className="w-full flex items-center gap-3 text-start p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-60 disabled:cursor-not-allowed"
                              >
                                <span className={`h-5 w-5 rounded-md flex items-center justify-center shrink-0 border ${task.done ? "bg-teal-500 border-teal-500 text-white" : "border-slate-300 dark:border-white/30"}`}>
                                  {task.done && <LuCheck className="h-3.5 w-3.5" />}
                                </span>
                                <span className={`text-sm flex-1 ${task.done ? "line-through text-slate-400 dark:text-white/40" : "text-slate-700 dark:text-white/80"}`}>
                                  {task.label}
                                </span>
                                {!task.required && (
                                  <span className="text-[10px] shrink-0 text-slate-400 dark:text-white/30">
                                    {t("hrhub:optional")}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/10 flex gap-2">
                      <Button
                        type="button"
                        title={t("hrhub:complete_profile")}
                        icon={LuCircleCheckBig}
                        onClick={() => navigate(`/employees/edit/${o.employeeId}`)}
                        className="!flex-1 !rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0 !text-white"
                      />
                      <Button
                        type="button"
                        title={t("hrhub:view_profile")}
                        onClick={() => navigate(`/employees/details/${o.employeeId}`)}
                        className="!flex-1 !rounded-md !bg-slate-100 dark:!bg-white/10 !text-slate-700 dark:!text-white !border-0"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </DataState>
        ) : (
          <Table className="overflow-hidden">
            <div className="min-w-[900px]">
              <table className="w-full border-collapse text-sm mb-0">
                <thead>
                  <tr className="bg-[var(--color-teal-500)] border-none">
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pl-6 rounded-tl-md">{t("hrhub:candidate")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("hrhub:position")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("hrhub:department")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("hrhub:joining_date")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("status")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("hrhub:progress")}</th>
                    <th className="w-[120px] px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pr-6 rounded-tr-md">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  <TableState loading={loading} data={list} colSpan={7}>
                    {list.map((o) => {
                      const p = onboardingProgressOf(o);
                      const isDone = o.status === ONBOARDING_STATUS.COMPLETED;
                      return (
                        <tr
                          key={o.id}
                          className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0"
                        >
                          <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 pl-6">
                            <Link to={`/employees/details/${o.employeeId}`} className="font-medium text-slate-900 dark:text-white hover:text-teal-600 dark:hover:text-teal-300">
                              {o.employeeName || "—"}
                            </Link>
                          </td>
                          <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap">
                            {o.position || "—"}
                          </td>
                          <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap">
                            {o.department || "—"}
                          </td>
                          <td className="px-4 py-4 align-middle text-slate-500 dark:text-white/70 text-xs whitespace-nowrap">
                            {o.joiningDate ? dayjs(o.joiningDate).format("DD/MM/YYYY") : "—"}
                            <div className="mt-0.5">{joiningBadge(t, o.joiningDate)}</div>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${isDone ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"}`}>
                              {isDone ? t("hrhub:completed") : t("hrhub:in_progress")}
                            </span>
                          </td>
                          <td className="px-4 py-4 align-middle min-w-[140px]">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                                <div className={`h-full rounded-full ${isDone ? "bg-emerald-500" : "bg-teal-500"}`} style={{ width: `${p.pct}%` }} />
                              </div>
                              <span className="text-xs font-semibold text-slate-600 dark:text-white/80 tabular-nums w-8">{p.pct}%</span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1">
                              {t("hrhub:required_progress", { done: p.requiredDone, total: p.requiredTotal })}
                            </p>
                          </td>
                          <td className="px-4 py-4 align-middle pr-6">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => navigate(`/employees/details/${o.employeeId}`)}
                                className="text-slate-500 dark:text-white/80 transition-all hover:text-teal-600 dark:hover:text-teal-300"
                                title={t("hrhub:view_profile")}
                              >
                                <FiEye className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate(`/employees/edit/${o.employeeId}`)}
                                className="text-slate-500 dark:text-white/80 transition-all hover:text-teal-600 dark:hover:text-teal-300"
                                title={t("hrhub:complete_profile")}
                              >
                                <AiOutlineEdit className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </TableState>
                </tbody>
              </table>
            </div>
          </Table>
        )}

        {list.length > 0 && (
          <div className="flex items-center flex-wrap gap-4 mt-6 pt-5 border-t border-slate-200 dark:border-white/20 [&_.pagination_li.selected_a]:!bg-gradient-to-br [&_.pagination_li.selected_a]:!from-teal-500 [&_.pagination_li.selected_a]:!to-teal-600 [&_.pagination_li.selected_a]:!border-transparent [&_.pagination_li.selected_a]:!text-white [&_.pagination_li_a:hover]:!text-teal-600 [&_.pagination_li_a:hover]:!bg-teal-50 dark:[&_.pagination_li_a:hover]:!border-teal-500 dark:[&_.pagination_li_a:hover]:!text-teal-300 dark:[&_.pagination_li_a:hover]:!bg-teal-500/20">
            <div className="flex items-center gap-4">
              <SelectDropdown data={cardRows} selected={selRows} setSelected={handleRowsChange} hideClear classes="!h-10 !rounded-lg" />
              <span className="whitespace-nowrap">{t("per_page")}</span>
            </div>
            <div className="pagination ltr:ml-auto rtl:mr-auto">
              <Pagination
                breakLabel="..."
                nextLabel={<FaAngleRight />}
                previousLabel={<FaAngleLeft />}
                onPageChange={(e) => setFilters({ page: e.selected + 1 })}
                pageRangeDisplayed={3}
                marginPagesDisplayed={1}
                pageCount={totalPages}
                forcePage={page - 1}
                renderOnZeroPageCount={null}
                containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Onboarding;
