import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { FiArrowLeft, FiArrowRight, FiPlus, FiTrash2 } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import PaginatedSelectBox from "components/PaginatedSelectBox";
import { SkeletonDetail } from "components/Skeleton";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { appraisalCycleOptions, kpiCategoryOptions } from "global/constant";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import {
  fetchAppraisalById,
  createAppraisal,
  updateAppraisal,
  showCurrentAppraisal,
  showCurrentAppraisalLoading,
  clearCurrentAppraisal,
} from "store/slices/performanceSlice";

const { add_performance, edit_performance } = alqadar_role_ids;
const EDITABLE_STATUSES = ["Draft"];

const currentYear = new Date().getFullYear();
const yearOpts = [currentYear - 1, currentYear, currentYear + 1].map((y) => ({ id: y, title: String(y) }));

const AddAppraisal = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const isRTL = i18n.language === "ar";

  const existing = useSelector(showCurrentAppraisal);
  const loading = useSelector(showCurrentAppraisalLoading);

  const [selEmployee, setSelEmployee] = useState(null);
  const [selReviewer, setSelReviewer] = useState(null);
  const [selDept, setSelDept] = useState(null);
  const [selCycle, setSelCycle] = useState(appraisalCycleOptions.find((c) => c.id === "Annual") || appraisalCycleOptions[0]);
  const [selYear, setSelYear] = useState(yearOpts.find((y) => y.id === currentYear) || yearOpts[1]);
  const [submitting, setSubmitting] = useState(false);
  const [kpis, setKpis] = useState([
    { category: "Productivity", goal: "", targetScore: 5, weight: 20 },
    { category: "Quality", goal: "", targetScore: 5, weight: 20 },
  ]);

  const loadEmployeeOptions = useCallback(async ({ page, size, search }) => {
    const query = buildQuery({ page, limit: size, search, status: "active,probation" });
    const res = await erpGet(`${erpUrls.employees}?${query}`);
    if (!res?.success) return { options: [], hasNextPage: false };
    return {
      options: (res.result || []).map((e) => ({
        value: e.id,
        label: `${e.first_name || ""} ${e.last_name || ""}`.trim() || e.employeeCode || e.id,
        meta: e,
      })),
      hasNextPage: page < (res.total_pages || 0),
    };
  }, []);

  const loadDepartmentOptions = useCallback(async ({ page, size, search }) => {
    const query = buildQuery({ page, limit: size, search });
    const res = await erpGet(`${erpUrls.departments}?${query}`);
    if (!res?.success) return { options: [], hasNextPage: false };
    return {
      options: (res.result || []).map((d) => ({
        value: d.name,
        label: d.name,
      })),
      hasNextPage: page < (res.total_pages || 0),
    };
  }, []);

  useEffect(() => {
    if (id) dispatch(fetchAppraisalById(id));
    return () => dispatch(clearCurrentAppraisal());
  }, [id, dispatch]);

  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    defaultValues: { period: "", selfComment: "" },
  });

  useEffect(() => {
    if (!isEdit || !existing || existing.id !== id) return;
    if (!EDITABLE_STATUSES.includes(existing.status)) {
      toast.error(t("performance:not_editable"));
      navigate("/performance");
      return;
    }
    reset({ period: existing.period || "", selfComment: existing.selfComment || "" });
    setSelCycle(appraisalCycleOptions.find((c) => c.id === existing.cycle) || appraisalCycleOptions[0]);
    setSelYear(yearOpts.find((y) => y.id === existing.year) || yearOpts.find((y) => y.id === currentYear));
    setSelEmployee(
      existing.employeeId
        ? { value: existing.employeeId, label: existing.employeeName || existing.employeeId }
        : null,
    );
    setSelReviewer(
      existing.reviewerId
        ? { value: existing.reviewerId, label: existing.reviewerName || existing.reviewerId }
        : null,
    );
    setSelDept(
      existing.department
        ? { value: existing.department, label: existing.department }
        : null,
    );
    if (existing.kpis?.length) {
      setKpis(existing.kpis.map((k) => ({
        category: k.category || "Productivity",
        goal: k.goal || "",
        targetScore: k.targetScore || 5,
        weight: k.weight || 10,
        id: k.id,
      })));
    }
  }, [existing, isEdit, id, reset, navigate, t]);

  // Picking an employee pre-fills their department (still editable).
  const onEmployeeChange = (opt) => {
    setSelEmployee(opt);
    const dep = opt?.meta?.departmentId;
    const depName = (dep && typeof dep === "object" ? dep.name : null) || opt?.meta?.departmentName || null;
    if (depName) setSelDept({ value: depName, label: depName });
  };

  const addKpi = () => setKpis((p) => [...p, { category: "Productivity", goal: "", targetScore: 5, weight: 10 }]);
  const removeKpi = (i) => setKpis((p) => p.filter((_, idx) => idx !== i));
  const updateKpi = (i, k, v) => setKpis((p) => p.map((item, idx) => (idx === i ? { ...item, [k]: v } : item)));

  const totalWeight = kpis.reduce((s, k) => s + Number(k.weight || 0), 0);
  const weightValid = totalWeight === 100;
  const isSelfReview = selEmployee && selReviewer && selEmployee.value === selReviewer.value;
  const canSubmit = !!selEmployee && !!selReviewer && weightValid && !isSelfReview && !submitting;

  // Field-level validation failed (e.g. a KPI goal left empty): say what's
  // missing instead of silently doing nothing.
  const onInvalid = () => {
    if (!selEmployee) return toast.error(t("performance:err_select_employee"));
    if (!selReviewer) return toast.error(t("performance:err_select_reviewer"));
    return toast.error(t("performance:err_kpi_goal"));
  };

  const onSubmit = async (data) => {
    if (!selEmployee) { toast.error(t("performance:err_select_employee")); return; }
    if (!selReviewer) { toast.error(t("performance:err_select_reviewer")); return; }
    if (isSelfReview) { toast.error(t("performance:err_self_review")); return; }
    if (kpis.some((k) => !k.goal?.trim() || k.goal.trim().length < 5)) {
      toast.error(t("performance:err_kpi_goal"));
      return;
    }
    if (!weightValid) { toast.error(t("performance:err_weight_total", { total: totalWeight })); return; }

    const payload = {
      ...data,
      employeeId: selEmployee.value,
      employeeName: selEmployee.label,
      reviewerId: selReviewer.value,
      reviewerName: selReviewer.label,
      department: selDept?.value || "",
      cycle: selCycle?.id || "Annual",
      year: selYear?.id || currentYear,
      kpis: kpis.map((k, i) => ({
        id: k.id || `kpi-${i + 1}`,
        category: k.category,
        goal: k.goal,
        targetScore: k.targetScore,
        weight: Number(k.weight) || 0,
        achievedScore: null,
        comments: "",
      })),
    };

    setSubmitting(true);
    try {
      if (isEdit) {
        await dispatch(updateAppraisal({ id, data: payload })).unwrap();
        toast.success(t("performance:appraisal_updated"));
      } else {
        await dispatch(createAppraisal(payload)).unwrap();
        toast.success(t("performance:appraisal_created"));
      }
      navigate("/performance");
    } catch (err) {
      toast.error(err || t("performance:save_failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const sH = "text-lg font-semibold text-slate-900 dark:text-white pb-2 mb-6 border-b border-slate-200 dark:border-white/10";

  if (isEdit ? !checkRoleAuth(edit_performance) : !checkRoleAuth(add_performance)) return null;

  if (isEdit && loading && (!existing || existing.id !== id)) {
    return <SkeletonDetail fields={8} />;
  }

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/performance")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90"
            iconClass="!text-lg"
          />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {isEdit ? t("performance:edit_appraisal") : t("performance:new_appraisal")}
            </h1>
            <p className="text-slate-500 dark:text-white/50 text-sm mt-1">{t("performance:appraisal_setup_desc")}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
          <div className="bg-white dark:bg-white/10 rounded-3xl border border-slate-200 dark:border-white/20 p-8 border-l-4 !border-l-[var(--color-teal-500)]">
            <h3 className={sH}>{t("performance:appraisal_details")}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <PaginatedSelectBox
                label={t("performance:employee_label")}
                required
                loadOptions={loadEmployeeOptions}
                value={selEmployee?.value || null}
                selectedOption={selEmployee}
                onOptionChange={onEmployeeChange}
                placeholder={t("performance:select_employee")}
                searchable
              />
              <div>
                <PaginatedSelectBox
                  label={t("performance:reviewer_label")}
                  required
                  loadOptions={loadEmployeeOptions}
                  value={selReviewer?.value || null}
                  selectedOption={selReviewer}
                  onOptionChange={setSelReviewer}
                  placeholder={t("performance:select_reviewer")}
                  searchable
                />
                {isSelfReview && <p className="text-xs text-red-500 mt-1.5">{t("performance:err_self_review")}</p>}
              </div>
              <PaginatedSelectBox
                label={t("performance:department_label")}
                loadOptions={loadDepartmentOptions}
                value={selDept?.value || null}
                selectedOption={selDept}
                onOptionChange={setSelDept}
                placeholder={t("performance:select_department")}
                clearable
                searchable
              />
              <SelectDropdown
                label={t("performance:cycle_label")}
                data={appraisalCycleOptions}
                selected={selCycle}
                setSelected={setSelCycle}
                hideClear
                classes="!h-[46px] !rounded-md"
              />
              <SelectDropdown
                label={t("performance:year_label")}
                data={yearOpts}
                selected={selYear}
                setSelected={setSelYear}
                hideClear
                classes="!h-[46px] !rounded-md"
              />
              <FormInput
                label={t("performance:period_label")}
                name="period"
                register={register}
                errors={errors}
                pattern={/[a-zA-Z0-9\s.'-]/}
                maxLength={50}
                placeholder={t("performance:period_placeholder")}
              />
              <div className="md:col-span-2 lg:col-span-3">
                <FormInput
                  label={t("performance:self_comment_label")}
                  name="selfComment"
                  register={register}
                  errors={errors}
                  maxLength={500}
                  placeholder={t("performance:self_comment_placeholder")}
                />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-white/10 rounded-3xl border border-slate-200 dark:border-white/20 p-8 border-l-4 !border-l-blue-400">
            <div className="flex items-center justify-between mb-6 pb-2 border-b border-slate-200 dark:border-white/10">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{t("performance:kpis_goals")}</h3>
              <span className={`text-sm font-medium ${weightValid ? "text-emerald-600" : "text-red-500"}`}>
                {t("performance:total_weight")}: {totalWeight}% {!weightValid && `(${t("performance:weight_must_be_100")})`}
              </span>
            </div>
            <div className="space-y-4 mb-4">
              {kpis.map((kpi, i) => (
                <div key={i} className="grid grid-cols-1 md:grid-cols-5 gap-4 p-4 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10">
                  <SelectDropdown
                    label={t("performance:category_label")}
                    labelClass="!text-xs font-medium text-slate-500"
                    data={kpiCategoryOptions}
                    selected={kpiCategoryOptions.find((c) => c.id === kpi.category) || kpiCategoryOptions[0]}
                    setSelected={(opt) => updateKpi(i, "category", opt?.id ?? kpiCategoryOptions[0].id)}
                    hideClear
                    classes="!h-10 !rounded-lg"
                  />
                  <FormInput
                    wrapperClass="md:col-span-2"
                    label={t("performance:goal_label")}
                    labelClass="!text-xs font-medium text-slate-500"
                    required
                    minLength={5}
                    maxLength={200}
                    value={kpi.goal}
                    onValueChange={(v) => updateKpi(i, "goal", v)}
                    placeholder={t("performance:goal_placeholder")}
                    inputClass="!h-10 !rounded-lg"
                  />
                  <SelectDropdown
                    label={t("performance:target_label")}
                    labelClass="!text-xs font-medium text-slate-500"
                    data={[1, 2, 3, 4, 5].map((v) => ({ id: v, title: String(v) }))}
                    selected={{ id: kpi.targetScore, title: String(kpi.targetScore) }}
                    setSelected={(opt) => updateKpi(i, "targetScore", Number(opt?.id ?? 3))}
                    hideClear
                    classes="!h-10 !rounded-lg"
                  />
                  <div className="flex items-end gap-2">
                    <FormInput
                      wrapperClass="flex-1"
                      label={t("performance:weight_label")}
                      labelClass="!text-xs font-medium text-slate-500"
                      type="number"
                      min={1}
                      max={100}
                      value={kpi.weight}
                      onValueChange={(v) => updateKpi(i, "weight", Number(v))}
                      inputClass="!h-10 !rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => removeKpi(i)}
                      disabled={kpis.length === 1}
                      className="h-10 w-10 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-500 flex items-center justify-center hover:bg-red-100 disabled:opacity-30 shrink-0"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Button
              type="button"
              title={t("performance:add_kpi")}
              icon={FiPlus}
              iconClass="h-3.5 w-3.5"
              onClick={addKpi}
              className="!w-auto !h-9 !px-3 !rounded-lg !bg-teal-50 dark:!bg-teal-500/10 !text-teal-600 dark:!text-teal-300 !border-0 !text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-3 justify-end">
            <Button
              type="button"
              title={t("cancel")}
              onClick={() => navigate("/performance")}
              className="!rounded-md !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white"
            />
            <Button
              type="submit"
              title={isEdit ? t("performance:update_appraisal") : t("performance:create_appraisal")}
              btn="primary"
              disabled={!canSubmit}
              loading={submitting}
              className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0 disabled:!opacity-50"
            />
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddAppraisal;
