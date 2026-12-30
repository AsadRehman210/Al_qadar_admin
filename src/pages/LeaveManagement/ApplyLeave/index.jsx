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
import { applyLeave, fetchLeaveBalance, showLeaveBalance } from "store/slices/leaveSlice";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadEmployees, loadLeaveTypes, fetchFirstOption, fetchEmployeeOption, toSelected, makeLoader, employeeOption } from "global/dropdownLoaders";
import { erpUrls } from "global/config";
import useSelfEmployeeId from "hooks/useSelfEmployee";
import useLeaveWorkingDays from "hooks/useLeaveWorkingDays";

// Apply-only — there is no PUT/update endpoint for a submitted leave request
// on the backend (only apply/approve/reject/cancel), so edit mode was
// dropped, matching the Loan/Expense precedent elsewhere this session.
// Self-service (appliedVia: "employee"); HR-for-others is AddLeave + add_leave.
const ApplyLeave = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Paginated + server-searched (active employees / active leave types).
  const employeeLoader = useMemo(() => loadEmployees({ status: "active,probation" }), []);

  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const empGender = selectedEmployee?.employee?.gender || selectedEmployee?.gender || "";
  const leaveTypeLoader = useMemo(
    () => loadLeaveTypes({ status: "Active", ...(empGender ? { gender: empGender } : {}) }),
    [empGender],
  );
  // A sub-user linked to an employee applies for themselves only.
  const selfEmployeeId = useSelfEmployeeId();
  useEffect(() => {
    if (!selfEmployeeId) return;
    let alive = true;
    fetchEmployeeOption(selfEmployeeId).then((opt) => {
      if (!alive || !opt) return;
      const mine = toSelected(opt);
      setSelectedEmployee(mine);
      setValue("employeeId", mine.title);
    });
    return () => {
      alive = false;
    };
  }, [selfEmployeeId]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const applicantId = selectedEmployee?.id || "";
  const handoverLoader = useMemo(
    () => makeLoader(erpUrls.employees, (e) => (e.id === applicantId ? null : employeeOption(e)), { status: "active,probation" }),
    [applicantId],
  );
  useEffect(() => {
    setSelHandover((cur) => (cur?.id === applicantId ? null : cur));
  }, [applicantId]);

  const { register, handleSubmit, setValue, trigger, watch, formState: { errors } } = useForm({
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
    return diff >= 0 ? diff + 1 : 0;
  }, [fromDate, toDate]);
  // Working days only (weekly offs / holidays aren't charged as leave).
  const workingDays = useLeaveWorkingDays(selectedEmployee?.id, fromDate, toDate, "full");
  const totalDays = workingDays ?? calendarDays;

  const selectedType = selType;
  // The employee's OWN entitlement (pro-rated from joining date in the
  // joining year, plus carry-forward) — not the leave type's full allowance.
  const balances = useSelector(showLeaveBalance);
  useEffect(() => {
    if (selectedEmployee?.id) dispatch(fetchLeaveBalance(selectedEmployee.id));
  }, [dispatch, selectedEmployee?.id]);
  const typeBalance = selectedEmployee?.id && selType?.id
    ? (balances || []).find((b) => b.leaveTypeId === selType.id)
    : null;
  // The picked employee's line manager (one lookup, not the whole list).
  const managerId = selectedEmployee?.employee?.managerEmployeeId || null;
  const [manager, setManager] = useState(null);
  useEffect(() => {
    let alive = true;
    setManager(null);
    if (managerId) fetchEmployeeOption(managerId).then((opt) => alive && setManager(opt?.employee || null));
    return () => {
      alive = false;
    };
  }, [managerId]);

  const onSubmit = async (data) => {
    if (!selectedEmployee?.id || !selType?.id) {
      toast.error(!selectedEmployee?.id ? "Please select an employee." : "Please select a leave type.");
      return;
    }

    if (calendarDays <= 0 || data.toDate < data.fromDate) {
      toast.error(t("leave:err_invalid_dates"));
      return;
    }

    try {
      await dispatch(applyLeave({
        employeeId: selectedEmployee.id,
        leaveTypeId: selType.id,
        fromDate: data.fromDate,
        toDate: data.toDate,
        days: totalDays,
        reason: data.reason,
        handoverToEmployeeId: selHandover?.id,
        emergencyContact: data.emergencyContact,
        appliedVia: "employee",
      })).unwrap();
      toast.success(t("leave:apply_success"));
      navigate("/leave-management");
    } catch (err) {
      toast.error(err || t("leave:apply_failed"));
    }
  };

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/leave-management")}
            icon={i18n.dir() === "rtl" ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 hover:bg-slate-50 dark:bg-white/10 dark:border-white/20"
            iconClass="!text-lg"
          />
          <div className="flex flex-col space-y-1 min-w-[200px] flex-1">
            <h1 className="text-3xl font-bold tracking-tight">
              {t("leave:apply_leave")}
            </h1>
            <p className="text-mutedForeground">{t("leave:apply_desc")}</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-8 border-l-4 !border-l-[var(--color-teal-500)] dark:border-l-teal-500/60"
        >
          {/* Approval flow info */}
          <div className="mb-6 p-4 rounded-2xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30">
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-300 mb-1">
              {t("leave:approval_flow_title")}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-2">
              {[t("leave:step_apply"), t("leave:step_manager"), t("leave:step_hr"), t("leave:step_approved")].map(
                (step, i) => (
                  <div key={step} className="flex items-center gap-2 shrink-0">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        i === 0
                          ? "bg-teal-500 text-white"
                          : "bg-blue-200 text-blue-700 dark:bg-blue-500/30 dark:text-blue-300"
                    }`}
                    >
                      {i + 1}
                    </div>
                    <span className="text-xs text-blue-700 dark:text-blue-300 font-medium whitespace-nowrap">{step}</span>
                    {i < 3 && <span className="text-blue-300 rtl:rotate-180">→</span>}
                  </div>
                ),
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Employee */}
            <div className="lg:col-span-2">
              <ApiSelectDropdown valueKey="id"
                label={t("leave:employee")}
                loadOptions={employeeLoader}
                selected={selectedEmployee || {}}
                setSelected={(v) => setSelectedEmployee(v?.id ? v : null)}
                name="employeeId"
                register={register} errors={errors}
                setValue={setValue}
                trigger={trigger}
                required
                disabled={Boolean(selfEmployeeId)}
                hideClear={Boolean(selfEmployeeId)}
              />
              <p className="text-xs text-slate-500 dark:text-white/60 mt-1.5">
                {t("leave:manager_label")}: <span className="font-semibold">{[manager?.first_name, manager?.last_name].filter(Boolean).join(" ") || "—"}</span>
              </p>
            </div>

            {/* Leave Type */}
            <ApiSelectDropdown valueKey="id"
              label="leave:leave_type"
              loadOptions={leaveTypeLoader}
              reloadKey={empGender}
              selected={selType || {}}
              setSelected={(v) => setSelType(v?.id ? v : null)}
              name="leaveTypeId"
              register={register} errors={errors}
              setValue={setValue}
              trigger={trigger}
              required
            />

            {/* Leave type info chips */}
            {selectedType && (
              <div className="lg:col-span-3 flex flex-wrap gap-2 text-xs">
                <span className="px-3 py-1 rounded-full bg-teal-100 text-teal-700">
                  {t("leave:entitled")}: {typeBalance ? typeBalance.entitled : selectedType.daysPerYear} {t("leave:days")}
                  {typeBalance && typeBalance.entitled < selectedType.daysPerYear && (
                    <> ({t("leave:prorated_from_joining", "pro-rated from joining date")})</>
                  )}
                </span>
                {typeBalance && (
                  <span className={`px-3 py-1 rounded-full ${typeBalance.remaining > 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                    {t("leave:remaining")}: {typeBalance.remaining} {t("leave:days")}
                  </span>
                )}
                {selectedType.requiresDocument && (
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700">
                    {t("leave:document_required")}
                  </span>
                )}
                {!selectedType.paid && (
                  <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-700">
                    {t("leave:unpaid_label")}
                  </span>
                )}
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700">
                  {t("leave:min_notice")}: {selectedType.minNoticeDays} {t("leave:days")}
                </span>
              </div>
            )}

            {/* Dates */}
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
            <div>
              <label className="text-sm font-medium text-linkText leading-6 mb-1 block">
                {t("leave:total_days")}
              </label>
              <div
                className={`h-[46px] rounded-lg border flex items-center px-4 font-semibold text-lg ${
                  totalDays > 0
                    ? "border-teal-400 bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300"
                    : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
              >
                {totalDays} {t("leave:days")}
                {workingDays !== null && workingDays !== calendarDays && (
                  <span className="ms-2 text-xs font-normal text-slate-500">
                    ({calendarDays} {t("leave:calendar_days", "calendar days")}, {t("leave:offs_excluded", "offs/holidays excluded")})
                  </span>
                )}
              </div>
            </div>

            {/* Handover & Emergency */}
            <ApiSelectDropdown valueKey="id"
              label="leave:handover_to"
              loadOptions={handoverLoader}
              reloadKey={selectedEmployee?.id || ""}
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
              required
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
              title={t("leave:submit_request")}
              btn="primary"
              className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0"
            />
          </div>
        </form>
      </div>
    </div>
  );
};

export default ApplyLeave;
