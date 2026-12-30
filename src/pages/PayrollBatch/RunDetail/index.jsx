import SearchInput from "components/SearchInput";
import usePager from "hooks/usePager";
import { formatDisplayDate } from "global/helper";
import i18nLng from "i18next";
import { t as i18nT } from "i18next";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { FiArrowLeft, FiArrowRight, FiPrinter, FiEdit2, FiCheck, FiX } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import Button from "components/Button";
import FormInput from "components/FormInput";
import ActionPopup from "components/ActionPopup";
import { RUN_STATUS, RUN_STATUS_BADGE } from "global/constant";
import {
  fetchPayrollRunById,
  showCurrentRun,
  showCurrentRunLoading,
  clearCurrentRun,
  recomputePayrollLine,
  submitPayrollRun,
  approvePayrollRun,
  rejectPayrollRun,
  processPayrollRun,
  markPayrollRunPaid,
  cancelPayrollRun,
  reversePayrollRun,
} from "store/slices/payrollBatchSlice";
import { fetchEmployees, showEmployees } from "store/slices/employeeSlice";
import { fetchDepartments, showDepartments } from "store/slices/departmentSlice";
import { SkeletonDetail } from "components/Skeleton";
import { checkRoleAuth, formatAmount } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import AuditMeta from "components/AuditMeta";
import ExportButton from "components/ExportButton";
import { tenantCurrency } from "global/currency";
import { tv } from "global/translateValue";

const { view_payroll_run, edit_payroll_run, approve_payroll_run, process_payroll_run } = alqadar_role_ids;

const ActionBar = ({ run, onAction, canEdit, canApprove, canProcess }) => {
  const { t } = useTranslation();
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const showDraft = run.status === RUN_STATUS.DRAFT && canEdit;
  // Approve / reject need the dedicated "Approve Payroll" permission.
  const showPending = run.status === RUN_STATUS.PENDING_APPROVAL && canApprove;
  const showProcess = run.status === RUN_STATUS.APPROVED && canProcess;
  const showMarkPaid = run.status === RUN_STATUS.PROCESSING && canProcess;
  // Only runs paid with the stored split journal can be reversed exactly.
  const showReverse = run.status === RUN_STATUS.PAID && run.reversible && canProcess;
  const [showReverseForm, setShowReverseForm] = useState(false);
  const [reverseReason, setReverseReason] = useState("");
  // Approve / process / pay / cancel move money or lock the run — ask first.
  const confirmRef = useRef(null);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const askConfirm = (cfg) => {
    setPendingConfirm(cfg);
    queueMicrotask(() => confirmRef.current?.openModal());
  };

  if (!showDraft && !showPending && !showProcess && !showMarkPaid && !showReverse) return null;

  return (
    <div className="p-4 rounded-2xl border-2 border-teal-200 bg-teal-50 dark:bg-teal-500/10 dark:border-teal-500/30">
      <p className="text-sm font-semibold text-teal-800 dark:text-teal-300 mb-3">{t("payroll:available_actions")}</p>
      <div className="flex flex-wrap gap-2">
        {showDraft && (
          <>
            <Button type="button" title={t("payroll:submit_approval")} btn="primary"
              onClick={() => onAction(submitPayrollRun({ id: run.id }))}
              className="!w-auto !rounded-lg !h-11 !px-4 !border-0 !text-white !bg-amber-500 hover:!bg-amber-600" />
            <Button type="button" title={t("payroll:cancel_run")}
              onClick={() => askConfirm({
                title: t("payroll:cancel_run"),
                description: t("payroll:confirm_cancel_run", "Cancel this payroll run? This cannot be undone."),
                thunk: () => cancelPayrollRun({ id: run.id }),
              })}
              className="!w-auto !rounded-lg !h-9 !px-4 !bg-rose-100 !text-rose-700 dark:!bg-rose-500/20 dark:!text-rose-300" />
          </>
        )}
        {showPending && (
          <>
            <Button type="button" title={t("payroll:approve")} btn="primary"
              onClick={() => askConfirm({
                title: t("payroll:approve"),
                description: t("payroll:confirm_approve_run", "Approve this payroll run? It can then be processed for payment."),
                thunk: () => approvePayrollRun({ id: run.id }),
                confirmClass: "!bg-blue-500 !border-blue-500",
              })}
              className="!w-auto !rounded-lg !h-11 !px-4 !border-0 !text-white !bg-blue-500 hover:!bg-blue-600" />
            <Button type="button" title={t("payroll:reject")}
              onClick={() => setShowReject(true)}
              className="!w-auto !rounded-lg !h-9 !px-4 !bg-rose-100 !text-rose-700 dark:!bg-rose-500/20 dark:!text-rose-300" />
          </>
        )}
        {showProcess && (
          <Button type="button" title={t("payroll:process_payroll")} btn="primary"
            onClick={() => askConfirm({
              title: t("payroll:process_payroll"),
              description: t("payroll:confirm_process_run", "Process this payroll run? Amounts will be locked for payment."),
              thunk: () => processPayrollRun({ id: run.id }),
              confirmClass: "!bg-teal-500 !border-teal-500",
            })}
            className="!w-auto !rounded-lg !h-11 !px-4 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600" />
        )}
        {showMarkPaid && (
          <Button type="button" title={t("payroll:mark_paid")} btn="primary"
            onClick={() => askConfirm({
              title: t("payroll:mark_paid"),
              description: run.monthInProgress
                ? t("payroll:confirm_mark_paid_early", "This month isn't over yet. Paying now (for example before a holiday) pays the amounts as calculated: absences are counted only up to the day the lines were calculated. Pay early and post the salary journal to Finance?")
                : t("payroll:confirm_mark_paid", "Mark this run as paid? This posts the salary journal to Finance."),
              thunk: () => markPayrollRunPaid({ id: run.id, data: run.monthInProgress ? { payEarly: true } : undefined }),
              confirmClass: "!bg-emerald-500 !border-emerald-500",
            })}
            className="!w-auto !rounded-lg !h-11 !px-4 !border-0 !text-white !bg-emerald-500 hover:!bg-emerald-600" />
        )}
        {showReverse && !showReverseForm && (
          <Button type="button" title={t("payroll:reverse_run", "Reverse Payment")}
            onClick={() => setShowReverseForm(true)}
            className="!w-auto !rounded-lg !h-11 !px-4 !bg-orange-100 !text-orange-700 dark:!bg-orange-500/20 dark:!text-orange-300" />
        )}
      </div>
      {showReverse && showReverseForm && (
        <div className="mt-3">
          <p className="text-xs text-slate-600 dark:text-white/70 mb-2">
            {t(
              "payroll:reverse_hint",
              "Posts the exact opposite journal, takes back the PF this run credited and re-opens the loan installments it recovered. The month can then be run again.",
            )}
          </p>
          <FormInput
            value={reverseReason}
            onValueChange={setReverseReason}
            placeholder={t("payroll:reverse_reason", "Reason for reversal")}
            inputClass="!h-10 !rounded-lg"
            wrapperClass="w-full mb-2"
          />
          <div className="flex gap-2">
            <Button type="button" title={t("payroll:confirm_reverse", "Confirm Reversal")}
              onClick={() => {
                if (!reverseReason?.trim()) {
                  toast.error(t("payroll:reverse_reason_required", "Enter the reason for this reversal"));
                  return;
                }
                onAction(reversePayrollRun({ id: run.id, data: { reason: reverseReason.trim() } }));
                setShowReverseForm(false);
              }}
              className="!w-auto !rounded-lg !h-8 !px-3 !text-xs !border-0 !text-white !bg-orange-500" />
            <Button type="button" title={t("cancel")} onClick={() => setShowReverseForm(false)}
              className="!w-auto !rounded-lg !h-8 !px-3 !text-xs !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white" />
          </div>
        </div>
      )}
      {showPending && showReject && (
        <div className="mt-3">
          <FormInput
            value={rejectReason}
            onValueChange={setRejectReason}
            placeholder={t("payroll:reject_reason")}
            inputClass="!h-10 !rounded-lg"
            wrapperClass="w-full mb-2"
          />
          <div className="flex gap-2">
            <Button type="button" title={t("payroll:confirm_reject")}
              onClick={() => { onAction(rejectPayrollRun({ id: run.id, data: { reason: rejectReason } })); setShowReject(false); }}
              className="!w-auto !rounded-lg !h-8 !px-3 !text-xs !border-0 !text-white !bg-rose-500" />
            <Button type="button" title={t("cancel")} onClick={() => setShowReject(false)}
              className="!w-auto !rounded-lg !h-8 !px-3 !text-xs !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white" />
          </div>
        </div>
      )}
      <ActionPopup
        ref={confirmRef}
        title={pendingConfirm?.title}
        description={pendingConfirm?.description}
        confirm={t("yes")}
        cancel={t("cancel")}
        confirmClass={pendingConfirm?.confirmClass}
        onClick={() => {
          confirmRef.current?.closeModal();
          if (pendingConfirm) onAction(pendingConfirm.thunk());
        }}
      />
    </div>
  );
};

const RunDetail = () => {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const isRTL = i18n.dir() === "rtl";
  const [deptFilter, setDeptFilter] = useState("All");
  const [empSearch, setEmpSearch] = useState("");
  const [activeTab, setActiveTab] = useState("employees");
  const [editingOtId, setEditingOtId] = useState(null);
  const [editingOtVal, setEditingOtVal] = useState("");
  const [editingBonusId, setEditingBonusId] = useState(null);
  const [editingBonusVal, setEditingBonusVal] = useState("");

  const run = useSelector(showCurrentRun);
  const loading = useSelector(showCurrentRunLoading);
  const employees = useSelector(showEmployees);
  const departments = useSelector(showDepartments);
  const currency = tenantCurrency();

  useEffect(() => {
    dispatch(fetchPayrollRunById(id));
    dispatch(fetchEmployees());
    dispatch(fetchDepartments());
    return () => dispatch(clearCurrentRun());
  }, [dispatch, id]);

  // Every run action (submit/approve/process/pay/reverse…) reports its
  // outcome — a refused action (e.g. maker-checker) must not fail silently.
  const onAction = (thunk) =>
    dispatch(thunk)
      .unwrap()
      .then(() => toast.success(t("payroll:run_action_success", "Payroll run updated")))
      .catch((err) => toast.error(err || t("payroll:run_action_failed", "Action failed")))
      .finally(() => dispatch(fetchPayrollRunById(id)));

  const employeesById = useMemo(() => Object.fromEntries(employees.map((e) => [e.id, e])), [employees]);
  const departmentsById = useMemo(() => Object.fromEntries(departments.map((d) => [d.id, d.name])), [departments]);

  const lines = useMemo(() => {
    if (!run) return [];
    return (run.employees || []).map((e) => {
      // Name, code and department come from the server (the department the
      // line was computed under); the client lists are only a fallback.
      const emp = employeesById[e.employeeId];
      const employeeName = e.employeeName || (emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() : "—");
      const department = e.departmentName || (emp?.departmentId ? departmentsById[emp.departmentId] || "—" : "—");
      return { ...e, employeeName, employeeIdNo: e.employeeCode || emp?.employeeCode || "—", department };
    });
  }, [run, employeesById, departmentsById]);

  // Hours with no money against them: the designation has no overtime rate.
  const unpaidOvertime = lines.filter((l) => Number(l.overtimeHours) > 0 && !Number(l.overtime));

  const pageEmployees = usePager(10, `${deptFilter}|${empSearch}`);
  const pageBank = usePager(10);

  if (!checkRoleAuth(view_payroll_run)) return null;

  if (loading && !run) return <SkeletonDetail fields={9} />;

  if (!run) return (
    <div className="p-8 text-center">
      <p className="text-slate-600 dark:text-white/70">{t("no_record_found")}</p>
      <Button title={t("back")} onClick={() => navigate("/payroll-batch")} className="mt-4" />
    </div>
  );

  const canEdit = checkRoleAuth(edit_payroll_run);
  const canApprove = checkRoleAuth(approve_payroll_run);
  const canProcess = checkRoleAuth(process_payroll_run);

  const monthLabel = run.month ? new Date(`${run.month}-01`).toLocaleDateString((["ar", "ur"].includes(i18nLng.language) ? `${i18nLng.language}-u-nu-latn` : undefined), { month: "long", year: "numeric" }) : "—";
  const depts = ["All", ...new Set(lines.map((e) => e.department))];
  const filteredEmps = lines.filter(
    (e) =>
      (deptFilter === "All" || e.department === deptFilter) &&
      (!empSearch || e.employeeName.toLowerCase().includes(empSearch.toLowerCase())),
  );

  const shownEmps = pageEmployees(filteredEmps);
  const bankLines = pageBank(lines);

  const TABS = [
    { id: "employees", label: t("payroll:employees_tab") },
    { id: "summary", label: t("payroll:summary_tab") },
    { id: "bank", label: t("payroll:bank_transfer_tab") },
  ];

  const deptSummary = Object.entries(
    lines.reduce((acc, e) => {
      if (!acc[e.department]) acc[e.department] = { dept: e.department, count: 0, gross: 0, net: 0, ded: 0 };
      acc[e.department].count++;
      acc[e.department].gross += e.grossEarnings || 0;
      acc[e.department].net += e.netPay || 0;
      acc[e.department].ded += e.totalDeductions || 0;
      return acc;
    }, {}),
  ).map(([, v]) => v);

  const submitOt = (employeeId) => {
    dispatch(recomputePayrollLine({ runId: run.id, employeeId, data: { overtimeHours: parseFloat(editingOtVal) || 0 } }))
      .unwrap()
      .then(() => { dispatch(fetchPayrollRunById(id)); setEditingOtId(null); })
      // the box stays open so the value can be corrected
      .catch((err) => toast.error(typeof err === "string" ? err : err?.message));
  };
  const submitBonus = (employeeId) => {
    dispatch(recomputePayrollLine({ runId: run.id, employeeId, data: { bonus: parseFloat(editingBonusVal) || 0 } }))
      .unwrap()
      .then(() => { dispatch(fetchPayrollRunById(id)); setEditingBonusId(null); })
      // the box stays open so the value can be corrected
      .catch((err) => toast.error(typeof err === "string" ? err : err?.message));
  };

  return (
    <div className="relative min-h-[60vh]">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0" />
      <div className="relative z-[1] space-y-6">

        {/* Header */}
        <div className="flex flex-wrap items-center gap-4 dark:text-white">
          <Button type="button" onClick={() => navigate("/payroll-batch")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md bg-white border border-slate-200 hover:bg-slate-50 dark:bg-white/10 dark:border-white/20"
            iconClass="!text-lg" />
          <div className="flex-1 min-w-[200px]">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-3xl font-bold tracking-tight">{run.runNumber}</h1>
              <span className={`inline-flex whitespace-nowrap px-3 py-1 rounded-full text-sm font-semibold ${RUN_STATUS_BADGE[run.status] || ""}`}>
                {t(`payroll:run_status_${String(run.status || "").toLowerCase().replace(/\s+/g, "_")}`, { defaultValue: run.status })}
              </span>
              {(run.payType === "half" || run.deductPast === false) && (
                <span className="inline-flex whitespace-nowrap px-3 py-1 rounded-full text-sm font-semibold bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                  {run.payType === "half" ? t("payroll:half_badge") : t("payroll:waived_badge")}
                </span>
              )}
            </div>
            <p className="text-mutedForeground mt-0.5">{monthLabel} · {lines.length} {t("payroll:employees")} · {currency} {formatAmount(run.totalNet)} {t("payroll:net")}</p>
          </div>
        </div>

        {run.monthInProgress && run.status !== RUN_STATUS.PAID && run.status !== RUN_STATUS.CANCELLED && (
          <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-300 text-sm">
            {t("payroll:month_in_progress", "This month isn't over yet: absences are counted only up to the day each line was calculated, and the rest of the month is assumed worked. You can still pay it early (e.g. before a holiday); recalculate the lines first so the amounts are current.")}
          </div>
        )}
        {unpaidOvertime.length > 0 && run.status !== RUN_STATUS.CANCELLED && run.status !== RUN_STATUS.REVERSED && (
          <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-300 text-sm">
            {t("payroll:overtime_unpaid", {
              names: unpaidOvertime.map((l) => `${l.employeeName} (${l.overtimeHours})`).join(", "),
              interpolation: { escapeValue: false },
            })}
          </div>
        )}
        {/* Action bar */}
        {run.status !== RUN_STATUS.CANCELLED && run.status !== RUN_STATUS.REVERSED && (
          // A Paid run only shows the Reverse action (when reversible).
          <ActionBar run={run} onAction={onAction} canEdit={canEdit} canApprove={canApprove} canProcess={canProcess} />
        )}

        {/* Summary strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: t("payroll:total_employees"), value: lines.length, cls: "text-slate-700 dark:text-white" },
            { label: t("payroll:total_gross"), value: `${currency} ${formatAmount(run.totalGross)}`, cls: "text-slate-700 dark:text-white" },
            { label: t("payroll:total_deductions"), value: `${currency} ${formatAmount(run.totalDeductions)}`, cls: "text-rose-600" },
            { label: t("payroll:total_net"), value: `${currency} ${formatAmount(run.totalNet)}`, cls: "text-emerald-600 text-lg font-bold" },
            { label: t("payroll:employer_cost"), value: `${currency} ${formatAmount(run.totalEmployerCost)}`, hint: t("payroll:employer_cost_hint"), cls: "text-teal-600" },
          ].map((c) => (
            <div key={c.label} className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-4">
              <p className="text-xs text-slate-500 dark:text-white/60 mb-1">{c.label}</p>
              <p className={`font-bold text-sm ${c.cls}`}>{c.value}</p>
              {c.hint && <p className="text-[11px] text-slate-400 mt-1">{c.hint}</p>}
            </div>
          ))}
        </div>
        <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-4 grid sm:grid-cols-2 gap-4">
          <AuditMeta record={run} />
        </div>

        {/* Approval trail */}
        {run.status === RUN_STATUS.REVERSED && (
          <div className="p-4 rounded-2xl border border-orange-200 bg-orange-50 dark:bg-orange-500/10 dark:border-orange-500/30 text-sm text-orange-800 dark:text-orange-300">
            {t("payroll:reversed_on", "Reversed on")} {run.reversedOn ? formatDisplayDate(run.reversedOn) : "—"}
            {run.reversalReason ? ` — ${run.reversalReason}` : ""}
          </div>
        )}

        {(run.approvedOn || run.processedOn) && (
          <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-4 flex flex-wrap gap-6 text-sm">
            {run.approvedOn && (
              <div>
                <p className="text-xs text-slate-500 dark:text-white/60">{t("payroll:approved_by")}</p>
                <p className="font-semibold text-blue-600">
                  {run.approvedByName || "—"}
                  <span className="ms-2 text-xs font-normal text-slate-500 dark:text-white/60">
                    {formatDisplayDate(run.approvedOn)}
                  </span>
                </p>
              </div>
            )}
            {run.processedOn && (
              <div>
                <p className="text-xs text-slate-500 dark:text-white/60">{t("payroll:processed_on")}</p>
                <p className="font-semibold text-emerald-600">{formatDisplayDate(run.processedOn)}</p>
              </div>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7">
          <div className="flex gap-1 mb-6 bg-slate-100 dark:bg-white/5 rounded-xl p-1 w-fit max-w-full overflow-x-auto whitespace-nowrap">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? "bg-white dark:bg-white/20 text-teal-600 shadow"
                    : "text-slate-600 dark:text-white/60 hover:text-slate-800"
              }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ── Tab: Employees ── */}
          {activeTab === "employees" && (
            <>
              <div className="flex flex-wrap gap-3 mb-4">
                <SearchInput
                  initialValue={empSearch}
                  onSearch={setEmpSearch}
                  debounceTime={0}
                  placeholder={t("payroll:search_emp")}
                  inputClass="!h-9 !rounded-lg"
                  className="flex-1 min-w-[160px]"
                />
                <div className="flex gap-2 flex-wrap">
                  {depts.map((d) => (
                    <button key={d} type="button" onClick={() => setDeptFilter(d)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${deptFilter === d ? "bg-teal-500 text-white" : "bg-slate-100 text-slate-700 hover:bg-teal-50"}`}>
                      {d === "All" ? t("all") : d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
                <table className="w-full text-sm min-w-[1200px] whitespace-nowrap">
                  <thead>
                    <tr className="bg-[var(--color-teal-500)]">
                      {[t("payroll:employee"), t("payroll:basic"), t("payroll:hra_col"), t("payroll:allowances"), t("payroll:ot_hours_col"), t("payroll:ot_rate_col"), t("payroll:ot_amount_col"), t("payroll:bonus_col", { currency }), t("payroll:gross"), t("payroll:pf_col"), t("payroll:loan_ded"), t("payroll:tax"), t("payroll:absence_late_col", "Absence / Late"), t("payroll:net_pay"), t("payroll:payment_status"), ""].map((h) => (
                        <th key={h} className="px-3 py-3 text-start font-semibold text-white/90 text-xs whitespace-nowrap first:pl-5">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shownEmps.rows.map((e) => {
                      const canEditLine = canEdit && run.status === RUN_STATUS.DRAFT;
                      const isEditingThisOt = editingOtId === e.employeeId;
                      const isEditingThisBonus = editingBonusId === e.employeeId;
                      return (
                        <tr key={e.employeeId} className="border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10">
                          <td className="px-3 py-3 pl-5">
                            <p className="font-semibold text-slate-800 dark:text-white">{e.employeeName}</p>
                            <p className="text-xs text-slate-400">{e.employeeIdNo} · {e.department}</p>
                          </td>
                          <td className="px-3 py-3 text-xs">{formatAmount(e.basic)}</td>
                          <td className="px-3 py-3 text-xs">{formatAmount(e.hra)}</td>
                          <td className="px-3 py-3 text-xs text-teal-600">{formatAmount((e.medical || 0) + (e.transport || 0) + (e.food || 0) + (e.mobile || 0) + (e.travel || 0) + (e.otherAllowances || 0))}</td>
                          {/* OT Hours — editable */}
                          <td className="px-3 py-3 text-xs">
                            {canEditLine && isEditingThisOt ? (
                              <div className="flex items-center gap-1">
                                <FormInput type="number" min={0} decimal decimalPlaces={2} value={editingOtVal} onValueChange={setEditingOtVal}
                                  inputClass="!w-14 !h-7 !rounded !px-1.5 !py-0 !text-xs !text-center" wrapperClass="w-14" />
                                <button type="button" onClick={() => submitOt(e.employeeId)} className="text-emerald-600"><FiCheck className="h-3.5 w-3.5" /></button>
                                <button type="button" onClick={() => setEditingOtId(null)} className="text-slate-400"><FiX className="h-3.5 w-3.5" /></button>
                              </div>
                            ) : (
                              <span className="flex items-center gap-1 group">
                                <span className="font-medium text-amber-700 dark:text-amber-300">{e.overtimeHours ?? 0} {i18nT("ui_w_hrs")}</span>
                                {canEditLine && (
                                  <button type="button" onClick={() => { setEditingOtId(e.employeeId); setEditingOtVal(String(e.overtimeHours ?? 0)); }}
                                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500 transition-opacity">
                                    <FiEdit2 className="h-3 w-3" />
                                  </button>
                                )}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-500">{currency} {formatAmount(e.overtimeRate)}</td>
                          <td className="px-3 py-3 text-xs font-semibold text-amber-600">{currency} {formatAmount(e.overtime)}</td>
                          {/* Bonus — editable */}
                          <td className="px-3 py-3 text-xs">
                            {canEditLine && isEditingThisBonus ? (
                              <div className="flex items-center gap-1">
                                <FormInput type="number" min={0} decimal decimalPlaces={2} value={editingBonusVal} onValueChange={setEditingBonusVal}
                                  inputClass="!w-20 !h-7 !rounded !px-1.5 !py-0 !text-xs !text-center" wrapperClass="w-20" />
                                <button type="button" onClick={() => submitBonus(e.employeeId)} className="text-emerald-600"><FiCheck className="h-3.5 w-3.5" /></button>
                                <button type="button" onClick={() => setEditingBonusId(null)} className="text-slate-400"><FiX className="h-3.5 w-3.5" /></button>
                              </div>
                            ) : (
                              <span className="flex items-center gap-1 group">
                                <span className="font-semibold text-teal-600 dark:text-teal-400">{currency} {formatAmount(e.bonus)}</span>
                                {canEditLine && (
                                  <button type="button" onClick={() => { setEditingBonusId(e.employeeId); setEditingBonusVal(String(e.bonus ?? 0)); }}
                                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-teal-500 transition-opacity">
                                    <FiEdit2 className="h-3 w-3" />
                                  </button>
                                )}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs font-semibold">{formatAmount(e.grossEarnings)}</td>
                          <td className="px-3 py-3 text-xs text-rose-500">{formatAmount(e.pfEmployee)}</td>
                          <td className="px-3 py-3 text-xs text-rose-500">{formatAmount(e.loanDeduction)}</td>
                          <td className="px-3 py-3 text-xs text-rose-500">{formatAmount(e.incomeTax)}</td>
                          <td className="px-3 py-3 text-xs text-rose-500">
                            <p>{formatAmount((e.attendanceDeduction || 0) + (e.lateDeduction || 0))}</p>
                            {(e.absentDays || e.unpaidLeaveDays || e.halfDays || e.lateMinutes) ? (
                              <p className="text-[10px] text-slate-400 whitespace-nowrap">
                                {[
                                  e.absentDays ? `${e.absentDays} ${t("payroll:absent_short", "absent")}` : null,
                                  e.unpaidLeaveDays ? `${e.unpaidLeaveDays} ${t("payroll:unpaid_leave_short", "unpaid lv")}` : null,
                                  e.halfDays ? `${e.halfDays} ${t("payroll:half_day_short", "half")}` : null,
                                  e.lateMinutes ? `${e.lateMinutes}m ${t("payroll:late_short", "late")}` : null,
                                ].filter(Boolean).join(" · ")}
                              </p>
                            ) : null}
                            {e.uncollectedDeduction > 0 && (
                              <p className="text-[10px] font-semibold text-amber-600">
                                ⚠ {t("payroll:uncollected_deduction", { amount: formatAmount(e.uncollectedDeduction) })}
                              </p>
                            )}
                            {e.employedDays && e.daysInMonth && e.employedDays < e.daysInMonth ? (
                              <p className="text-[10px] text-amber-600 whitespace-nowrap">{e.employedDays}/{e.daysInMonth} {t("payroll:days_employed", "days employed")}</p>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 font-bold text-emerald-600 text-sm">
                            {formatAmount(e.netPay)}
                            {[
                              [e.advanceGiven, t("payroll:half_line")],
                              [e.advanceRecovered, t("payroll:advance_back")],
                              [e.carriedDeduction, t("payroll:last_month")],
                            ].map(([amount, label]) =>
                              amount > 0 ? (
                                <p key={label} className="text-[10px] font-medium text-slate-500 dark:text-white/50 whitespace-nowrap">
                                  {label}: {formatAmount(amount)}
                                </p>
                              ) : null,
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${e.paymentStatus === "Paid" ? "bg-emerald-100 text-emerald-700" : e.paymentStatus === "Reversed" ? "bg-orange-100 text-orange-700" : "bg-amber-100 text-amber-700"}`}>
                              {tv(e.paymentStatus)}
                            </span>
                          </td>
                          <td className="px-3 py-3 pr-5">
                            <Link to={`/payroll-batch/payslip/${run.id}/${e.employeeId}`}
                              className="text-xs text-teal-600 hover:underline flex items-center gap-1">
                              <FiPrinter className="h-3 w-3" />{t("payroll:payslip")}
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {shownEmps.pager}
              {canEdit && run.status === RUN_STATUS.DRAFT && (
                <p className="mt-2 text-xs text-slate-400 flex items-center gap-1">
                  <FiEdit2 className="h-3 w-3" /> {t("payroll:ot_bonus_edit_hint")}
                </p>
              )}
            </>
          )}

          {/* ── Tab: Summary (dept-wise) ── */}
          {activeTab === "summary" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-slate-800 dark:text-white">{t("payroll:dept_summary")}</h3>
                {/* The full payroll register: one row per employee with every component. */}
                <ExportButton
                  data={lines}
                  filename={`payroll-register-${run.month || ""}-${run.runNumber || ""}.xlsx`}
                  title={t("payroll:export_register")}
                  columns={[
                    { label: t("payroll:employee_id"), value: (e) => e.employeeIdNo },
                    { label: t("payroll:employee"), value: (e) => e.employeeName },
                    { label: t("payroll:department"), value: (e) => e.department },
                    { label: t("payroll:slip_basic"), value: (e) => e.basic || 0 },
                    { label: t("payroll:slip_hra"), value: (e) => e.hra || 0 },
                    { label: t("payroll:slip_medical"), value: (e) => e.medical || 0 },
                    { label: t("payroll:slip_transport"), value: (e) => e.transport || 0 },
                    { label: t("payroll:slip_food"), value: (e) => e.food || 0 },
                    { label: t("payroll:slip_mobile"), value: (e) => e.mobile || 0 },
                    { label: t("payroll:slip_travel"), value: (e) => e.travel || 0 },
                    { label: t("payroll:slip_other_allowances"), value: (e) => e.otherAllowances || 0 },
                    { label: t("payroll:slip_overtime"), value: (e) => e.overtime || 0 },
                    { label: t("payroll:slip_bonus"), value: (e) => e.bonus || 0 },
                    { label: t("payroll:slip_arrears"), value: (e) => e.arrears || 0 },
                    { label: t("payroll:gross_earnings"), value: (e) => e.grossEarnings || 0 },
                    { label: t("payroll:slip_pf_employee"), value: (e) => e.pfEmployee || 0 },
                    { label: t("payroll:slip_income_tax"), value: (e) => e.incomeTax || 0 },
                    { label: t("payroll:slip_insurance"), value: (e) => e.insurance || 0 },
                    { label: t("payroll:slip_loan"), value: (e) => e.loanDeduction || 0 },
                    { label: t("payroll:slip_advance"), value: (e) => e.advance || 0 },
                    { label: t("payroll:half_line"), value: (e) => e.advanceGiven || 0 },
                    { label: t("payroll:advance_back"), value: (e) => e.advanceRecovered || 0 },
                    { label: t("payroll:slip_absence"), value: (e) => e.attendanceDeduction || 0 },
                    { label: t("payroll:slip_late"), value: (e) => e.lateDeduction || 0 },
                    { label: t("payroll:slip_other_deductions"), value: (e) => e.otherDeductions || 0 },
                    { label: t("payroll:total_deductions"), value: (e) => e.totalDeductions || 0 },
                    { label: t("payroll:net_pay"), value: (e) => e.netPay || 0 },
                    { label: t("payroll:pf_employer"), value: (e) => e.pfEmployer || 0 },
                    { label: t("payroll:employer_cost"), value: (e) => e.employerCost || 0 },
                    { label: t("payroll:payment_status"), value: (e) => t(`payroll:pay_status_${String(e.paymentStatus || "Pending").toLowerCase()}`) },
                  ]}
                />
              </div>
              <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[var(--color-teal-500)]">
                      {[t("payroll:department"), t("payroll:employees"), t("payroll:gross"), t("payroll:deductions"), t("payroll:net_pay"), t("payroll:pct_of_total")].map((h) => (
                        <th key={h} className="px-5 py-3 text-start font-semibold text-white/90 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {deptSummary.map((d) => (
                      <tr key={d.dept} className="border-b border-slate-100 dark:border-white/5">
                        <td className="px-5 py-3 font-semibold text-slate-800 dark:text-white">{d.dept}</td>
                        <td className="px-5 py-3 text-center">{d.count}</td>
                        <td className="px-5 py-3">{currency} {formatAmount(d.gross)}</td>
                        <td className="px-5 py-3 text-rose-600">{currency} {formatAmount(d.ded)}</td>
                        <td className="px-5 py-3 font-bold text-emerald-600">{currency} {formatAmount(d.net)}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-teal-500 rounded-full"
                                style={{ width: `${run.totalNet ? Math.round((d.net / run.totalNet) * 100) : 0}%` }}
                              />
                            </div>
                            <span className="text-xs text-slate-600">{run.totalNet ? Math.round((d.net / run.totalNet) * 100) : 0}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Component breakdown */}
              <h3 className="font-semibold text-slate-800 dark:text-white mt-6">{t("payroll:component_breakdown")}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {[
                  { label: t("payroll:basic"), value: lines.reduce((s, e) => s + (e.basic || 0), 0), cls: "text-teal-600" },
                  { label: t("payroll:slip_hra"), value: lines.reduce((s, e) => s + (e.hra || 0), 0), cls: "text-teal-500" },
                  { label: t("payroll:medical"), value: lines.reduce((s, e) => s + (e.medical || 0), 0), cls: "text-teal-400" },
                  { label: t("payroll:transport"), value: lines.reduce((s, e) => s + (e.transport || 0), 0), cls: "text-teal-400" },
                  { label: t("payroll:food"), value: lines.reduce((s, e) => s + (e.food || 0), 0), cls: "text-teal-400" },
                  { label: t("payroll:mobile"), value: lines.reduce((s, e) => s + (e.mobile || 0), 0), cls: "text-teal-400" },
                  { label: t("payroll:travel"), value: lines.reduce((s, e) => s + (e.travel || 0), 0), cls: "text-teal-400" },
                  { label: t("payroll:other_allowances"), value: lines.reduce((s, e) => s + (e.otherAllowances || 0), 0), cls: "text-teal-400" },
                  { label: t("payroll:overtime"), value: lines.reduce((s, e) => s + (e.overtime || 0), 0), cls: "text-amber-600" },
                  { label: t("payroll:bonus"), value: lines.reduce((s, e) => s + (e.bonus || 0), 0), cls: "text-teal-600" },
                  { label: t("payroll:arrears"), value: lines.reduce((s, e) => s + (e.arrears || 0), 0), cls: "text-teal-600" },
                  { label: t("payroll:slip_pf_employee"), value: lines.reduce((s, e) => s + (e.pfEmployee || 0), 0), cls: "text-rose-500" },
                  { label: t("payroll:pf_employer"), value: lines.reduce((s, e) => s + (e.pfEmployer || 0), 0), cls: "text-rose-400" },
                  { label: t("payroll:loan_ded"), value: lines.reduce((s, e) => s + (e.loanDeduction || 0), 0), cls: "text-rose-500" },
                  { label: t("payroll:tax"), value: lines.reduce((s, e) => s + (e.incomeTax || 0), 0), cls: "text-rose-500" },
                  { label: t("payroll:insurance"), value: lines.reduce((s, e) => s + (e.insurance || 0), 0), cls: "text-rose-400" },
                  { label: t("payroll:advance"), value: lines.reduce((s, e) => s + (e.advance || 0), 0), cls: "text-rose-400" },
                  { label: t("payroll:absence_ded", "Absence / unpaid leave"), value: lines.reduce((s, e) => s + (e.attendanceDeduction || 0), 0), cls: "text-rose-500" },
                  { label: t("payroll:late_ded", "Late / early"), value: lines.reduce((s, e) => s + (e.lateDeduction || 0), 0), cls: "text-rose-500" },
                  { label: t("payroll:slip_other_deductions"), value: lines.reduce((s, e) => s + (e.otherDeductions || 0), 0), cls: "text-rose-400" },
                ].map((c) => (
                  <div key={c.label} className="bg-slate-50 dark:bg-white/5 rounded-xl p-3">
                    <p className="text-xs text-slate-500 dark:text-white/60">{c.label}</p>
                    <p className={`font-bold text-sm mt-0.5 ${c.cls}`}>{currency} {formatAmount(c.value)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Tab: Bank Transfer ── */}
          {activeTab === "bank" && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-slate-800 dark:text-white">{t("payroll:bank_transfer_list")}</h3>
                <ExportButton
                  data={lines}
                  filename={`bank-transfer-${run.month || ""}-${run.runNumber || ""}.xlsx`}
                  title={t("payroll:export_bank_list")}
                  columns={[
                    { label: t("payroll:employee_id"), value: (e) => e.employeeIdNo },
                    { label: t("payroll:employee"), value: (e) => e.employeeName },
                    { label: t("payroll:bank_name"), value: (e) => e.bankName || "" },
                    { label: t("payroll:bank_branch"), value: (e) => e.bankBranch || "" },
                    { label: t("payroll:bank_account_iban"), value: (e) => e.bankAccountNo || "" },
                    { label: `${t("payroll:net_pay")} (${currency})`, value: (e) => e.netPay || 0 },
                    { label: t("payroll:payment_ref"), value: (e) => e.paymentRef || "" },
                  ]}
                />
              </div>
              {lines.some((e) => !e.bankAccountNo) && (
                <p className="mb-3 text-xs text-amber-700 dark:text-amber-300">{t("payroll:bank_missing_hint")}</p>
              )}
              <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
                <table className="w-full text-sm min-w-[700px]">
                  <thead>
                    <tr className="bg-[var(--color-teal-500)]">
                      {["#", t("payroll:employee"), t("payroll:bank_name"), t("payroll:bank_account_iban"), t("payroll:net_pay"), t("payroll:payment_ref"), t("payroll:payment_status")].map((h) => (
                        <th key={h} className="px-4 py-3 text-start font-semibold text-white/90 text-xs whitespace-nowrap first:pl-5">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bankLines.rows.map((e, idx) => (
                      <tr key={e.employeeId} className="border-b border-slate-100 dark:border-white/5">
                        <td className="px-4 py-3 pl-5 text-slate-500">{bankLines.offset + idx + 1}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800 dark:text-white">{e.employeeName}</p>
                          <p className="text-xs text-slate-400">{e.employeeIdNo}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">{e.bankName || "—"}{e.bankBranch ? ` · ${e.bankBranch}` : ""}</td>
                        <td className={`px-4 py-3 text-xs font-mono ${e.bankAccountNo ? "" : "text-amber-600"}`}>{e.bankAccountNo || t("payroll:bank_missing")}</td>
                        <td className="px-4 py-3 font-bold text-emerald-600">{currency} {formatAmount(e.netPay)}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{e.paymentRef || "—"}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${e.paymentStatus === "Paid" ? "bg-emerald-100 text-emerald-700" : e.paymentStatus === "Reversed" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>
                            {t(`payroll:pay_status_${String(e.paymentStatus || "Pending").toLowerCase()}`, { defaultValue: e.paymentStatus })}
                          </span>
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 dark:bg-white/5 font-bold">
                      <td colSpan={4} className="px-4 py-3 pl-5 text-slate-700 dark:text-white">{t("payroll:total")}</td>
                      <td className="px-4 py-3 text-emerald-600">{currency} {formatAmount(run.totalNet)}</td>
                      <td colSpan={2} />
                    </tr>
                  </tbody>
                </table>
              </div>
              {bankLines.pager}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RunDetail;
