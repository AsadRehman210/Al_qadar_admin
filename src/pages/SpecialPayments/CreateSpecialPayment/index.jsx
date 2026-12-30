import DateField from "components/DateField";
import { tenantCurrency } from "global/currency";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { FiArrowLeft, FiArrowRight, FiCheck, FiSettings } from "react-icons/fi";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import ApiMultiSelectDropdown from "components/ApiMultiSelectDropdown";
import { loadEmployees, loadDepartments, makeLoader, fetchFirstOption, countEmployees } from "global/dropdownLoaders";
import { erpUrls } from "global/config";
import { createSpecialPayment } from "store/slices/payrollBatchSlice";
import { specialPaymentTargetOptions, specialPaymentModeOptions } from "global/constant";
import { t as i18nT } from "i18next";

const { add_special_payment } = alqadar_role_ids;

const MODE_BADGE = {
  fixed: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  pct_basic: "bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300",
  pct_gross: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
};

const CreateSpecialPayment = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const isRTL = i18n.dir() === "rtl";

  // Paginated + server-searched pickers. Probation employees already draw
  // salary and are eligible too — only genuinely inactive statuses are out.
  const ELIGIBLE = "active,probation";
  const typeLoader = useMemo(
    () => makeLoader(erpUrls.specialPaymentTypes, (tp) => ({ ...tp, value: tp.id, label: tp.name })),
    [],
  );
  const deptLoader = useMemo(() => loadDepartments({ status: "Active" }), []);
  const empLoader = useMemo(() => loadEmployees({ status: ELIGIBLE }), []);

  const [selType, setSelType] = useState(null);
  const [target, setTarget] = useState(specialPaymentTargetOptions[0]);
  const [selDeptOpt, setSelDeptOpt] = useState(null);
  const selDept = selDeptOpt?.id || null;
  const [selEmp, setSelEmp] = useState(null);
  const [customEmps, setCustomEmps] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Nothing is pre-selected. No type at all → setup hint.
  const [hasTypes, setHasTypes] = useState(null);
  useEffect(() => {
    let alive = true;
    fetchFirstOption(typeLoader).then((o) => {
      if (!alive) return;
      setHasTypes(Boolean(o));
    });
    return () => {
      alive = false;
    };
  }, [typeLoader, deptLoader]);

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    defaultValues: { title: "", notes: "", period: "" },
  });
  const watchedTitle = watch("title");

  // How many employees the payment will cover. "All"/"department" are
  // counted by the API (total_records), not by loading every employee.
  const [targetCount, setTargetCount] = useState(0);
  useEffect(() => {
    if (target.id === "individual") return setTargetCount(selEmp?.id ? 1 : 0);
    if (target.id === "custom") return setTargetCount(customEmps.length);
    if (target.id === "department" && !selDept) return setTargetCount(0);
    let alive = true;
    countEmployees({ status: ELIGIBLE, departmentId: target.id === "department" ? selDept : undefined }).then(
      (n) => alive && setTargetCount(n),
    );
    return () => {
      alive = false;
    };
  }, [target.id, selDept, selEmp?.id, customEmps.length]);

  const onSubmit = async (data) => {
    if (!selType) {
      toast.error(i18nT("ui_please_select_a_payment_type"));
      return;
    }
    if (targetCount === 0) {
      toast.error(t("payroll:sp_select_target", "Select at least one employee or department"));
      return;
    }
    setSubmitting(true);
    const result = await dispatch(createSpecialPayment({
      title: data.title,
      typeId: selType.id,
      target: target.id,
      departmentId: target.id === "department" ? selDept : undefined,
      employeeId: target.id === "individual" ? selEmp?.id : undefined,
      customEmployeeIds: target.id === "custom" ? customEmps.map((e) => e.id) : undefined,
      notes: data.notes,
      period: data.period || undefined,
    }));
    setSubmitting(false);
    if (createSpecialPayment.fulfilled.match(result) && result.payload?.id) {
      navigate(`/special-payments/details/${result.payload.id}`);
    }
  };

  const amountHint = selType
    ? selType.amountMode === "fixed"
      ? `${tenantCurrency()} ${(selType.amountValue || 0).toLocaleString()} — same for every employee`
      : selType.amountMode === "pct_basic"
      ? `${selType.amountValue}% of each employee's basic salary`
      : `${selType.amountValue}% of each employee's gross salary`
    : "";

  if (!checkRoleAuth(add_special_payment)) return null;

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0" />
      <div className="relative z-[1]">
        <div className="flex flex-wrap items-center gap-4 mb-7 dark:text-white">
          <Button type="button" onClick={() => navigate("/special-payments")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md bg-white border border-slate-200 hover:bg-slate-50 dark:bg-white/10 dark:border-white/20"
            iconClass="!text-lg" />
          <div className="flex-1 min-w-[200px]">
            <h1 className="text-3xl font-bold">{t("payroll:create_sp")}</h1>
            <p className="text-mutedForeground">{t("payroll:create_sp_desc")}</p>
          </div>
          <Button type="button" title={t("payroll:sp_manage_types")} icon={FiSettings} iconClass="h-4 w-4"
            onClick={() => navigate("/special-payments/types")}
            className="!w-auto !rounded-md !h-11 !px-4 !border border-slate-200 dark:!border-white/20 !text-slate-700 dark:!text-white !bg-white dark:!bg-white/10 text-sm" />
        </div>

        {hasTypes === false && (
          <div className="p-6 mb-6 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-3">
            <span className="text-2xl">⚠️</span>
            <div>
              <p className="font-semibold">{t("payroll:sp_no_types")}</p>
              <button type="button" onClick={() => navigate("/special-payments/types")}
                className="underline text-xs mt-0.5">{t("payroll:sp_go_create_types")}</button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Basic Info */}
          <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7 border-l-4 !border-l-[var(--color-teal-500)]">
            <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-5">{t("payroll:sp_basic_info")}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <FormInput label={t("payroll:sp_title")} name="title" register={register} errors={errors} required
                pattern={/[a-zA-Z0-9\s.'-]/} minLength={2} maxLength={100}
                placeholder={i18nT("ui_e_g_eid_ul_fitr_2025_bonus")} className="md:col-span-2" />

              {/* Payment Type dropdown */}
              {hasTypes === false ? (
                <div>
                  <p className="text-sm font-medium text-linkText leading-6 mb-1">
                    {t("payroll:sp_type")} <span className="text-[#EC1212]">*</span>
                  </p>
                  <div className="h-11 rounded-xl border-2 border-dashed border-slate-300 flex items-center px-4 text-sm text-slate-400">
                    {t("payroll:sp_no_types")}
                  </div>
                </div>
              ) : (
                <ApiSelectDropdown
                  label={t("payroll:sp_type")}
                  required
                  loadOptions={typeLoader}
                  selected={selType || {}}
                  setSelected={(v) => v?.id && setSelType(v)}
                  hideClear
                />
              )}

              {/* Amount rule pill — auto-set from type */}
              <div className="flex flex-col justify-end pb-0.5">
                {selType ? (
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-medium text-linkText">{t("payroll:sp_amount_rule")}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-3 py-1.5 rounded-full text-sm font-bold ${MODE_BADGE[selType.amountMode]}`}>
                        {selType.amountMode === "fixed"
                          ? `${tenantCurrency()} ${(selType.amountValue || 0).toLocaleString()}`
                          : `${selType.amountValue}%`}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-white/60">
                        {specialPaymentModeOptions.find((m) => m.id === selType.amountMode)?.title || selType.amountMode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{amountHint}</p>
                    {selType.taxMode && selType.taxMode !== "none" && (
                      <p className="text-xs text-amber-600 dark:text-amber-300">
                        {selType.taxMode === "fixed_pct"
                          ? t("payroll:sp_tax_badge_fixed", { pct: selType.taxPercent })
                          : t("payroll:sp_tax_badge_salary")}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">{t("payroll:sp_select_type_first")}</p>
                )}
              </div>

              <div>
                <label className="text-sm font-medium text-linkText mb-1.5 block">{t("payroll:sp_period")}</label>
                <DateField
                  type="month"
                  max={new Date().toISOString().slice(0, 7)}
                  {...register("period")}
                  className="w-full h-11 rounded-md border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 px-3 text-sm dark:text-white"
                />
                <p className="text-xs text-slate-400 mt-1">{t("payroll:sp_period_hint")}</p>
              </div>

              <FormInput label={t("payroll:notes")} name="notes" register={register} errors={errors}
                maxLength={500}
                className="md:col-span-2" placeholder={t("payroll:sp_notes_placeholder")} />
            </div>
          </div>

          {/* Target Selection */}
          <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7 border-l-4 !border-l-[var(--color-teal-500)]">
            <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-5">{t("payroll:sp_target")}</h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              {specialPaymentTargetOptions.map((opt) => (
                <button key={opt.id} type="button" onClick={() => setTarget(opt)}
                  className={`p-4 rounded-2xl border-2 text-sm font-medium text-start transition-all ${target.id === opt.id ? "border-teal-400 bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300" : "border-slate-200 dark:border-white/10 text-slate-700 dark:text-white/80 hover:border-teal-300"}`}>
                  {t(opt.title)}
                </button>
              ))}
            </div>

            {target.id === "department" && (
              <div className="w-[240px]">
                <ApiSelectDropdown
                  label={t("payroll:department")}
                  loadOptions={deptLoader}
                  selected={selDeptOpt || {}}
                  setSelected={(v) => v?.id && setSelDeptOpt(v)}
                  hideClear
                />
              </div>
            )}

            {target.id === "individual" && (
              <div className="w-[340px]">
                <ApiSelectDropdown
                  label={t("payroll:sp_select_employee")}
                  loadOptions={empLoader}
                  selected={selEmp || {}}
                  setSelected={(v) => setSelEmp(v?.id ? v : null)}
                />
              </div>
            )}

            {/* Custom — select employees */}
            {target.id === "custom" && (
              <div>
                <p className="text-xs text-slate-500 dark:text-white/60 mb-3">{t("payroll:sp_custom_hint")}</p>
                <div className="max-w-xl">
                  <ApiMultiSelectDropdown
                    label={t("payroll:sp_employees")}
                    loadOptions={empLoader}
                    selected={customEmps}
                    setSelected={setCustomEmps}
                  />
                </div>
              </div>
            )}

            {/* Total summary */}
            {targetCount > 0 && selType && (
              <div className="mt-5 p-4 rounded-2xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200">
                <div className="flex flex-wrap gap-6 text-sm items-end">
                  <div>
                    <p className="text-xs text-teal-600 uppercase font-medium">{t("payroll:sp_employees")}</p>
                    <p className="text-2xl font-bold text-teal-700">{targetCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-teal-600 uppercase font-medium">{t("payroll:sp_amount_rule")}</p>
                    <p className="text-lg font-bold text-teal-700">
                      {selType.amountMode === "fixed"
                        ? `${tenantCurrency()} ${(selType.amountValue || 0).toLocaleString()} each`
                        : `${selType.amountValue}% ${selType.amountMode === "pct_basic" ? "of Basic" : "of Gross"}`}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-teal-600/80 mt-2">{t("payroll:sp_amount_computed_hint")}</p>
              </div>
            )}
          </div>

          <div className="flex justify-between pt-2">
            <Button type="button" title={t("cancel")} onClick={() => navigate("/special-payments")}
              className="!rounded-md !h-11 !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white !border-0" />
            <Button type="submit" title={t("payroll:save_sp")} icon={FiCheck} iconClass="h-4 w-4 text-white"
              btn="primary" className="!rounded-md !h-11 !bg-teal-500 hover:!bg-teal-600 !border-0"
              disabled={!watchedTitle || targetCount === 0 || !selType || submitting} />
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateSpecialPayment;
