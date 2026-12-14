import { useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { FiPlus, FiEye, FiEdit2, FiBriefcase, FiUsers, FiCheckCircle, FiGrid, FiList } from "react-icons/fi";
import { AiOutlineEdit, AiOutlineDelete } from "react-icons/ai";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { toast } from "react-toastify";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadDepartments, departmentById } from "global/dropdownLoaders";
import SearchInput from "components/SearchInput";
import DataState from "components/DataState";
import Table from "components/Table";
import TableState from "components/TableState";
import ActionPopup from "components/ActionPopup";
import { SkeletonCards } from "components/Skeleton";
import { cardRows } from "global/constant";
import { useListFilters } from "hooks/useListFilters";
import { jobStatusOptions, jobExperienceOptions } from "global/constant";
import {
  fetchJobs,
  fetchJobsSummary,
  showJobs,
  showJobsTotal,
  showJobsLoading,
  showJobsSummary,
  deleteJob,
} from "store/slices/recruitmentSlice";
import JobStatusMenu from "./JobStatusMenu";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import ResetFiltersButton from "components/ResetFiltersButton";



const { view_recruitment, add_recruitment, edit_recruitment, delete_recruitment } = alqadar_role_ids;

const SummaryCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}><Icon size={20} className="text-white" /></div>
    <div><p className="text-xs text-slate-500 dark:text-white/50">{label}</p><p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p></div>
  </div>
);

const ViewToggle = ({ viewMode, onChange, t }) => (
  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 p-0.5 shrink-0">
    <button
      type="button"
      onClick={() => onChange("cards")}
      title={t("recruitment:view_cards")}
      aria-label={t("recruitment:view_cards")}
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
      title={t("recruitment:view_table")}
      aria-label={t("recruitment:view_table")}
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

const Recruitment = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const jobDeleteRef = useRef();
  const [filters, setFilters, resetFilters, isFiltered] = useListFilters("talent-recruitment", {
    search: "",
    statusId: null,
    deptId: null,
    page: 1,
    limitId: cardRows[0].id,
    viewMode: "cards",
  });
  const { search, page } = filters;
  const viewMode = filters.viewMode === "table" ? "table" : "cards";
  const selRows = cardRows.find((r) => r.id === filters.limitId) || cardRows[0];

  const jobs = useSelector(showJobs);
  const totalRecords = useSelector(showJobsTotal);
  const loading = useSelector(showJobsLoading);
  const summary = useSelector(showJobsSummary);
  // Paginated + server-searched department filter.
  const deptLoader = useMemo(() => loadDepartments(), []);

  const refreshJobs = () => dispatch(fetchJobs({
    page,
    limit: selRows.id,
    search: search || undefined,
    status: filters.statusId || undefined,
    departmentId: filters.deptId || undefined,
  }));
  const refreshSummary = () => dispatch(fetchJobsSummary());

  useEffect(() => {
    refreshJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, page, selRows.id, search, filters.statusId, filters.deptId]);

  useEffect(() => {
    refreshSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // "All Statuses" is a real option so the filter can be switched back to all.
  const statusFilterOptions = [{ id: "", title: "recruitment:all_statuses" }, ...jobStatusOptions];
  const selStatus = statusFilterOptions.find((o) => o.id === (filters.statusId || "")) || statusFilterOptions[0];
  const selDept = filters.deptId ? { id: filters.deptId } : {};

  const experienceLabel = (value) => {
    const opt = jobExperienceOptions.find((o) => o.id === value);
    return opt ? t(opt.title) : value;
  };

  const totalPages = Math.ceil((totalRecords || 0) / selRows.id) || 1;
  const handleRowsChange = (v) => setFilters({ limitId: v.id, page: 1 });
  const handleViewChange = (mode) => setFilters({ viewMode: mode });
  const onStatusChanged = () => { refreshJobs(); refreshSummary(); };

  const onDeleteJob = (job) => jobDeleteRef.current?.openModal?.(job);
  const onConfirmDeleteJob = async (job) => {
    try {
      const deleted = await dispatch(deleteJob(job.id)).unwrap();
      toast.success(deleted?.message || t("recruitment:job_deleted"));
      await Promise.all([refreshJobs(), refreshSummary()]);
    } catch (err) {
      toast.error(err || t("recruitment:job_delete_failed"));
    }
    jobDeleteRef.current?.closeModal?.();
  };

  if (!checkRoleAuth(view_recruitment)) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{t("recruitment:title")}</h1>
          <p className="text-slate-500 dark:text-white/50 text-sm mt-1">{t("recruitment:module_desc")}</p>
        </div>
        {checkRoleAuth(add_recruitment) && (
        <button onClick={() => navigate("/recruitment/add")} className="flex items-center gap-2 h-10 px-4 rounded-xl bg-[var(--color-teal-500)] hover:bg-[var(--color-teal-600)] text-white text-sm font-medium transition-colors">
          <FiPlus size={15} />{t("recruitment:post_new_job")}
        </button>
        )}
      </div>

      {loading ? (
        <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <SummaryCard icon={FiBriefcase} label={t("recruitment:total_jobs")} value={summary.totalJobs} color="bg-teal-500" />
          <SummaryCard icon={FiCheckCircle} label={t("recruitment:open")} value={summary.openJobs} color="bg-emerald-500" />
          <SummaryCard icon={FiUsers} label={t("recruitment:in_process")} value={summary.inProcessCandidates} color="bg-blue-500" />
          <SummaryCard icon={FiCheckCircle} label={t("recruitment:hired")} value={summary.hiredCandidates} color="bg-purple-500" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] sm:max-w-xs">
          <SearchInput
            onSearch={(v) => setFilters({ search: v, page: 1 })}
            initialValue={search}
            placeholder={t("recruitment:search_placeholder")}
          />
        </div>
        <div className="w-full sm:w-44">
          <SelectDropdown data={statusFilterOptions} selected={selStatus} setSelected={(v) => setFilters({ statusId: v?.id || null, page: 1 })} placeholder="recruitment:all_statuses" classes="!h-10 !rounded-md" />
        </div>
        <div className="w-full sm:w-52">
          <ApiSelectDropdown loadOptions={deptLoader} resolveOption={departmentById} selected={selDept} setSelected={(v) => setFilters({ deptId: v?.id || null, page: 1 })} placeholder="recruitment:all_departments" classes="!h-10 !rounded-md" />
        </div>
        <ViewToggle viewMode={viewMode} onChange={handleViewChange} t={t} />
        <ResetFiltersButton show={isFiltered} onClick={resetFilters} />
      </div>

      {viewMode === "cards" ? (
        <DataState loading={loading} data={jobs} text={t("recruitment:no_jobs")}>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {jobs.map((job) => (
              <div key={job.id} className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <JobStatusMenu jobId={job.id} status={job.status} onChanged={onStatusChanged} />
                  <span className="text-xs text-slate-400 font-mono">{job.jobCode}</span>
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-white mb-1">{job.title}</h3>
                <p className="text-sm text-slate-500 mb-1">{job.departmentName} · {experienceLabel(job.experience)}</p>
                <p className="text-xs text-slate-400 mb-3">{t("recruitment:deadline")}: {job.deadline ? job.deadline.slice(0, 10) : "—"}</p>

                <div className="flex items-center justify-between py-2 border-t border-slate-100 dark:border-white/10 mb-3">
                  <div className="text-center"><p className="text-xs text-slate-400">{t("recruitment:openings")}</p><p className="font-bold text-slate-900 dark:text-white">{job.openings}</p></div>
                  <div className="text-center"><p className="text-xs text-slate-400">{t("recruitment:applied")}</p><p className="font-bold text-slate-900 dark:text-white">{job.candidateCount}</p></div>
                  <div className="text-center"><p className="text-xs text-slate-400">{t("recruitment:hired")}</p><p className="font-bold text-emerald-600">{job.hiredCount}</p></div>
                  <div className="text-center"><p className="text-xs text-slate-400">{t("recruitment:salary")}</p><p className="text-xs font-medium text-teal-600">{job.salaryMin?.toLocaleString()}–{job.salaryMax?.toLocaleString()} {job.currency}</p></div>
                </div>

                <div className="flex gap-2">
                  {checkRoleAuth(edit_recruitment) && (
                  <button onClick={() => navigate(`/recruitment/edit/${job.id}`)} className="flex-1 h-8 rounded-lg border border-slate-200 dark:border-white/20 text-xs text-slate-600 dark:text-white/70 hover:bg-slate-50 dark:hover:bg-white/5 flex items-center justify-center gap-1"><FiEdit2 size={12} />{t("edit")}</button>
                  )}
                  <button onClick={() => navigate(`/recruitment/detail/${job.id}`)} className="flex-1 h-8 rounded-lg bg-teal-50 dark:bg-teal-500/10 text-xs text-teal-700 dark:text-teal-300 hover:bg-teal-100 flex items-center justify-center gap-1"><FiEye size={12} />{t("recruitment:view_pipeline")}</button>
                  {checkRoleAuth(delete_recruitment) && (
                  <button type="button" onClick={() => onDeleteJob(job)} className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 dark:border-white/20 text-slate-500 hover:text-red-600 hover:border-red-200 dark:hover:text-red-400 flex items-center justify-center" title={t("delete")}>
                    <AiOutlineDelete className="h-3.5 w-3.5" />
                  </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DataState>
      ) : (
        <Table className="overflow-hidden">
          <div className="min-w-[1100px]">
            <table className="w-full border-collapse text-sm mb-0">
              <thead>
                <tr className="bg-[var(--color-teal-500)] border-none">
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pl-6 rounded-tl-md">{t("recruitment:col_job")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("recruitment:col_department")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("recruitment:col_status")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("recruitment:col_experience")}</th>
                  <th className="px-4 py-4 text-center font-semibold text-white/95 border-none whitespace-nowrap">{t("recruitment:col_openings")}</th>
                  <th className="px-4 py-4 text-center font-semibold text-white/95 border-none whitespace-nowrap">{t("recruitment:col_applied")}</th>
                  <th className="px-4 py-4 text-center font-semibold text-white/95 border-none whitespace-nowrap">{t("recruitment:col_hired")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("recruitment:col_deadline")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("recruitment:col_salary")}</th>
                  <th className="w-[100px] px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pr-6 rounded-tr-md">{t("recruitment:col_actions")}</th>
                </tr>
              </thead>
              <tbody>
                <TableState loading={loading} data={jobs} colSpan={10}>
                  {jobs.map((job) => (
                    <tr
                      key={job.id}
                      className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0"
                    >
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 pl-6">
                        <div className="font-medium text-slate-900 dark:text-white">{job.title}</div>
                        <div className="text-xs text-slate-400 font-mono mt-0.5">{job.jobCode}</div>
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap">
                        {job.departmentName || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <JobStatusMenu jobId={job.id} status={job.status} onChanged={onStatusChanged} />
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap">
                        {experienceLabel(job.experience) || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle text-center text-slate-600 dark:text-white/90 tabular-nums">
                        {job.openings}
                      </td>
                      <td className="px-4 py-4 align-middle text-center text-slate-600 dark:text-white/90 tabular-nums">
                        {job.candidateCount}
                      </td>
                      <td className="px-4 py-4 align-middle text-center text-emerald-600 font-medium tabular-nums">
                        {job.hiredCount}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-500 dark:text-white/70 text-xs whitespace-nowrap">
                        {job.deadline ? job.deadline.slice(0, 10) : "—"}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 text-xs whitespace-nowrap">
                        {job.salaryMin?.toLocaleString()}–{job.salaryMax?.toLocaleString()} {job.currency}
                      </td>
                      <td className="px-4 py-4 align-middle pr-6">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/recruitment/detail/${job.id}`)}
                            className="text-slate-500 dark:text-white/80 transition-all hover:text-teal-600 dark:hover:text-teal-300"
                            title={t("recruitment:view_pipeline")}
                          >
                            <FiEye className="h-4 w-4" />
                          </button>
                          {checkRoleAuth(edit_recruitment) && (
                            <button
                              type="button"
                              onClick={() => navigate(`/recruitment/edit/${job.id}`)}
                              className="text-slate-500 dark:text-white/80 transition-all hover:text-teal-600 dark:hover:text-teal-300"
                              title={t("edit")}
                            >
                              <AiOutlineEdit className="h-4 w-4" />
                            </button>
                          )}
                          {checkRoleAuth(delete_recruitment) && (
                            <button
                              type="button"
                              onClick={() => onDeleteJob(job)}
                              className="text-slate-500 dark:text-white/80 transition-all hover:text-red-600 dark:hover:text-red-400"
                              title={t("delete")}
                            >
                              <AiOutlineDelete className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </TableState>
              </tbody>
            </table>
          </div>
        </Table>
      )}

      {jobs.length > 0 && (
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

      <ActionPopup
        ref={jobDeleteRef}
        title={t("recruitment:delete_job")}
        description={t("recruitment:confirm_delete_job")}
        confirm={t("yes")}
        cancel={t("cancel")}
        onClick={onConfirmDeleteJob}
      />
    </div>
  );
};

export default Recruitment;
