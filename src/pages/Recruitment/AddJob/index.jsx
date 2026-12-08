import { useEffect, useMemo, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import RichTextEditor from "components/RichTextEditor";
import { SkeletonDetail } from "components/Skeleton";
import { jobStatusOptions, jobExperienceOptions } from "global/constant";
import { checkRoleAuth, formatAmount } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { fetchDesignationsDropdown, showDesignationDropdownOptions } from "store/slices/designationSlice";
import { fetchJobById, showCurrentJob, showCurrentJobLoading, clearCurrentJob, createJob, updateJob } from "store/slices/recruitmentSlice";
import { showUserData } from "store/slices/uniqueSlice";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";

const { add_recruitment, edit_recruitment } = alqadar_role_ids;

const AddJob = () => {
  const { t, i18n } = useTranslation();
  const isRTL = String(i18n.language || "").toLowerCase().startsWith("ar");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const designationDropdownOptions = useSelector(showDesignationDropdownOptions);
  const existing = useSelector(showCurrentJob);
  const loading = useSelector(showCurrentJobLoading);
  const userData = useSelector(showUserData);
  const tenantCurrency = userData?.currency || "SAR";
  const [submitting, setSubmitting] = useState(false);
  const [departmentOpts, setDepartmentOpts] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const query = buildQuery({ page: 1, limit: 500 });
      const res = await erpGet(`${erpUrls.departments}?${query}`);
      if (!cancelled && res?.success) {
        setDepartmentOpts((res.result || []).map((d) => ({ id: d.id, title: d.name })));
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (id) dispatch(fetchJobById(id));
    return () => dispatch(clearCurrentJob());
  }, [dispatch, id]);

  const [selDept, setSelDept] = useState(null);
  const [selDesignation, setSelDesignation] = useState(null);
  const [selStatus, setSelStatus] = useState(jobStatusOptions[0]);
  const [selExp, setSelExp] = useState(jobExperienceOptions[2]);

  // Designations belong to a single department, so the Job Title picker only
  // ever needs the backend's designations for whichever department is
  // selected — fetched fresh from the API on every department change,
  // never filtered out of a bulk client-side list.
  useEffect(() => {
    if (selDept?.id) dispatch(fetchDesignationsDropdown({ departmentId: selDept.id }));
  }, [dispatch, selDept]);

  const designationOpts = useMemo(
    () => designationDropdownOptions.map((d) => ({
      id: d.id,
      title: d.title,
      minSalary: d.minSalary,
      maxSalary: d.maxSalary,
    })),
    [designationDropdownOptions],
  );

  // Salary band is owned by Designation — resolve from the selected title
  // (fallback to the job snapshot only while edit-mode dropdown is still loading).
  const selectedDesignationSalary = useMemo(() => {
    const fromDropdown = designationOpts.find((d) => d.id === selDesignation?.id);
    if (fromDropdown) {
      return { min: fromDropdown.minSalary ?? 0, max: fromDropdown.maxSalary ?? 0 };
    }
    // Guard: `undefined === undefined` is true when both sides are unset, so
    // require a real existing job + designation id before reading salary fields.
    if (isEdit && existing && selDesignation?.id && existing.designationId === selDesignation.id) {
      return { min: existing.salaryMin ?? 0, max: existing.salaryMax ?? 0 };
    }
    return null;
  }, [designationOpts, selDesignation, isEdit, existing]);

  const { register, handleSubmit, reset, control, setValue, trigger, formState: { errors } } = useForm({
    defaultValues: { openings: 1, deadline: "", description: "", requirements: "" },
  });

  useEffect(() => {
    if (existing && isEdit) {
      reset({
        openings: existing.openings,
        deadline: existing.deadline ? existing.deadline.slice(0, 10) : "",
        description: existing.description,
        requirements: existing.requirements,
      });
      setSelDept(departmentOpts.find((d) => d.id === existing.departmentId) || null);
      setSelDesignation(
        existing.designationId
          ? { id: existing.designationId, title: existing.designationTitle || existing.title }
          : null,
      );
      setSelStatus(jobStatusOptions.find((s) => s.id === existing.status) || jobStatusOptions[0]);
      setSelExp(jobExperienceOptions.find((e) => e.id === existing.experience) || jobExperienceOptions[2]);
    }
  }, [existing, isEdit, departmentOpts, reset]);

  // Changing/clearing the department always drops the job title — a title
  // only makes sense under its parent department.
  const handleDeptChange = (v) => {
    const next = v?.id ? v : null;
    setSelDept(next);
    setSelDesignation(null);
    setValue("designationId", "");
    if (!next) setValue("departmentId", "");
  };

  const stripRichText = (html) =>
    (html || "").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();

  const onSubmit = async (data) => {
    const descriptionText = stripRichText(data.description);
    const requirementsText = stripRichText(data.requirements);
    if (!descriptionText) {
      toast.error(t("recruitment:err_description_required"));
      return;
    }
    if (descriptionText.length > 5000) {
      toast.error(t("recruitment:err_description_max"));
      return;
    }
    if (!requirementsText) {
      toast.error(t("recruitment:err_requirements_required"));
      return;
    }
    if (requirementsText.length > 5000) {
      toast.error(t("recruitment:err_requirements_max"));
      return;
    }
    // salaryMin/Max are derived server-side from the selected designation
    const payload = {
      ...data,
      openings: Number(data.openings) || 1,
      departmentId: selDept.id,
      designationId: selDesignation.id,
      status: selStatus?.id || "Open",
      experience: selExp?.id || "",
    };
    setSubmitting(true);
    try {
      if (isEdit) await dispatch(updateJob({ id, data: payload })).unwrap();
      else await dispatch(createJob(payload)).unwrap();
      toast.success(isEdit ? t("recruitment:job_updated") : t("recruitment:job_posted"));
      navigate("/recruitment");
    } catch (err) {
      toast.error(err || t("recruitment:something_went_wrong"));
    } finally {
      setSubmitting(false);
    }
  };

  const labelCls = "text-sm font-medium text-slate-700 dark:text-white/70 mb-1.5 block";
  const sH = "text-lg font-semibold text-slate-900 dark:text-white pb-2 mb-6 border-b border-slate-200 dark:border-white/10";

  if (isEdit && !checkRoleAuth(edit_recruitment)) return null;
  if (!isEdit && !checkRoleAuth(add_recruitment)) return null;

  if (isEdit && loading && !existing) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={9} />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
        <Button type="button" onClick={() => navigate("/recruitment")} icon={isRTL ? FiArrowRight : FiArrowLeft} className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-teal-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90 dark:hover:text-teal-300" iconClass="!text-lg" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{isEdit ? t("recruitment:edit_job_posting") : t("recruitment:post_new_job")}</h1>
          <p className="text-slate-500 dark:text-white/50 text-sm mt-1">{t("recruitment:form_desc")}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="bg-white dark:bg-white/10 rounded-3xl border border-slate-200 dark:border-white/20 p-8 border-l-4 !border-l-[var(--color-teal-500)] space-y-6">
        <h3 className={sH}>{t("recruitment:job_information")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <SelectDropdown
            label="department"
            data={departmentOpts}
            selected={selDept}
            setSelected={handleDeptChange}
            placeholder="recruitment:select_department"
            name="departmentId"
            valueKey="id"
            register={register}
            setValue={setValue}
            trigger={trigger}
            errors={errors}
            required
            classes="!h-[46px] !rounded-md"
          />
          <SelectDropdown
            label="recruitment:job_title"
            data={selDept?.id ? designationOpts : []}
            selected={selDesignation}
            setSelected={setSelDesignation}
            placeholder={selDept?.id ? "recruitment:select_job_title" : "recruitment:select_department_first"}
            emptyMessage={selDept?.id ? undefined : t("recruitment:select_department_first_msg")}
            name="designationId"
            valueKey="id"
            register={register}
            setValue={setValue}
            trigger={trigger}
            errors={errors}
            required
            disabled={!selDept?.id}
            classes="!h-[46px] !rounded-md"
          />
          <FormInput label={t("recruitment:number_of_openings")} name="openings" register={register} errors={errors} type="number" required min={1} max={100} placeholder="1" />
          <SelectDropdown
            label="recruitment:required_experience"
            data={jobExperienceOptions}
            selected={selExp}
            setSelected={(v) => setSelExp(v || jobExperienceOptions[2])}
            hideClear
            classes="!h-[46px] !rounded-md"
          />
          <div>
            <label className={labelCls}>{t("recruitment:salary_range")} ({tenantCurrency})</label>
            <input
              type="text"
              disabled
              readOnly
              value={
                selectedDesignationSalary
                  ? `${formatAmount(selectedDesignationSalary.min)} – ${formatAmount(selectedDesignationSalary.max)}`
                  : t("recruitment:salary_select_title_first")
              }
              className="h-[46px] w-full px-4 rounded-md border border-[#E0E5F2] dark:border-white/20 bg-slate-50 dark:bg-white/5 text-sm text-slate-500 dark:text-white/50 cursor-not-allowed"
            />
            {selDesignation && (
              <p className="mt-1 text-xs text-slate-400 dark:text-white/40">{t("recruitment:salary_from_designation")}</p>
            )}
          </div>
          <SelectDropdown
            label="recruitment:currency"
            data={[{ id: tenantCurrency, title: tenantCurrency }]}
            selected={{ id: tenantCurrency, title: tenantCurrency }}
            setSelected={() => {}}
            hideClear
            disabled
            classes="!h-[46px] !rounded-md"
          />
          <FormInput
            label={t("recruitment:application_deadline")}
            name="deadline"
            type="date"
            register={register}
            errors={errors}
            required
            min={new Date().toISOString().split("T")[0]}
            inputClass="!h-[46px] !rounded-xl"
          />
          <SelectDropdown
            label="status"
            data={jobStatusOptions}
            selected={selStatus}
            setSelected={(v) => setSelStatus(v || jobStatusOptions[0])}
            hideClear
            classes="!h-[46px] !rounded-md"
          />
          <div className="md:col-span-2 lg:col-span-3">
            <label className={labelCls}>{t("recruitment:job_description")}</label>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <RichTextEditor
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t("recruitment:description_placeholder")}
                />
              )}
            />
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label className={labelCls}>{t("recruitment:requirements")}</label>
            <Controller
              name="requirements"
              control={control}
              render={({ field }) => (
                <RichTextEditor
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t("recruitment:requirements_placeholder")}
                />
              )}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 justify-end pt-6 border-t border-slate-200 dark:border-white/20">
          <Button type="button" title={t("cancel")} onClick={() => navigate("/recruitment")} className="!rounded-md !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white" />
          <Button type="submit" title={isEdit ? t("recruitment:update_job") : t("recruitment:post_job")} btn="primary" disabled={submitting} className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0" />
        </div>
      </form>
    </div>
  );
};

export default AddJob;
