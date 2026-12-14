import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { FiPlus, FiEye, FiEdit2, FiStar, FiBarChart2, FiClock, FiUserCheck } from "react-icons/fi";
import Button from "components/Button";
import SearchInput from "components/SearchInput";
import SelectDropdown from "components/SelectDropdown";
import Pagination from "components/Pagination";
import Table from "components/Table";
import TableState from "components/TableState";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { useListFilters } from "hooks/useListFilters";
import { tableRows, appraisalStatusOptions, appraisalCycleOptions } from "global/constant";
import {
  fetchAppraisals,
  fetchAppraisalsSummary,
  showAppraisals,
  showAppraisalsTotal,
  showAppraisalsLoading,
  showAppraisalsSummary,
  showAppraisalsSummaryLoading,
} from "store/slices/performanceSlice";
import { statusColor, ratingLabelKey, weightedScore } from "./performanceHelpers";
import { labelOf } from "components/AuditMeta";
import ResetFiltersButton from "components/ResetFiltersButton";

const { view_performance, add_performance, edit_performance } = alqadar_role_ids;
const EDITABLE_STATUSES = ["Draft"];

const Stars = ({ rating }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((s) => (
      <FiStar key={s} size={13} className={s <= (rating || 0) ? "text-amber-400 fill-amber-400" : "text-slate-300"} />
    ))}
  </div>
);

const SummaryCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
      <Icon size={20} className="text-white" />
    </div>
    <div>
      <p className="text-xs text-slate-500 dark:text-white/50">{label}</p>
      <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
    </div>
  </div>
);

const statusTitle = (status) =>
  appraisalStatusOptions.find((o) => o.id === status)?.title || status;

const Performance = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [filters, setFilters, resetFilters, isFiltered] = useListFilters("talent-performance", {
    search: "",
    statusId: null,
    cycleId: null,
    page: 1,
    limitId: tableRows[0].id,
  });
  const { search, page } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];
  // "All" entries are real options so each filter can be switched back to all.
  const statusFilterOptions = [{ id: "", title: "performance:all_statuses" }, ...appraisalStatusOptions];
  const cycleFilterOptions = [{ id: "", title: "performance:all_cycles" }, ...appraisalCycleOptions];
  const selStatus = statusFilterOptions.find((o) => o.id === (filters.statusId || "")) || statusFilterOptions[0];
  const selCycle = cycleFilterOptions.find((o) => o.id === (filters.cycleId || "")) || cycleFilterOptions[0];

  const appraisals = useSelector(showAppraisals);
  const totalRecords = useSelector(showAppraisalsTotal);
  const loading = useSelector(showAppraisalsLoading);
  const summary = useSelector(showAppraisalsSummary);
  const summaryLoading = useSelector(showAppraisalsSummaryLoading);

  useEffect(() => {
    dispatch(fetchAppraisals({
      page,
      limit: selRows.id,
      search: search || undefined,
      status: filters.statusId || undefined,
      cycle: filters.cycleId || undefined,
    }));
  }, [dispatch, page, selRows.id, search, filters.statusId, filters.cycleId]);

  useEffect(() => {
    dispatch(fetchAppraisalsSummary());
  }, [dispatch]);

  const totalPages = useMemo(() => Math.ceil((totalRecords || 0) / selRows.id) || 1, [totalRecords, selRows]);

  if (!checkRoleAuth(view_performance)) return null;

  const avgDisplay = summary?.avgRating != null ? summary.avgRating : "—";

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 dark:text-white">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{t("performance:title")}</h1>
            <p className="text-slate-500 dark:text-white/50 text-sm mt-1">{t("performance:module_desc")}</p>
          </div>
          {checkRoleAuth(add_performance) && (
            <Button
              type="button"
              title={t("performance:new_appraisal")}
              icon={FiPlus}
              iconClass="h-4 w-4 text-white"
              btn="primary"
              onClick={() => navigate("/performance/add")}
              className="!w-auto !rounded-md !h-10 !px-4 !border-0 !text-white !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)]"
            />
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <SummaryCard icon={FiBarChart2} label={t("performance:total_appraisals")} value={summaryLoading ? "—" : (summary?.total ?? 0)} color="bg-teal-500" />
          <SummaryCard icon={FiStar} label={t("performance:finalized")} value={summaryLoading ? "—" : (summary?.finalized ?? 0)} color="bg-emerald-500" />
          <SummaryCard icon={FiStar} label={t("performance:avg_rating")} value={summaryLoading ? "—" : avgDisplay} color="bg-amber-500" />
          <SummaryCard icon={FiClock} label={t("performance:awaiting_review")} value={summaryLoading ? "—" : (summary?.awaitingReview ?? 0)} color="bg-blue-500" />
          <SummaryCard icon={FiUserCheck} label={t("performance:in_review")} value={summaryLoading ? "—" : (summary?.inReview ?? 0)} color="bg-purple-500" />
        </div>

        <div className="bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7">
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <div className="flex-1 min-w-[220px] max-w-xs">
              <SearchInput
                placeholder={t("performance:search_placeholder")}
                onSearch={(v) => setFilters({ search: v, page: 1 })}
                initialValue={search}
              />
            </div>
            <SelectDropdown
              data={statusFilterOptions}
              selected={selStatus}
              setSelected={(v) => setFilters({ statusId: v?.id || null, page: 1 })}
              placeholder={t("performance:all_statuses")}
              classes="!h-10 !rounded-md !min-w-[150px]"
            />
            <SelectDropdown
              data={cycleFilterOptions}
              selected={selCycle}
              setSelected={(v) => setFilters({ cycleId: v?.id || null, page: 1 })}
              placeholder={t("performance:all_cycles")}
              classes="!h-10 !rounded-md !min-w-[150px]"
            />
            <ResetFiltersButton show={isFiltered} onClick={resetFilters} />
          </div>

          <Table className="overflow-hidden">
            <div className="min-w-[1100px]">
              <table className="w-full border-collapse text-sm mb-0 whitespace-nowrap">
                <thead>
                  <tr className="bg-[var(--color-teal-500)] border-none">
                    {[
                      t("performance:col_appraisal_no"),
                      t("performance:col_employee"),
                      t("performance:col_department"),
                      t("performance:col_cycle"),
                      t("performance:col_reviewer"),
                      t("performance:col_score"),
                      t("performance:col_rating"),
                      t("performance:col_status"),
                      t("created_by"),
                      t("updated_by"),
                      "",
                    ].map((h, i) => (
                      <th
                        key={h || `a-${i}`}
                        className={`px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap ${i === 0 ? "pl-6 rounded-tl-md" : ""} ${i === 10 ? "pr-6 rounded-tr-md" : ""}`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <TableState loading={loading} data={appraisals} colSpan={11}>
                    {appraisals.map((a) => {
                      const ws = weightedScore(a.kpis);
                      const labelKey = ratingLabelKey(a.overallRating);
                      return (
                        <tr
                          key={a.id}
                          className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0"
                        >
                          <td className="px-4 py-4 pl-6 font-mono text-xs text-teal-700 dark:text-teal-300">{a.appraisalNo}</td>
                          <td className="px-4 py-4 font-medium text-slate-900 dark:text-white">{a.employeeName}</td>
                          <td className="px-4 py-4 text-slate-500">{a.department || "—"}</td>
                          <td className="px-4 py-4">
                            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                              {t(appraisalCycleOptions.find((c) => c.id === a.cycle)?.title || a.cycle)} {a.year}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-slate-500">{a.reviewerName || "—"}</td>
                          <td className="px-4 py-4">
                            {ws ? (
                              <span className="font-semibold text-slate-700 dark:text-white/80">{ws} / 5</span>
                            ) : (
                              <span className="text-slate-300 text-xs">{t("performance:pending")}</span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            {a.overallRating ? (
                              <div className="flex items-center gap-1.5">
                                <Stars rating={a.overallRating} />
                                <span className="text-xs text-slate-500 dark:text-white/50">{t(labelKey)}</span>
                              </div>
                            ) : (
                              <span className="text-slate-300 text-xs">{t("performance:not_rated_yet")}</span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(a.status)}`}>
                              {t(statusTitle(a.status))}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-slate-500 whitespace-nowrap" title={labelOf(a, "created") || ""}>
                            {labelOf(a, "created") || "—"}
                          </td>
                          <td className="px-4 py-4 text-slate-500 whitespace-nowrap" title={labelOf(a, "updated") || ""}>
                            {labelOf(a, "updated") || "—"}
                          </td>
                          <td className="px-4 py-4 pr-6">
                            <div className="flex items-center gap-2">
                              {checkRoleAuth(edit_performance) && EDITABLE_STATUSES.includes(a.status) && (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/performance/edit/${a.id}`)}
                                  className="text-slate-400 hover:text-teal-500"
                                  title={t("edit")}
                                >
                                  <FiEdit2 size={14} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => navigate(`/performance/detail/${a.id}`)}
                                className="text-xs text-teal-600 dark:text-teal-400 hover:underline font-medium flex items-center gap-1"
                              >
                                <FiEye size={13} />
                                {t("view")}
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

          <div className="flex items-center flex-wrap gap-4 mt-6 pt-5 border-t border-slate-200 dark:border-white/20 [&_.pagination_li.selected_a]:!bg-gradient-to-br [&_.pagination_li.selected_a]:!from-teal-500 [&_.pagination_li.selected_a]:!to-teal-600 [&_.pagination_li.selected_a]:!border-transparent [&_.pagination_li.selected_a]:!text-white [&_.pagination_li_a:hover]:!text-teal-600 [&_.pagination_li_a:hover]:!bg-teal-50 dark:[&_.pagination_li_a:hover]:!border-teal-500 dark:[&_.pagination_li_a:hover]:!text-teal-300 dark:[&_.pagination_li_a:hover]:!bg-teal-500/20">
            <div className="flex items-center gap-4">
              <SelectDropdown
                data={tableRows}
                selected={selRows}
                setSelected={(v) => setFilters({ limitId: v.id, page: 1 })}
                hideClear
                classes="!h-10 !rounded-lg"
              />
              <span className="whitespace-nowrap text-sm text-slate-600 dark:text-white/70">{t("per_page")}</span>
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
        </div>
      </div>
    </div>
  );
};

export default Performance;
