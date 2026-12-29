import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiXCircle,
} from "react-icons/fi";
import Button from "components/Button";
import FormTextarea from "components/FormTextarea";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import ActionPopup from "components/ActionPopup";
import { SkeletonDetail } from "components/Skeleton";
import {
  CLEARANCE_SECTIONS,
  EXIT_STATUS,
  EXIT_STATUS_BADGE,
  exitStatusOptions,
  exitTypeOptions,
  exitInterviewReasonOptions,
  wouldRehireOptions,
} from "global/constant";
import { fetchAssets, showAssets, returnAsset } from "store/slices/assetSlice";
import {
  fetchExitById,
  showCurrentExit,
  showCurrentExitLoading,
  clearCurrentExit,
  fetchSettlementPreview,
  showSettlementPreview,
  updateClearanceItem,
  saveExitInterview,
  processSettlement,
  setExitNotice,
  cancelExit,
} from "store/slices/offboardingSlice";
import { checkRoleAuth, formatAmount } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";

const { view_offboarding, edit_offboarding } = alqadar_role_ids;

const STEPS = [EXIT_STATUS.NOTICE_PERIOD, EXIT_STATUS.CLEARANCE, EXIT_STATUS.SETTLEMENT, EXIT_STATUS.COMPLETED];

const optionLabel = (options, id, t) => {
  const opt = options.find((o) => o.id === id);
  return opt ? t(opt.title) : id || "—";
};

const ClearanceCard = ({ title, section, item, onCleared, extra, canEdit }) => {
  const { t } = useTranslation();
  const [notes, setNotes] = useState(item?.notes || "");
  const cleared = item?.status === "Cleared";

  return (
    <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-slate-900 dark:text-white">{title}</h3>
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
            cleared
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
              : "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
          }`}
        >
          {cleared ? t("offboarding:cleared") : t("offboarding:pending")}
        </span>
      </div>

      {extra}

      {cleared ? (
        <p className="text-xs text-slate-500 dark:text-white/50">
          {t("offboarding:cleared_by")} {item.clearedByName || "—"} · {item.clearedOn ? dayjs(item.clearedOn).format("DD/MM/YYYY") : ""}
          {item.notes ? ` — ${item.notes}` : ""}
        </p>
      ) : canEdit ? (
        <div className="space-y-2">
          <FormTextarea
            value={notes}
            onValueChange={setNotes}
            rows={2}
            placeholder={t("offboarding:notes_placeholder")}
          />
          <Button
            type="button"
            title={t("offboarding:mark_cleared")}
            icon={FiCheckCircle}
            onClick={() => onCleared(section, notes)}
            className="!w-full !rounded-lg !h-10 !bg-teal-600 hover:!bg-teal-700 !border-0 !text-white !text-sm"
          />
        </div>
      ) : null}
    </div>
  );
};

const ExitInterviewCard = ({ exit, onSaved, canEdit }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [reasonCategory, setReasonCategory] = useState(exitInterviewReasonOptions[0].id);
  const [wouldRehire, setWouldRehire] = useState(wouldRehireOptions[0].id);
  const [comments, setComments] = useState("");

  if (exit.exitInterview) {
    return (
      <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-5">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-3">{t("offboarding:exit_interview")}</h3>
        <div className="grid grid-cols-2 gap-y-2 text-sm">
          <span className="text-slate-500 dark:text-white/50">{t("offboarding:exit_reason_category")}</span>
          <span className="font-medium text-slate-800 dark:text-white">{optionLabel(exitInterviewReasonOptions, exit.exitInterview.reasonCategory, t)}</span>
          <span className="text-slate-500 dark:text-white/50">{t("offboarding:would_rehire")}</span>
          <span className="font-medium text-slate-800 dark:text-white">{exit.exitInterview.wouldRehire ? t("offboarding:yes") : t("offboarding:no")}</span>
        </div>
        {exit.exitInterview.comments && (
          <p className="text-sm text-slate-600 dark:text-white/70 mt-3 italic">&quot;{exit.exitInterview.comments}&quot;</p>
        )}
        <p className="text-xs text-slate-400 mt-3">
          {t("offboarding:submitted_on")} {exit.exitInterview.submittedOn ? dayjs(exit.exitInterview.submittedOn).format("DD/MM/YYYY") : ""}
        </p>
      </div>
    );
  }

  if (!canEdit) return null;

  return (
    <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-5">
      <h3 className="font-semibold text-slate-900 dark:text-white mb-3">{t("offboarding:exit_interview")}</h3>
      <div className="space-y-3">
        <SelectDropdown
          label={t("offboarding:exit_reason_category")}
          labelClass="!text-xs"
          data={exitInterviewReasonOptions}
          selected={exitInterviewReasonOptions.find((r) => r.id === reasonCategory) || exitInterviewReasonOptions[0]}
          setSelected={(opt) => setReasonCategory(opt?.id ?? exitInterviewReasonOptions[0].id)}
          hideClear
          classes="!h-10 !rounded-lg"
        />
        <div>
          <label className="text-xs font-medium text-linkText mb-1 block">{t("offboarding:would_rehire")}</label>
          <div className="flex gap-2">
            {wouldRehireOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWouldRehire(opt.id)}
                className={`flex-1 h-9 rounded-lg text-sm font-medium transition-all ${
                  wouldRehire === opt.id
                    ? "bg-teal-500 text-white"
                    : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-white/70 hover:bg-slate-200"
                }`}
              >
                {t(opt.title)}
              </button>
            ))}
          </div>
        </div>
        <FormTextarea
          label={t("offboarding:exit_interview_notes")}
          labelClass="!text-xs"
          value={comments}
          onValueChange={setComments}
          rows={3}
          placeholder={t("offboarding:exit_interview_notes_placeholder")}
        />
        <Button
          type="button"
          title={t("offboarding:save_exit_interview")}
          onClick={async () => {
            try {
              await dispatch(saveExitInterview({
                id: exit.id,
                data: { reasonCategory, wouldRehire: wouldRehire === "Yes", comments },
              })).unwrap();
              await onSaved();
            } catch (err) {
              toast.error(err || t("offboarding:interview_save_failed"));
            }
          }}
          className="!w-full !rounded-lg !h-10 !bg-teal-600 hover:!bg-teal-700 !border-0 !text-white !text-sm"
        />
      </div>
    </div>
  );
};

// Notice period served? When not, the PF is forfeited at settlement — the
// whole payable PF by default, or the amount the admin enters (0 = pay it).
const NoticePfCard = ({ exit, canEdit, onSaved, pfPayable }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [served, setServed] = useState(exit.noticeServed !== false);
  const [deduction, setDeduction] = useState(exit.pfNoticeDeduction ?? "");
  const [note, setNote] = useState(exit.noticeNote || "");
  const [saving, setSaving] = useState(false);
  const locked = !canEdit || exit.status === "Completed" || exit.status === "Cancelled";
  // Once the exit is closed the decision is history — show it read-only.
  const closed = exit.status === "Completed" || exit.status === "Cancelled";

  useEffect(() => {
    setServed(exit.noticeServed !== false);
    setDeduction(exit.pfNoticeDeduction ?? "");
    setNote(exit.noticeNote || "");
  }, [exit.noticeServed, exit.pfNoticeDeduction, exit.noticeNote]);

  const save = async () => {
    if (!served) {
      if (String(deduction ?? "").trim() === "") {
        toast.error(t("offboarding:pf_cut_required", "Enter the PF amount to cut (0 to pay the full PF)."));
        return;
      }
      const amount = Number(deduction);
      if (!Number.isFinite(amount) || amount < 0) {
        toast.error(t("offboarding:pf_cut_invalid", "Enter a valid PF amount."));
        return;
      }
      if (pfPayable != null && amount > pfPayable) {
        toast.error(
          `${t("offboarding:pf_cut_exceeds", "PF to cut can't be more than the employee's PF balance")} (${formatAmount(pfPayable)}).`,
        );
        return;
      }
    }
    setSaving(true);
    try {
      await dispatch(setExitNotice({
        id: exit.id,
        data: { noticeServed: served, pfDeduction: served ? null : Number(deduction), note },
      })).unwrap();
      toast.success(t("offboarding:notice_saved", "Notice period decision saved"));
      onSaved?.();
    } catch (err) {
      toast.error(err || t("offboarding:notice_save_failed", "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  if (closed) {
    const notServed = exit.noticeServed === false;
    return (
      <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7">
        <h2 className="font-semibold text-slate-800 dark:text-white mb-3">{t("offboarding:notice_period", "Notice Period")}</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-500 dark:text-white/50">{t("offboarding:notice_period", "Notice Period")}</span>
            <span className={`inline-flex whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-semibold ${notServed ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>
              {notServed ? t("offboarding:notice_not_served", "Not served") : t("offboarding:notice_served", "Served")}
            </span>
          </div>
          {notServed && (
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-white/50">{t("offboarding:pf_cut_amount", "PF to cut")}</span>
              <span className="font-medium text-slate-800 dark:text-white">{formatAmount(exit.pfNoticeDeduction || 0)}</span>
            </div>
          )}
          {exit.noticeNote && (
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-white/50">{t("offboarding:note", "Note")}</span>
              <span className="font-medium text-slate-800 dark:text-white text-end">{exit.noticeNote}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7">
      <h2 className="font-semibold text-slate-800 dark:text-white mb-1">{t("offboarding:notice_period", "Notice Period")}</h2>
      <p className="text-xs text-slate-500 dark:text-white/50 mb-4">
        {exit.noticePeriodDays ? `${exit.noticePeriodDays} ${t("offboarding:days", "days")} · ` : ""}
        {t("offboarding:notice_pf_hint", "If the notice period wasn't served, PF is not paid — unless you decide to pay some or all of it.")}
      </p>
      <div className="flex gap-2 mb-4">
        {[
          { v: true, label: t("offboarding:notice_served", "Served") },
          { v: false, label: t("offboarding:notice_not_served", "Not served") },
        ].map((o) => (
          <button
            key={String(o.v)}
            type="button"
            disabled={locked}
            onClick={() => setServed(o.v)}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all disabled:opacity-60 ${
              served === o.v
                ? o.v ? "bg-emerald-50 border-emerald-400 text-emerald-700" : "bg-rose-50 border-rose-400 text-rose-700"
                : "bg-white dark:bg-white/5 border-slate-200 dark:border-white/20 text-slate-600 dark:text-white/70"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {!served && (
        <div className="space-y-3 mb-4">
          <FormInput
            label={t("offboarding:pf_cut_amount", "PF to cut")}
            required
            type="number"
            min={0}
            decimal
            decimalPlaces={2}
            value={deduction}
            onValueChange={setDeduction}
            disabled={locked}
            placeholder={pfPayable != null ? `0 – ${formatAmount(pfPayable)}` : ""}
            inputClass="!h-10 !rounded-lg"
          />
          <p className="text-xs text-slate-400">
            {pfPayable != null && <>{t("offboarding:pf_available", "PF balance")}: {formatAmount(pfPayable)}. </>}
            {t("offboarding:pf_cut_hint2", "Enter the full balance to cut all PF, 0 to pay the full PF, or any amount in between.")}
          </p>
        </div>
      )}
      <FormInput
        label={t("offboarding:note", "Note")}
        value={note}
        onValueChange={setNote}
        disabled={locked}
        inputClass="!h-10 !rounded-lg"
        wrapperClass="mb-4"
      />
      {!locked && (
        <Button type="button" title={t("save")} btn="primary" loading={saving} disabled={saving} onClick={save}
          className="!w-auto !rounded-lg !h-10 !px-5 !bg-teal-500 !border-0" />
      )}
    </div>
  );
};

const ExitDetail = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isRTL = i18n.dir() === "rtl";
  const confirmRef = useRef();
  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const exit = useSelector(showCurrentExit);
  const exitLoading = useSelector(showCurrentExitLoading);
  const settlementPreview = useSelector(showSettlementPreview);
  const assignedAssets = useSelector(showAssets);

  useEffect(() => {
    dispatch(fetchExitById(id));
    return () => dispatch(clearCurrentExit());
  }, [dispatch, id]);

  useEffect(() => {
    if (exit && !exit.settlement && exit.status !== "Cancelled") {
      dispatch(fetchSettlementPreview(id));
    }
  }, [dispatch, id, exit]);

  useEffect(() => {
    if (exit?.employeeId) dispatch(fetchAssets({ assignedToId: exit.employeeId }));
  }, [dispatch, exit?.employeeId]);

  if (!checkRoleAuth(view_offboarding)) return null;

  if (exitLoading && !exit) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={4} />
        <SkeletonDetail fields={9} />
      </div>
    );
  }

  if (!exit) {
    return (
      <div className="p-10 text-center text-slate-400">{t("offboarding:not_found")}</div>
    );
  }

  const employeeName = exit.employeeName || "—";
  const department = exit.department || "—";
  const designation = exit.designation || "—";

  const clearance = exit.clearance || {};
  const allCleared = CLEARANCE_SECTIONS.every((s) => clearance[s]?.status === "Cleared");
  const currentStepIdx = STEPS.indexOf(exit.status);

  const openConfirm = (action) => {
    setPendingAction(action);
    queueMicrotask(() => confirmRef.current?.openModal?.(action));
  };

  // Plain computation, not a hook: this runs after the early returns above,
  // and a hook here changes the hook count between renders (crashes the page).
  const confirmCopy = (() => {
    if (!pendingAction) return { title: "", description: "", confirmClass: "" };
    if (pendingAction.type === "cancel") {
      return {
        title: t("offboarding:confirm_cancel_title"),
        description: t("offboarding:confirm_cancel_desc"),
        confirmClass: "",
      };
    }
    if (pendingAction.type === "settlement") {
      return {
        title: t("offboarding:confirm_settlement_title"),
        description: t("offboarding:confirm_settlement_desc"),
        confirmClass: "!bg-[var(--color-teal-500)] !border-[var(--color-teal-500)]",
      };
    }
    if (pendingAction.type === "clear") {
      return {
        title: t("offboarding:confirm_clear_title"),
        description: t("offboarding:confirm_clear_desc", { section: t(`offboarding:${pendingAction.section}`) }),
        confirmClass: "!bg-[var(--color-teal-500)] !border-[var(--color-teal-500)]",
      };
    }
    return {
      title: t("offboarding:confirm_return_asset_title"),
      description: t("offboarding:confirm_return_asset_desc"),
      confirmClass: "!bg-[var(--color-teal-500)] !border-[var(--color-teal-500)]",
    };
  })();

  const onConfirmAction = async () => {
    if (!pendingAction) return;
    setActionLoading(true);
    try {
      if (pendingAction.type === "clear") {
        await dispatch(updateClearanceItem({
          id: exit.id,
          section: pendingAction.section,
          data: { status: "Cleared", notes: pendingAction.notes },
        })).unwrap();
        await dispatch(fetchExitById(id));
        toast.success(t("offboarding:section_cleared", { section: t(`offboarding:${pendingAction.section}`) }));
      } else if (pendingAction.type === "return_asset") {
        await dispatch(returnAsset({
          id: pendingAction.assetId,
          data: { returnDate: dayjs().format("DD/MM/YYYY"), notes: t("offboarding:returned_on_exit") },
        })).unwrap();
        dispatch(fetchAssets({ assignedToId: exit.employeeId }));
      } else if (pendingAction.type === "settlement") {
        await dispatch(processSettlement(exit.id)).unwrap();
        await dispatch(fetchExitById(id));
        toast.success(t("offboarding:exit_completed"));
      } else if (pendingAction.type === "cancel") {
        await dispatch(cancelExit(exit.id)).unwrap();
        await dispatch(fetchExitById(id));
        toast.success(t("offboarding:exit_cancelled"));
      }
    } catch (err) {
      if (pendingAction.type === "clear") toast.error(err || t("offboarding:clear_failed"));
      else if (pendingAction.type === "return_asset") toast.error(err || t("offboarding:return_asset_failed"));
      else if (pendingAction.type === "settlement") toast.error(err || t("offboarding:settlement_failed"));
      else toast.error(err || t("offboarding:cancel_failed"));
    } finally {
      setActionLoading(false);
      confirmRef.current?.closeModal?.();
      setPendingAction(null);
    }
  };

  const settlement = exit.settlement || settlementPreview;
  const canEdit = checkRoleAuth(edit_offboarding);

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 dark:text-white">
          <div className="flex items-center gap-4">
            <Button
              type="button"
              onClick={() => navigate("/offboarding")}
              icon={isRTL ? FiArrowRight : FiArrowLeft}
              className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-white/10 dark:border-white/20 dark:text-white/90 transition-all"
              iconClass="!text-lg"
            />
            <div>
              <h1 className="text-3xl font-bold tracking-tight">{employeeName}</h1>
              <p className="text-mutedForeground text-sm mt-1">
                {exit.employeeCode || "—"} · {designation} · {department}
              </p>
            </div>
          </div>
          <span className={`px-3 py-1.5 rounded-full text-sm font-semibold ${EXIT_STATUS_BADGE[exit.status]}`}>
            {optionLabel(exitStatusOptions, exit.status, t)}
          </span>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-2 mb-7">
          {STEPS.map((step, idx) => (
            <div key={step} className="flex items-center flex-1">
              <div
                className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${
                  idx <= currentStepIdx || exit.status === EXIT_STATUS.COMPLETED
                    ? "bg-teal-500 text-white"
                    : "bg-slate-100 dark:bg-white/10 text-slate-400"
                }`}
              >
                {idx + 1}
              </div>
              <span className="ltr:ml-2 rtl:mr-2 text-xs font-medium text-slate-600 dark:text-white/70 whitespace-nowrap">
                {optionLabel(exitStatusOptions, step, t)}
              </span>
              {idx < STEPS.length - 1 && (
                <div className={`h-0.5 flex-1 mx-3 ${idx < currentStepIdx ? "bg-teal-500" : "bg-slate-100 dark:bg-white/10"}`} />
              )}
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7 border-l-4 !border-l-[var(--color-teal-500)]">
              <h2 className="font-semibold text-slate-800 dark:text-white mb-4">{t("offboarding:exit_info")}</h2>
              <div className="grid grid-cols-2 gap-y-3 text-sm">
                <span className="text-slate-500 dark:text-white/50">{t("offboarding:exit_type")}</span>
                <span className="font-medium text-slate-800 dark:text-white">{optionLabel(exitTypeOptions, exit.exitType, t)}</span>
                <span className="text-slate-500 dark:text-white/50">{t("offboarding:resignation_date")}</span>
                <span className="font-medium text-slate-800 dark:text-white">{exit.resignationDate ? dayjs(exit.resignationDate).format("DD/MM/YYYY") : "—"}</span>
                <span className="text-slate-500 dark:text-white/50">{t("offboarding:last_working_day")}</span>
                <span className="font-medium text-slate-800 dark:text-white">{exit.lastWorkingDay ? dayjs(exit.lastWorkingDay).format("DD/MM/YYYY") : "—"}</span>
                <span className="text-slate-500 dark:text-white/50">{t("offboarding:notice_period_days")}</span>
                <span className="font-medium text-slate-800 dark:text-white">{exit.noticePeriodDays}</span>
                <span className="text-slate-500 dark:text-white/50">{t("offboarding:reason")}</span>
                <span className="font-medium text-slate-800 dark:text-white col-span-1">{exit.reason || "—"}</span>
                <span className="text-slate-500 dark:text-white/50">{t("offboarding:notes")}</span>
                <span className="font-medium text-slate-800 dark:text-white col-span-1">{exit.notes || "—"}</span>
                <span className="text-slate-500 dark:text-white/50">{t("created_by")}</span>
                <span className="font-medium text-slate-800 dark:text-white">{exit.createdByName || "—"}</span>
                <span className="text-slate-500 dark:text-white/50">{t("updated_by")}</span>
                <span className="font-medium text-slate-800 dark:text-white">{exit.updatedByName || "—"}</span>
              </div>
            </div>

            <h2 className="font-semibold text-slate-800 dark:text-white">{t("offboarding:clearance_checklist")}</h2>
            <div className="grid sm:grid-cols-2 gap-5">
              <ClearanceCard
                title={t("offboarding:assets")}
                section="assets"
                item={clearance.assets}
                onCleared={(section, notes) => openConfirm({ type: "clear", section, notes })}
                canEdit={canEdit}
                extra={
                  assignedAssets.length > 0 && (
                    <div className="mb-3 space-y-2">
                      {assignedAssets.map((a) => (
                        <div key={a.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-white/5 text-sm">
                          <span className="text-slate-700 dark:text-white/80">{a.name}</span>
                          {canEdit && (
                          <button
                            type="button"
                            onClick={() => openConfirm({ type: "return_asset", assetId: a.id })}
                            className="text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-300"
                          >
                            {t("offboarding:mark_returned")}
                          </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )
                }
              />
              <ClearanceCard title={t("offboarding:finance")} section="finance" item={clearance.finance} onCleared={(section, notes) => openConfirm({ type: "clear", section, notes })} canEdit={canEdit} />
              <ClearanceCard title={t("offboarding:it")} section="it" item={clearance.it} onCleared={(section, notes) => openConfirm({ type: "clear", section, notes })} canEdit={canEdit} />
              <ClearanceCard title={t("offboarding:manager")} section="manager" item={clearance.manager} onCleared={(section, notes) => openConfirm({ type: "clear", section, notes })} canEdit={canEdit} />
            </div>

            <ExitInterviewCard exit={exit} onSaved={() => dispatch(fetchExitById(id))} canEdit={canEdit} />
          </div>

          {/* Settlement summary */}
          <div className="space-y-6">
            {exit.exitType === "Resignation" && (
              <NoticePfCard
                exit={exit}
                canEdit={canEdit}
                pfPayable={
                  settlement
                    ? Math.max(0, (settlement.pfBalance || 0) + (settlement.pfExitInterest || 0) - ((settlement.pfForfeited || 0) - (settlement.pfNoticeDeducted || 0)))
                    : null
                }
                onSaved={() => { dispatch(fetchExitById(id)); dispatch(fetchSettlementPreview(id)); }}
              />
            )}
            <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7">
              <h2 className="font-semibold text-slate-800 dark:text-white mb-5">{t("offboarding:settlement_summary")}</h2>
              {settlement ? (
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-white/50">{t("offboarding:pending_salary")} ({settlement.pendingSalaryDays}d)</span>
                    <span className="font-semibold text-slate-800 dark:text-white">{formatAmount(settlement.pendingSalaryAmount)}</span>
                  </div>
                  {settlement.payrollAlreadyRun && (
                    <p className="text-xs text-slate-400 -mt-2">{t("offboarding:salary_paid_by_payroll", "This month's salary is paid by its payroll run.")}</p>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-white/50">{t("offboarding:leave_encashment")} ({settlement.encashableDays}d)</span>
                    <span dir="ltr" className="font-semibold text-emerald-600 dark:text-emerald-300">+{formatAmount(settlement.leaveEncashmentAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-white/50">{t("offboarding:pf_balance")}</span>
                    <span dir="ltr" className="font-semibold text-emerald-600 dark:text-emerald-300">+{formatAmount(settlement.pfPayout ?? settlement.pfBalance)}</span>
                  </div>
                  {settlement.pfExitInterest > 0 && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-300 -mt-2">
                      {t("pf:settlement_exit_interest")}: +{formatAmount(settlement.pfExitInterest)}
                    </p>
                  )}
                  {(settlement.pfForfeited || 0) - (settlement.pfNoticeDeducted || 0) > 0 && (
                    <p className="text-xs text-amber-600 dark:text-amber-300 -mt-2">
                      {t("offboarding:pf_forfeited", "Unvested employer PF forfeited")}: {formatAmount((settlement.pfForfeited || 0) - (settlement.pfNoticeDeducted || 0))}
                    </p>
                  )}
                  {settlement.pfNoticeDeducted > 0 && (
                    <p className="text-xs text-rose-600 dark:text-rose-300 -mt-2">
                      {t("offboarding:pf_notice_cut", "PF cut — notice period not served")}: {formatAmount(settlement.pfNoticeDeducted)}
                    </p>
                  )}
                  {settlement.advanceRecovered > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-white/50">{t("offboarding:advance_recovery")}</span>
                      <span dir="ltr" className="font-semibold text-rose-600 dark:text-rose-300">-{formatAmount(settlement.advanceRecovered)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-white/50">{t("offboarding:loan_recovery")}</span>
                    <span dir="ltr" className="font-semibold text-rose-600 dark:text-rose-300">{Number(settlement.loanRecovered ?? settlement.loanOutstanding) > 0 ? "-" : ""}{formatAmount(settlement.loanRecovered ?? settlement.loanOutstanding)}</span>
                  </div>
                  {settlement.loanUnrecovered > 0 && (
                    <p className="text-xs text-rose-600 dark:text-rose-300 -mt-2">
                      {t("offboarding:loan_unrecovered", "Loan still outstanding (not covered by dues)")}: {formatAmount(settlement.loanUnrecovered)}
                    </p>
                  )}
                  <div className="pt-3 mt-2 border-t border-slate-100 dark:border-white/10 flex justify-between items-center">
                    <span className="text-sm font-semibold text-teal-700 dark:text-teal-300">{t("offboarding:net_settlement")}</span>
                    <span className="text-xl font-bold text-teal-700 dark:text-teal-300">{formatAmount(settlement.netSettlement)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-400">{t("offboarding:no_settlement_yet")}</p>
              )}

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-white/10 space-y-3">
                {exit.status === EXIT_STATUS.COMPLETED ? (
                  <div className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-300">
                    <FiCheckCircle className="h-4 w-4" /> {t("offboarding:processed_on")} {exit.settlement?.processedOn ? dayjs(exit.settlement.processedOn).format("DD/MM/YYYY") : ""}
                  </div>
                ) : exit.status === EXIT_STATUS.CANCELLED ? (
                  <div className="flex items-center justify-center gap-2 text-sm font-semibold text-slate-400">
                    <FiXCircle className="h-4 w-4" /> {t("offboarding:cancelled")}
                  </div>
                ) : (
                  <>
                    {canEdit && (
                    <Button
                      type="button"
                      title={t("offboarding:process_settlement")}
                      icon={FiCheckCircle}
                      disabled={!allCleared}
                      onClick={() => openConfirm({ type: "settlement" })}
                      className="!w-full !rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0 !text-white disabled:!opacity-50"
                    />
                    )}
                    {canEdit && !allCleared && (
                      <p className="text-xs text-center text-slate-400">{t("offboarding:complete_clearance_hint")}</p>
                    )}
                    {canEdit && (
                    <button
                      type="button"
                      onClick={() => openConfirm({ type: "cancel" })}
                      className="w-full text-center text-xs font-medium text-slate-400 hover:text-rose-500"
                    >
                      {t("offboarding:cancel_exit")}
                    </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ActionPopup
        ref={confirmRef}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirm={t("yes")}
        cancel={t("cancel")}
        loading={actionLoading}
        confirmClass={confirmCopy.confirmClass}
        onClick={onConfirmAction}
      />
    </div>
  );
};

export default ExitDetail;
