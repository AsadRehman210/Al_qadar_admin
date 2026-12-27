import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import { erpPost } from "api/erpClient";
import { erpUrls } from "global/config";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";

const { add_attendance_policy } = alqadar_role_ids;

const tabClass = (active) =>
  `px-4 py-2 rounded-lg text-sm font-medium transition-all ${
    active ? "bg-teal-500 text-white shadow-sm" : "text-slate-600 dark:text-white/70 hover:bg-slate-200/50 dark:hover:bg-white/10"
  }`;

const GroupTabs = ({ groups, selected, onSelect, onCreated }) => {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  const create = async (event) => {
    event.preventDefault();
    const response = await erpPost(erpUrls.attendanceGroups, { name });
    if (!response?.success) {
      toast.error(response?.message);
      return;
    }
    setName("");
    setAdding(false);
    await onCreated();
    onSelect(response.result.id);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex flex-wrap gap-2 p-1 rounded-xl bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/20">
        {groups.map((group) => (
          <button key={group.id} type="button" onClick={() => onSelect(group.id)} className={tabClass(group.id === selected)}>
            {group.name || t("attendance:group_default")} ({group.memberCount})
          </button>
        ))}
      </div>
      {checkRoleAuth(add_attendance_policy) &&
        (adding ? (
          <form onSubmit={create} className="flex flex-wrap items-center gap-2">
            <FormInput value={name} onValueChange={setName} placeholder={t("attendance:group_name")} maxLength={100} inputClass="!h-10" />
            <Button type="submit" title={t("attendance:group_create")} btn="primary" disabled={name.trim().length < 2} className="!w-auto !h-10 !text-white" />
            <Button type="button" title={t("attendance:cancel")} btn="secondary" onClick={() => setAdding(false)} className="!w-auto !h-10" />
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="text-sm font-semibold text-teal-600 dark:text-teal-300 hover:underline">
            + {t("attendance:group_new")}
          </button>
        ))}
    </div>
  );
};

export default GroupTabs;
