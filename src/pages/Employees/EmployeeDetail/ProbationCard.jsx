import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import moment from "moment";
import { LuHourglass, LuUserCheck, LuCalendarPlus } from "react-icons/lu";
import Button from "components/Button";
import FormInput from "components/FormInput";
import ActionPopup from "components/ActionPopup";
import { erpPatch } from "api/erpClient";
import { erpUrls } from "global/config";

/**
 * Probation never ends on its own: once the end date passes the employee is
 * flagged "due" and HR either confirms them (→ active) or extends probation
 * to a new date with a reason. Every extension is kept in the history.
 */
const ProbationCard = ({ employee, canEdit, onChanged }) => {
  const { t } = useTranslation();
  const [mode, setMode] = useState(null); // null | "extend"
  const [newEnd, setNewEnd] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const confirmRef = useRef(null);

  if (!employee || employee.status !== "probation") return null;
  const due = Boolean(employee.probationDue);
  const end = employee.probation_end ? moment(employee.probation_end).format("DD/MM/YYYY") : null;
  const history = employee.probationHistory || [];

  const call = async (path, body, okMsg) => {
    setBusy(true);
    try {
      const res = await erpPatch(`${erpUrls.employees}/${employee.id}/probation/${path}`, body);
      if (!res?.success) {
        toast.error(res?.message || t("employees:probation_failed", "Could not update probation"));
        return;
      }
      toast.success(okMsg);
      setMode(null);
      setNewEnd("");
      setReason("");
      onChanged?.();
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => call("confirm", {}, t("employees:probation_confirmed", "Employee confirmed — status is now Active"));
  const extend = () => {
    if (!newEnd) {
      toast.error(t("employees:probation_new_end_required", "Choose the new probation end date"));
      return;
    }
    if (!reason.trim()) {
      toast.error(t("employees:probation_reason_required", "Enter a reason for the extension"));
      return;
    }
    call("extend", { newEndDate: newEnd, reason: reason.trim() }, t("employees:probation_extended", "Probation extended"));
  };

  const tone = due
    ? "border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10"
    : "border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10";

  return (
    <div className={`p-4 rounded-2xl border ${tone}`}>
      <div className="flex flex-wrap items-center gap-4">
        <div className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 bg-white/60 dark:bg-white/10">
          <LuHourglass className={`h-5 w-5 ${due ? "text-rose-600" : "text-sky-600"}`} />
        </div>
        <div className="flex-1 min-w-[220px]">
          <p className={`text-sm font-semibold ${due ? "text-rose-800 dark:text-rose-300" : "text-sky-800 dark:text-sky-300"}`}>
            {due
              ? t("employees:probation_due", "Probation period ended — confirm or extend")
              : t("employees:on_probation", "On probation")}
          </p>
          <p className="text-xs text-slate-600 dark:text-white/60 mt-0.5">
            {end
              ? `${t("employees:probation_end", "Probation end")}: ${end}`
              : t("employees:probation_no_end", "No probation end date set")}
            {history.length > 0 && ` · ${t("employees:extended_times", "Extended")} ${history.length}×`}
          </p>
        </div>
        {canEdit && mode === null && (
          <div className="flex gap-2 shrink-0">
            <Button
              type="button"
              title={t("employees:extend_probation", "Extend")}
              icon={LuCalendarPlus}
              onClick={() => setMode("extend")}
              className="!w-auto !rounded-lg !h-10 !px-4 !border border-slate-200 dark:!border-white/25 !text-slate-700 dark:!text-white !bg-white dark:!bg-white/10"
            />
            <Button
              type="button"
              title={t("employees:confirm_employee", "Confirm employee")}
              icon={LuUserCheck}
              loading={busy}
              disabled={busy}
              onClick={() => confirmRef.current?.openModal()}
              className="!w-auto !rounded-lg !h-10 !px-4 !bg-teal-500 !text-white !border-0"
            />
          </div>
        )}
      </div>

      {mode === "extend" && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <FormInput
            label={t("employees:new_probation_end", "New probation end date")}
            required
            type="date"
            value={newEnd}
            onValueChange={setNewEnd}
            inputClass="!h-10 !rounded-lg"
          />
          <FormInput
            label={t("employees:extension_reason", "Reason")}
            required
            value={reason}
            onValueChange={setReason}
            inputClass="!h-10 !rounded-lg"
          />
          <div className="flex gap-2">
            <Button type="button" title={t("cancel")} onClick={() => setMode(null)}
              className="!w-auto !rounded-lg !h-10 !px-4 !border border-slate-200 !text-slate-700 !bg-white" />
            <Button type="button" title={t("save")} loading={busy} disabled={busy} onClick={extend}
              className="!w-auto !rounded-lg !h-10 !px-4 !bg-teal-500 !text-white !border-0" />
          </div>
        </div>
      )}

      {history.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-white/60">
          {history.map((h, i) => (
            <li key={i}>
              {h.previousEnd ? moment(h.previousEnd).format("DD/MM/YYYY") : "—"} → {moment(h.newEnd).format("DD/MM/YYYY")}
              {h.reason ? ` · ${h.reason}` : ""}
              {h.on ? ` (${moment(h.on).format("DD/MM/YYYY")})` : ""}
            </li>
          ))}
        </ul>
      )}
      <ActionPopup
        ref={confirmRef}
        title={t("employees:confirm_employee", "Confirm employee")}
        description={t("employees:confirm_employee_desc", "End probation and make this employee Active?")}
        confirm={t("yes")}
        cancel={t("cancel")}
        loading={busy}
        confirmClass="!bg-teal-500 !border-teal-500"
        onClick={() => confirm().finally(() => confirmRef.current?.closeModal())}
      />
    </div>
  );
};

export default ProbationCard;
