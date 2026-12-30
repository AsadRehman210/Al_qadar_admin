import { localTodayIso } from "global/today";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import FormTextarea from "components/FormTextarea";
import SelectDropdown from "components/SelectDropdown";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { applyLeave, fetchLeaveBalance, showLeaveBalance } from "store/slices/leaveSlice";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadEmployees, makeLoader, employeeOption, loadLeaveTypes, fetchFirstOption } from "global/dropdownLoaders";
import { erpUrls } from "global/config";
import { leaveHalfDayOptions } from "global/constant";
import useLeaveWorkingDays from "hooks/useLeaveWorkingDays";

const { add_leave, approve_leave } = alqadar_role_ids;

// Create-only — the backend has no PUT/update endpoint for a leave request
// (only apply/approve/reject/cancel), so the earlier edit-mode path was
// dropped. HR-direct entries are submitted with appliedVia: "hr", which the
// backend auto-approves through both approval stages immediately.
const AddLeave = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [selEmployee, setSelEmployee] = useState(null);
  const [selHalfDay, setSelHalfDay] = useState(leaveHalfDayOptions[0]);

  // Paginated + server-searched. Probation staff can take leave too, and the
  // leave types offered follow the picked employee's gender (no Maternity for men).
  const employeeLoader = useMemo(() => loadEmployees({ status: "active,probation" }), []);
  const empGender = selEmployee?.employee?.gender || "";
  const leaveTypeLoader = useMemo(
    () => loadLeaveTypes({ status: "Active", ...(empGender ? { gender: empGender } : {}) }),
    [empGender],
  );

  const [selType, setSelType] = useState(null);
  const [defaultType, setDefaultType] = useState(null);
  useEffect(() => {
    let alive = true;
    // No leave type is pre-selected: the user must choose one. Only drop an
    // existing choice that does not suit the (newly picked) employee's gender.
    const fits = (x) => !empGender || !x?.applicableGender || x.applicableGender === "all" || x.applicableGender === empGender;
    setSelType((cur) => (cur && fits(cur) ? cur : null));
    return () => {
      alive = false;
    };
  }, [leaveTypeLoader, empGender]);

  // Work goes to a colleague, never back to the person taking the leave.
  const [selHandover, setSelHandover] = useState(null);
  const applicantId = selEmployee?.id || "";
  const handoverLoader = useMemo(
    () => makeLoader(erpUrls.employees, (e) => (e.id === applicantId ? null : employeeOption(e)), { status: "active,probation" }),
    [applicantId],
  );
  useEffect(() => {
    setSelHandover((cur) => (cur?.id === applicantId ? null : cur));
  }, [applicantId]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm({
    mode: "onChange",
    defaultValues: {
      fromDate: localTodayIso(),
      toDate: localTodayIso(),
      reason: "",
      handoverTo: "",
      emergencyContact: "",
    },
  });

  const fromDate = watch("fromDate");
  const toDate = watch("toDate");
  const calendarDays = useMemo(() => {
    if (!fromDate || !toDate) return 0;
    const diff = Math.ceil((new Date(toDate) - new Date(fromDate)) / 86400000);
    const base = diff >= 0 ? diff + 1 : 0;
    // A half day is a single day only (the server enforces this too).
    if (selHalfDay?.id !== "full") return base > 0 ? 0.5 : 0;
    return base;
  }, [fromDate, toDate, selHalfDay]);
  // Working days only (weekly offs / holidays aren't charged as leave).
  // The employee's own (pro-rated) balance for the chosen leave type.
  const balances = useSelector(showLeaveBalance);
  useEffect(() => {
    if (selEmployee?.id) dispatch(fetchLeaveBalance(selEmployee.id));
  }, [dispatch, selEmployee?.id]);
  const typeBalance = selEmployee?.id && selType?.id
    ? (balances || []).find((b) => b.leaveTypeId === selType.id)
    : null;
  const workingDays = useLeaveWorkingDays(selEmployee?.id, fromDate, toDate, selHalfDay?.id);
  const totalDays = workingDays ?? calendarDays;

  const onSubmit = async (data) => {
    if (!selEmployee?.id || !selType?.id) {
      toast.error(!selEmployee?.id ? "Please select an employee." : "Please select a leave type.");
      return;
    }
    if (calendarDays <= 0 || data.toDate < data.fromDate) {
      toast.error(t("leave:err_invalid_dates"));
      return;
    }

    try {
      await dispatch(applyLeave({
        employeeId: selEmployee.id,
        leaveTypeId: selType.id,
        fromDate: data.fromDate,
        toDate: data.toDate,
        days: totalDays,
        halfDay: selHalfDay?.id,
        reason: data.reason,
        handoverToEmployeeId: selHandover?.id,
        emergencyContact: data.emergencyContact,
        appliedVia: "hr",
      })).unwrap();
      toast.success(t("leave:add_success"));
      navigate("/leave-management");
    } catch (err) {
      toast.error(err || t("leave:add_failed"));
    }
  };

  if (!checkRoleAuth(add_leave)) return null;

  const isRTL = i18n.dir() === "rtl";

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/leave-management")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md bg-white border border-slate-200 hover:bg-slate-50 dark:bg-white/10 dark:border-white/20"
            iconClass="!text-lg"
          />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {t("leave:add_leave_hr")}
            </h1>
            <p className="text-mutedForeground">{t("leave:hr_add_desc")}</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-8 border-l-4 !border-l-[var(--color-teal-500)]"
        >
          {/* HR direct notice */}
          <div className="mb-6 p-4 rounded-2xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30">
            <p className="text-sm font-semibold text-teal-800 dark:text-teal-300">{t("leave:hr_direct_note")}</p>
            <p className="text-xs text-teal-700 dark:text-teal-400 mt-0.5">{t("leave:hr_direct_desc")}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <ApiSelectDropdown valueKey="id"
                label="leave:employee"
                loadOptions={employeeLoader}
                selected={selEmployee || {}}
                setSelected={(v) => setSelEmployee(v?.id ? v : null)}
                name="employeeId"
                register={register}
                setValue={setValue}
                trigger={trigger}
                errors={errors}
                required
              />
            </div>
            <ApiSelectDropdown valueKey="id"
              label="leave:leave_type"
              loadOptions={leaveTypeLoader}
              reloadKey={empGender}
              selected={selType || {}}
              setSelected={(v) => setSelType(v?.id ? v : null)}
              name="leaveTypeId"
              register={register}
              setValue={setValue}
              trigger={trigger}
              errors={errors}
              required
            />
            <FormInput
              label={t("leave:from_date")}
              name="fromDate"
              type="date"
              register={register}
              errors={errors}
              required
            />
            <FormInput
              label={t("leave:to_date")}
              name="toDate"
              type="date"
              register={register}
              errors={errors}
              required
              min={fromDate}
            />
            <SelectDropdown
              label="leave:day_type"
              data={leaveHalfDayOptions}
              selected={selHalfDay}
              setSelected={(v) => setSelHalfDay(v || leaveHalfDayOptions[0])}
              name="halfDay"
              register={register}
            />
            <div>
              <label className="text-sm font-medium text-linkText leading-6 mb-1 block">
                {t("leave:total_days")}
              </label>
              <div className="h-[46px] rounded-lg border border-teal-400 bg-teal-50 dark:bg-teal-500/10 flex items-center px-4 font-semibold text-lg text-teal-700 dark:text-teal-300">
                {totalDays} {t("leave:days")}
                {workingDays !== null && workingDays !== calendarDays && (
                  <span className="ms-2 text-xs font-normal text-slate-500">
                    ({t("leave:offs_excluded", "offs/holidays excluded")})
                  </span>
                )}
              </div>
            </div>
            {typeBalance && (
              <p className={`md:col-span-2 text-sm -mt-2 ${typeBalance.remaining > 0 ? "text-emerald-700" : "text-rose-600"}`}>
                {t("leave:entitled")}: {typeBalance.entitled} · {t("leave:taken")}: {typeBalance.taken} · {t("leave:remaining")}: {typeBalance.remaining} {t("leave:days")}
              </p>
            )}
            <ApiSelectDropdown valueKey="id"
              label="leave:handover_to"
              loadOptions={handoverLoader}
              reloadKey={selEmployee?.id || ""}
              selected={selHandover || {}}
              setSelected={(v) => setSelHandover(v?.id ? v : null)}
              name="handoverTo"
              register={register}
              setValue={setValue}
              trigger={trigger}
              errors={errors}
            />
            <FormInput
              label={t("leave:emergency_contact")}
              name="emergencyContact"
              register={register}
              errors={errors}
              pattern={/[0-9+\-() ]/}
              minLength={7}
              maxLength={20}
            />
            <FormTextarea
              label={t("leave:reason")}
              name="reason"
              register={register}
              errors={errors}
              required={t("leave:reason_required")}
              rows={4}
              minLength={{ value: 5, message: "Minimum length is 5 characters" }}
              maxLength={{ value: 500, message: "Maximum length is 500 characters" }}
              placeholder={t("leave:reason_placeholder")}
              wrapperClass="lg:col-span-3"
            />
          </div>

          <div className="flex flex-wrap gap-3 justify-end mt-7 pt-6 border-t border-slate-200 dark:border-white/20">
            <Button
              type="button"
              title={t("cancel")}
              onClick={() => navigate("/leave-management")}
              className="!rounded-md !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white"
            />
            <Button
              type="submit"
              title={t("save")}
              btn="primary"
              className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0"
            />
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddLeave;
