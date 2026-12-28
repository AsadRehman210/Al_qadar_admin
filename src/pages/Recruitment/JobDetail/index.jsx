import EmptyResult from "components/EmptyResult";
import { localTodayIso } from "global/today";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { TabGroup, TabList, Tab, TabPanels, TabPanel } from "@headlessui/react";
import { FiArrowLeft, FiArrowRight, FiEdit2, FiBriefcase, FiUsers, FiList, FiPlus, FiAlertCircle } from "react-icons/fi";
import { AiOutlineDelete } from "react-icons/ai";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import PhoneNumberInput from "components/PhoneNumberInput";
import RichTextContent from "components/RichTextContent";
import ActionPopup from "components/ActionPopup";
import SelectDropdown from "components/SelectDropdown";
import Pagination from "components/Pagination";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { recruitmentStageOptions, jobExperienceOptions, tableRows } from "global/constant";
const STAGE_PIPELINE = recruitmentStageOptions.map((s) => s.id);
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { useListFilters } from "hooks/useListFilters";
import {
  fetchJobById,
  showCurrentJob,
  showCurrentJobLoading,
  clearCurrentJob,
  fetchCandidatesByJob,
  showCandidatesByJob,
  showCandidatesByJobTotal,
  showCandidatesByJobPipeline,
  showCandidatesByJobLoading,
  applyCandidate,
  updateCandidateStage,
  hireCandidate,
  deleteJob,
  deleteCandidate,
} from "store/slices/recruitmentSlice";
import JobStatusMenu from "../JobStatusMenu";
import { SkeletonDetail, SkeletonTable, SkeletonCards } from "components/Skeleton";

const {
  view_recruitment,
  edit_recruitment,
  delete_recruitment,
  view_candidate,
  add_candidate,
  edit_candidate,
  delete_candidate,
} = alqadar_role_ids;

const stageColor = (s) => {
  if (s === "Hired") return "bg-emerald-100 text-emerald-700";
  if (s === "Offer") return "bg-blue-100 text-blue-700";
  if (s === "Interview") return "bg-purple-100 text-purple-700";
  if (s === "Screening") return "bg-amber-100 text-amber-700";
  if (s === "Rejected") return "bg-red-100 text-red-700";
  return "bg-slate-100 text-slate-500";
};

const nextStage = (current) => {
  const idx = STAGE_PIPELINE.indexOf(current);
  if (idx < 0 || idx >= STAGE_PIPELINE.length - 2) return null; // Hired / Rejected are final
  return STAGE_PIPELINE[idx + 1];
};

const stageLabel = (t, stage) => {
  const opt = recruitmentStageOptions.find((o) => o.id === stage);
  return opt ? t(opt.title) : stage;
};

const experienceLabel = (t, value) => {
  const opt = jobExperienceOptions.find((o) => o.id === value);
  return opt ? t(opt.title) : value;
};

const InfoRow = ({ label, value }) => (
  <div className="flex flex-col sm:flex-row sm:items-start gap-1 py-3 border-b border-slate-100 dark:border-white/10 last:border-0 min-w-0">
    <span className="text-sm text-slate-500 dark:text-white/50 sm:w-40 shrink-0">{label}</span>
    <span className="text-sm font-medium text-slate-900 dark:text-white min-w-0 flex-1 break-words">{value || "—"}</span>
  </div>
);

// Add Candidate inline form
const AddCandidateForm = ({ jobId, onSaved, onCancel, reloadCandidates }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const {
    register,
    handleSubmit,
    setValue,
    trigger,
    formState: { errors },
  } = useForm({
    mode: "onChange",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      experience: "",
      currentCompany: "",
      notes: "",
    },
  });

  const onSubmit = async (data) => {
    if (!data.name?.trim() || data.name.trim().length < 2) {
      toast.error(t("recruitment:name_required"));
      return;
    }
    if (!data.email) {
      toast.error(t("recruitment:email_required"));
      return;
    }
    try {
      await dispatch(applyCandidate({ ...data, jobId })).unwrap();
      await reloadCandidates?.();
      toast.success(t("recruitment:candidate_added"));
      onSaved?.();
    } catch (err) {
      toast.error(err || t("recruitment:candidate_add_failed"));
    }
  };

  return (
    <div className="bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/20 rounded-2xl p-6 mb-5">
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-semibold text-slate-900 dark:text-white">{t("recruitment:add_candidate")}</h4>
        <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-600 text-xl">×</button>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <FormInput
          label={t("recruitment:full_name")}
          labelClass="!text-xs font-medium text-slate-600 dark:text-white/60"
          name="name"
          register={register}
          errors={errors}
          required
          pattern={/[a-zA-Z\s.'-]/}
          minLength={2}
          maxLength={150}
          placeholder={t("recruitment:ph_candidate_name")}
          inputClass="!h-10 !rounded-lg"
        />
        <FormInput
          label={t("recruitment:email")}
          labelClass="!text-xs font-medium text-slate-600 dark:text-white/60"
          name="email"
          register={register}
          errors={errors}
          required
          type="email"
          placeholder={t("recruitment:ph_email")}
          inputClass="!h-10 !rounded-lg"
        />
        <PhoneNumberInput
          label={t("recruitment:phone")}
          labelClass="!text-xs font-medium text-slate-600 dark:text-white/60"
          name="phone"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          required
          inputClass="!h-10 !rounded-lg"
        />
        <FormInput
          label={t("recruitment:experience")}
          labelClass="!text-xs font-medium text-slate-600 dark:text-white/60"
          name="experience"
          register={register}
          errors={errors}
          pattern={/[0-9.]/}
          maxLength={10}
          placeholder={t("recruitment:ph_experience")}
          inputClass="!h-10 !rounded-lg"
        />
        <FormInput
          label={t("recruitment:current_company")}
          labelClass="!text-xs font-medium text-slate-600 dark:text-white/60"
          name="currentCompany"
          register={register}
          errors={errors}
          pattern={/[a-zA-Z0-9\s.'-]/}
          maxLength={150}
          placeholder={t("recruitment:ph_company")}
          inputClass="!h-10 !rounded-lg"
        />
        <FormInput
          label={t("recruitment:notes")}
          labelClass="!text-xs font-medium text-slate-600 dark:text-white/60"
          name="notes"
          register={register}
          errors={errors}
          maxLength={500}
          placeholder={t("recruitment:ph_notes")}
          inputClass="!h-10 !rounded-lg"
        />
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" className="h-10 px-5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium">{t("recruitment:add_candidate")}</button>
          <button type="button" onClick={onCancel} className="h-10 px-4 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white text-sm font-medium">{t("cancel")}</button>
        </div>
      </form>
    </div>
  );
};

// Hire confirmation inline form — the designation (and department) come from
// the job posting itself now, so only the joining date needs to be captured
// here to create the real Employee record.
const HireForm = ({ candidate, onDone, onCancel, reloadCandidates }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [joiningDate, setJoiningDate] = useState(() => localTodayIso());
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (!joiningDate) { toast.error(t("recruitment:joining_date_required")); return; }
    setSubmitting(true);
    try {
      await dispatch(hireCandidate({
        id: candidate.id,
        data: { joiningDate },
      })).unwrap();
      await reloadCandidates?.();
      toast.success(t("recruitment:hire_success", { name: candidate.name }));
      onDone?.();
    } catch (err) {
      toast.error(err || t("recruitment:hire_failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-2xl p-5 mt-2">
      <p className="text-sm font-semibold text-slate-800 dark:text-white mb-3">{t("recruitment:hire_title", { name: candidate.name })}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormInput
          label={t("recruitment:joining_date")}
          labelClass="!text-xs font-medium text-slate-600 dark:text-white/60"
          type="date"
          required
          value={joiningDate}
          onValueChange={setJoiningDate}
          inputClass="!h-10 !rounded-lg"
        />
      </div>
      <div className="flex gap-2 mt-4">
        <button type="button" disabled={submitting} onClick={handleConfirm} className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium disabled:opacity-50">{t("recruitment:confirm_hire")}</button>
        <button type="button" onClick={onCancel} className="h-9 px-4 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white text-sm font-medium">{t("cancel")}</button>
      </div>
    </div>
  );
};

const JobDetail = () => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.dir() === "rtl";
  const AdvanceIcon = isRTL ? FiArrowLeft : FiArrowRight;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();

  const job = useSelector(showCurrentJob);
  const jobLoading = useSelector(showCurrentJobLoading);
  const candidates = useSelector(showCandidatesByJob(id));
  const candidatesTotal = useSelector(showCandidatesByJobTotal(id));
  const pipelineCandidates = useSelector(showCandidatesByJobPipeline(id));
  const candidatesLoading = useSelector(showCandidatesByJobLoading);
  const [showAdd, setShowAdd] = useState(false);
  const [hiringCandidateId, setHiringCandidateId] = useState(null);
  const [pipelinePending, setPipelinePending] = useState(null);
  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [tabIndex, setTabIndex] = useState(0);
  const pipelineLoadedRef = useRef(false);
  const jobDeleteRef = useRef();
  const candidateDeleteRef = useRef();
  const pipelineActionRef = useRef();

  const canViewCandidates = checkRoleAuth(view_candidate);
  // Tabs: 0 Job Info, 1 Candidates, 2 Pipeline (last two only when view_candidate).
  const pipelineTabIndex = canViewCandidates ? 2 : -1;

  const [filters, setFilters] = useListFilters(`recruitment-job-candidates-${id}`, {
    page: 1,
    limitId: tableRows[0].id,
  });
  const { page } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];
  const totalPages = Math.max(1, Math.ceil((candidatesTotal || 0) / selRows.id) || 1);

  const refreshTable = () =>
    dispatch(fetchCandidatesByJob({ jobId: id, page, limit: selRows.id }));
  const refreshPipeline = () =>
    dispatch(fetchCandidatesByJob({ jobId: id, page: 1, limit: 1000, forPipeline: true }));
  const reloadCandidates = async () => {
    // A hire can auto-close the job (all openings filled) — refresh its
    // header/status along with the candidate lists.
    const tasks = [refreshTable(), dispatch(fetchJobById(id))];
    // Avoid a second /job/:id?limit=1000 call until Pipeline tab was opened.
    if (pipelineLoadedRef.current) tasks.push(refreshPipeline());
    await Promise.all(tasks);
  };

  useEffect(() => {
    dispatch(fetchJobById(id));
    pipelineLoadedRef.current = false;
    setTabIndex(0);
    return () => dispatch(clearCurrentJob());
  }, [dispatch, id]);

  useEffect(() => {
    if (!canViewCandidates) return;
    refreshTable();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, id, page, selRows.id, canViewCandidates]);

  useEffect(() => {
    if (tabIndex !== pipelineTabIndex || !id) return;
    pipelineLoadedRef.current = true;
    refreshPipeline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabIndex, pipelineTabIndex, id]);

  // Only skeleton the first load — stage changes refetch the same list and
  // should leave the already-rendered rows in place.
  const candidatesPending = candidatesLoading && candidates.length === 0 && !candidatesTotal;
  const pipelinePendingLoad = candidatesLoading && pipelineCandidates.length === 0 && pipelineLoadedRef.current;
  const showCandidateActions = checkRoleAuth(edit_candidate) || checkRoleAuth(delete_candidate);

  const openPipelineConfirm = (pending) => {
    setPipelinePending(pending);
    // Open after state commit so ActionPopup title/description props are ready.
    queueMicrotask(() => pipelineActionRef.current?.openModal?.(pending.candidate));
  };

  const requestAdvance = (candidate, stage) => {
    if (stage === "Hired") {
      openPipelineConfirm({ type: "hire", candidate });
      return;
    }
    openPipelineConfirm({ type: "advance", candidate, stage });
  };

  const requestReject = (candidate) => {
    openPipelineConfirm({ type: "reject", candidate });
  };

  const onConfirmPipelineAction = async () => {
    if (!pipelinePending) return;
    const { type, candidate, stage } = pipelinePending;
    setPipelineLoading(true);
    try {
      if (type === "hire") {
        setHiringCandidateId(candidate.id);
      } else if (type === "reject") {
        await dispatch(updateCandidateStage({ id: candidate.id, stage: "Rejected" })).unwrap();
        await reloadCandidates();
        toast.success(t("recruitment:candidate_rejected"));
      } else if (type === "advance") {
        await dispatch(updateCandidateStage({ id: candidate.id, stage })).unwrap();
        await reloadCandidates();
        toast.success(t("recruitment:candidate_moved", { stage: stageLabel(t, stage) }));
      }
    } catch (err) {
      if (type === "reject") toast.error(err || t("recruitment:candidate_reject_failed"));
      else toast.error(err || t("recruitment:candidate_stage_failed"));
    } finally {
      setPipelineLoading(false);
      pipelineActionRef.current?.closeModal?.();
      setPipelinePending(null);
    }
  };

  const pipelinePopupCopy = useMemo(() => {
    if (!pipelinePending) {
      return { title: "", description: "", confirmClass: "" };
    }
    const name = pipelinePending.candidate?.name || "";
    if (pipelinePending.type === "reject") {
      return {
        title: t("recruitment:confirm_reject_title"),
        description: t("recruitment:confirm_reject_desc", { name }),
        confirmClass: "",
      };
    }
    if (pipelinePending.type === "hire") {
      return {
        title: t("recruitment:confirm_hire_prompt_title"),
        description: t("recruitment:confirm_hire_prompt_desc", { name }),
        confirmClass: "!bg-[var(--color-teal-500)] !border-[var(--color-teal-500)]",
      };
    }
    return {
      title: t("recruitment:confirm_advance_title"),
      description: t("recruitment:confirm_advance_desc", {
        name,
        stage: stageLabel(t, pipelinePending.stage),
      }),
      confirmClass: "!bg-[var(--color-teal-500)] !border-[var(--color-teal-500)]",
    };
  }, [pipelinePending, t]);

  const onDeleteJob = () => jobDeleteRef.current?.openModal?.(job);
  const onConfirmDeleteJob = async (row) => {
    try {
      const deleted = await dispatch(deleteJob(row.id)).unwrap();
      toast.success(deleted?.message || t("recruitment:job_deleted"));
      navigate("/recruitment");
    } catch (err) {
      toast.error(err || t("recruitment:job_delete_failed"));
    }
    jobDeleteRef.current?.closeModal?.();
  };

  const onDeleteCandidate = (candidate) => candidateDeleteRef.current?.openModal?.(candidate);
  const onConfirmDeleteCandidate = async (candidate) => {
    try {
      const deleted = await dispatch(deleteCandidate(candidate.id)).unwrap();
      toast.success(deleted?.message || t("recruitment:candidate_deleted"));
      await reloadCandidates();
      if (hiringCandidateId === candidate.id) setHiringCandidateId(null);
    } catch (err) {
      toast.error(err || t("recruitment:candidate_delete_failed"));
    }
    candidateDeleteRef.current?.closeModal?.();
  };

  if (!checkRoleAuth(view_recruitment)) return null;

  if (jobLoading && !job) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={4} />
        <SkeletonDetail fields={9} />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
        <FiAlertCircle size={48} className="text-red-400" />
        <p className="text-lg text-slate-500">{t("recruitment:job_not_found")}</p>
        <Button type="button" title={t("back")} onClick={() => navigate("/recruitment")} btn="primary" />
      </div>
    );
  }

  const departmentName = job.departmentName || "—";
  const tabCls = ({ selected }) =>
    `flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all outline-none ${selected ? "bg-[var(--color-teal-500)] text-white shadow-sm" : "text-slate-600 dark:text-white/60 hover:bg-slate-100 dark:hover:bg-white/10"}`;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start gap-4 dark:text-white">
        <Button type="button" onClick={() => navigate("/recruitment")} icon={isRTL ? FiArrowRight : FiArrowLeft} className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-teal-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90 dark:hover:text-teal-300 mt-1" iconClass="!text-lg" />
        <div className="flex-1 min-w-[200px]">
          <div className="flex flex-wrap items-center gap-3 mb-1">
            <h1 className="text-3xl font-bold tracking-tight">{job.title}</h1>
            <JobStatusMenu jobId={job.id} status={job.status} size="md" onChanged={() => dispatch(fetchJobById(id))} />
          </div>
          <p className="text-slate-500 dark:text-white/50 text-sm">
            {t("recruitment:meta_line", {
              code: job.jobCode,
              department: departmentName,
              openings: t("recruitment:openings_count", { count: job.openings }),
              deadline: `${t("recruitment:deadline")}: ${job.deadline ? job.deadline.slice(0, 10) : "—"}`,
            })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {checkRoleAuth(edit_recruitment) && (
            <Button type="button" title={t("recruitment:edit_job")} icon={FiEdit2} onClick={() => navigate(`/recruitment/edit/${id}`)} btn="primary" className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0" />
          )}
          {checkRoleAuth(delete_recruitment) && (
            <Button
              type="button"
              title={t("delete")}
              icon={AiOutlineDelete}
              onClick={onDeleteJob}
              className="!rounded-md !bg-white dark:!bg-white/10 !text-slate-700 dark:!text-white !border !border-slate-200 dark:!border-white/20 hover:!text-red-600 dark:hover:!text-red-400"
            />
          )}
        </div>
      </div>

      <TabGroup selectedIndex={tabIndex} onChange={setTabIndex}>
        <TabList className="flex flex-wrap gap-1 p-1.5 bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 mb-6">
          <Tab className={tabCls}><FiBriefcase size={14} />{t("recruitment:job_info")}</Tab>
          {canViewCandidates && (
            <Tab className={tabCls}><FiUsers size={14} />{t("recruitment:candidates")} <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">{candidatesTotal}</span></Tab>
          )}
          {canViewCandidates && (
            <Tab className={tabCls}><FiList size={14} />{t("recruitment:pipeline")}</Tab>
          )}
        </TabList>

        <TabPanels>
          {/* Job Info */}
          <TabPanel>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                <h3 className="font-semibold text-slate-900 dark:text-white mb-4">{t("recruitment:job_details")}</h3>
                <InfoRow label={t("recruitment:job_code")} value={job.jobCode} />
                <InfoRow label={t("recruitment:title_label")} value={job.title} />
                <InfoRow label={t("department")} value={departmentName} />
                <InfoRow label={t("recruitment:openings")} value={job.openings} />
                <InfoRow label={t("recruitment:experience")} value={experienceLabel(t, job.experience)} />
                <InfoRow label={t("recruitment:salary")} value={job.salaryMin || job.salaryMax ? `${[job.salaryMin, job.salaryMax].filter(Boolean).map((v) => v.toLocaleString()).join(" – ")} ${job.currency || ""}` : "—"} />
                <InfoRow label={t("recruitment:deadline")} value={job.deadline ? job.deadline.slice(0, 10) : null} />
                <InfoRow label={t("recruitment:posted")} value={job.createdAt ? job.createdAt.slice(0, 10) : null} />
                <InfoRow label={t("created_by")} value={job.createdByName} />
                <InfoRow label={t("updated_by")} value={job.updatedByName} />
              </div>
              <div className="space-y-4">
                <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-3">{t("recruitment:description")}</h3>
                  <RichTextContent html={job.description} className="text-sm text-slate-600 dark:text-white/70 leading-relaxed" />
                </div>
                <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-3">{t("recruitment:requirements")}</h3>
                  <RichTextContent html={job.requirements} className="text-sm text-slate-600 dark:text-white/70 leading-relaxed" />
                </div>
              </div>
            </div>
          </TabPanel>

          {/* Candidates */}
          {checkRoleAuth(view_candidate) && (
          <TabPanel>
            {checkRoleAuth(add_candidate) && (
            <div className="flex justify-end mb-4">
              <button onClick={() => setShowAdd(!showAdd)} className="flex items-center gap-2 h-9 px-4 rounded-xl bg-[var(--color-teal-500)] hover:bg-[var(--color-teal-600)] text-white text-sm font-medium">
                <FiPlus size={14} />{t("recruitment:add_candidate")}
              </button>
            </div>
            )}
            {checkRoleAuth(add_candidate) && showAdd && (
              <AddCandidateForm
                jobId={job.id}
                onSaved={() => setShowAdd(false)}
                onCancel={() => setShowAdd(false)}
                reloadCandidates={reloadCandidates}
              />
            )}
            {candidatesPending ? (
              <SkeletonTable rows={5} columns={7} />
            ) : (
            <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-slate-500 dark:text-white/40 border-b border-slate-100 dark:border-white/10">
                      <th className="px-6 py-3">{t("sr_no")}</th>
                      <th className="px-4 py-3">{t("recruitment:name")}</th>
                      <th className="px-4 py-3">{t("recruitment:email")}</th>
                      <th className="px-4 py-3">{t("recruitment:experience")}</th>
                      <th className="px-4 py-3">{t("recruitment:current_co")}</th>
                      <th className="px-4 py-3">{t("recruitment:applied")}</th>
                      <th className="px-4 py-3">{t("recruitment:stage")}</th>
                      {showCandidateActions && <th className="px-4 py-3">{t("recruitment:actions")}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.length === 0 ? (
                      <tr><td colSpan={showCandidateActions ? 8 : 7}><EmptyResult compact icon={FiUsers} title={t("recruitment:no_candidates")} /></td></tr>
                    ) : candidates.map((c, idx) => {
                      const next = nextStage(c.stage);
                      const srNo = (page - 1) * selRows.id + idx + 1;
                      return (
                        <Fragment key={c.id}>
                          <tr className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5">
                            <td className="px-6 py-3 text-slate-500 tabular-nums">{srNo}</td>
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{c.name}</td>
                            <td className="px-4 py-3 text-slate-500">{c.email}</td>
                            <td className="px-4 py-3 text-slate-500">{c.experience}</td>
                            <td className="px-4 py-3 text-slate-500">{c.currentCompany || "—"}</td>
                            <td className="px-4 py-3 text-slate-400">{c.createdAt ? c.createdAt.slice(0, 10) : "—"}</td>
                            <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${stageColor(c.stage)}`}>{stageLabel(t, c.stage)}</span></td>
                            {showCandidateActions && (
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {checkRoleAuth(edit_candidate) && next && c.stage !== "Rejected" && (
                                  <button onClick={() => requestAdvance(c, next)} className="flex items-center gap-1 text-xs text-teal-600 dark:text-teal-400 hover:underline font-medium">
                                    <AdvanceIcon size={11} />{stageLabel(t, next)}
                                  </button>
                                )}
                                {checkRoleAuth(edit_candidate) && !["Hired", "Rejected"].includes(c.stage) && (
                                  <button onClick={() => requestReject(c)} className="text-xs text-red-400 hover:text-red-600 hover:underline">{t("recruitment:reject")}</button>
                                )}
                                {checkRoleAuth(delete_candidate) && c.stage !== "Hired" && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteCandidate(c)}
                                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                                    title={t("recruitment:delete_candidate")}
                                  >
                                    <AiOutlineDelete className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                            )}
                          </tr>
                          {checkRoleAuth(edit_candidate) && hiringCandidateId === c.id && (
                            <tr>
                              <td colSpan={8} className="px-6 pb-4">
                                <HireForm
                                  candidate={c}
                                  onDone={() => setHiringCandidateId(null)}
                                  onCancel={() => setHiringCandidateId(null)}
                                  reloadCandidates={reloadCandidates}
                                />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {candidatesTotal > 0 && (
                <div className="flex items-center flex-wrap gap-4 px-6 py-5 border-t border-slate-100 dark:border-white/10 [&_.pagination_li.selected_a]:!bg-gradient-to-br [&_.pagination_li.selected_a]:!from-teal-500 [&_.pagination_li.selected_a]:!to-teal-600 [&_.pagination_li.selected_a]:!border-transparent [&_.pagination_li.selected_a]:!text-white [&_.pagination_li_a:hover]:!text-teal-600 [&_.pagination_li_a:hover]:!bg-teal-50 dark:[&_.pagination_li_a:hover]:!border-teal-500 dark:[&_.pagination_li_a:hover]:!text-teal-300 dark:[&_.pagination_li_a:hover]:!bg-teal-500/20">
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
                      forcePage={Math.min(page, totalPages) - 1}
                      renderOnZeroPageCount={null}
                      containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
            )}
          </TabPanel>
          )}

          {/* Pipeline Kanban */}
          {checkRoleAuth(view_candidate) && (
          <TabPanel>
            {pipelinePendingLoad ? (
              <SkeletonCards count={6} columns="grid-cols-2 md:grid-cols-3 lg:grid-cols-6" />
            ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {STAGE_PIPELINE.map((stage) => {
                const stageCands = pipelineCandidates.filter((c) => c.stage === stage);
                return (
                  <div key={stage} className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 min-h-[200px]">
                    <div className={`px-3 py-2 rounded-t-2xl text-xs font-semibold text-center ${stageColor(stage)}`}>{stageLabel(t, stage)} ({stageCands.length})</div>
                    <div className="p-2 space-y-2">
                      {stageCands.map((c) => (
                        <div key={c.id} className="bg-slate-50 dark:bg-white/5 rounded-xl p-2.5 border border-slate-100 dark:border-white/10">
                          <p className="text-xs font-medium text-slate-900 dark:text-white">{c.name}</p>
                          <p className="text-xs text-slate-400">{c.currentCompany || c.email}</p>
                          {checkRoleAuth(edit_candidate) && stage !== "Hired" && stage !== "Rejected" && (
                            <div className="flex gap-1 mt-1.5">
                              {nextStage(stage) && <button onClick={() => requestAdvance(c, nextStage(stage))} className="flex-1 text-[10px] bg-teal-100 text-teal-700 rounded py-0.5">→ {stageLabel(t, nextStage(stage))}</button>}
                            </div>
                          )}
                        </div>
                      ))}
                      {stageCands.length === 0 && <p className="text-xs text-slate-300 text-center py-4">{t("recruitment:empty")}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
            )}
            {checkRoleAuth(edit_candidate) && hiringCandidateId && candidates.find((c) => c.id === hiringCandidateId) && (
              <HireForm
                candidate={candidates.find((c) => c.id === hiringCandidateId)}
                onDone={() => setHiringCandidateId(null)}
                onCancel={() => setHiringCandidateId(null)}
              />
            )}
          </TabPanel>
          )}
        </TabPanels>
      </TabGroup>

      <ActionPopup
        ref={jobDeleteRef}
        title={t("recruitment:delete_job")}
        description={t("recruitment:confirm_delete_job")}
        confirm={t("yes")}
        cancel={t("cancel")}
        onClick={onConfirmDeleteJob}
      />
      <ActionPopup
        ref={candidateDeleteRef}
        title={t("recruitment:delete_candidate")}
        description={t("recruitment:confirm_delete_candidate")}
        confirm={t("yes")}
        cancel={t("cancel")}
        onClick={onConfirmDeleteCandidate}
      />
      <ActionPopup
        ref={pipelineActionRef}
        title={pipelinePopupCopy.title}
        description={pipelinePopupCopy.description}
        confirm={t("yes")}
        cancel={t("cancel")}
        loading={pipelineLoading}
        confirmClass={pipelinePopupCopy.confirmClass}
        onClick={onConfirmPipelineAction}
      />
    </div>
  );
};

export default JobDetail;
