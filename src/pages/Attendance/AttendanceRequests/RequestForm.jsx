import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import Button from "components/Button";
import Checkboxes from "components/Checkboxes";
import FormInput from "components/FormInput";
import FormTextarea from "components/FormTextarea";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadEmployees, toSelected } from "global/dropdownLoaders";
import useSelfEmployeeId from "hooks/useSelfEmployee";
import { erpPost } from "api/erpClient";
import { erpUrls } from "global/config";

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const blank = () => ({ date: localToday(), checkIn: "", checkOut: "", onDuty: false, reason: "" });

/** A linked employee asks for themself; the account owner picks whom it is for. */
const RequestForm = ({ onSaved, onClose }) => {
  const { t } = useTranslation();
  const selfId = useSelfEmployeeId();
  const employeeLoader = useMemo(() => loadEmployees({ status: "active,probation" }), []);
  const [employee, setEmployee] = useState(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const set = (field) => (value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    const response = await erpPost(erpUrls.attendanceRequests, { ...form, employeeId: selfId || employee?.id });
    setSaving(false);
    if (!response?.success) {
      toast.error(response?.message);
      return;
    }
    toast.success(t("attendance:request_sent"));
    onSaved();
  };

  return (
    <form onSubmit={submit} className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
      {!selfId && (
        <div className="md:col-span-3">
          <ApiSelectDropdown
            label={t("attendance:select_employee")}
            loadOptions={employeeLoader}
            selected={employee || {}}
            setSelected={(v) => setEmployee(v?.value ? toSelected(v) : null)}
          />
        </div>
      )}
      <FormInput label={t("attendance:date")} type="date" value={form.date} max={localToday()} onValueChange={set("date")} />
      <FormInput label={t("attendance:check_in")} type="time" value={form.checkIn} onValueChange={set("checkIn")} />
      <FormInput label={t("attendance:check_out")} type="time" value={form.checkOut} onValueChange={set("checkOut")} />
      <div className="md:col-span-3">
        <Checkboxes
          enabled={form.onDuty}
          onChange={set("onDuty")}
          label={t("attendance:on_duty_label")}
          labelClass="text-sm font-medium text-slate-800 dark:text-white"
        />
      </div>
      <div className="md:col-span-3">
        <FormTextarea label={t("attendance:request_reason")} value={form.reason} onValueChange={set("reason")} rows={2} maxLength={500} />
      </div>
      <div className="md:col-span-3 flex justify-end gap-3">
        <Button type="button" title={t("attendance:cancel")} btn="secondary" onClick={onClose} className="!w-auto" />
        <Button type="submit" title={t("attendance:request_send")} btn="primary" disabled={saving} loading={saving} className="!w-auto !text-white" />
      </div>
    </form>
  );
};

export default RequestForm;
