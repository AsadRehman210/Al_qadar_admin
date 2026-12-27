import { useEffect, useMemo, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import Button from "components/Button";
import Checkboxes from "components/Checkboxes";
import ApiMultiSelectDropdown from "components/ApiMultiSelectDropdown";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import WeeklySchedule from "pages/Employees/AddEmployees/WeeklySchedule";
import { erpGet, erpPost, erpPut } from "api/erpClient";
import { erpUrls } from "global/config";
import { loadDepartments, makeLoader, employeeOption } from "global/dropdownLoaders";
import { checkRoleAuth, defaultWeeklySchedule, isWeeklyScheduleValid } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";

const { add_attendance_policy, edit_attendance_policy } = alqadar_role_ids;

const card = "bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-6";

/** Duty hours and members of one group (the default group only has members). */
const GroupPanel = ({ group, onChanged }) => {
  const { t } = useTranslation();
  const form = useForm();
  const isDefault = group.id === "default";
  const canEdit = checkRoleAuth(edit_attendance_policy);
  const canAssign = checkRoleAuth(add_attendance_policy);

  const [ownHours, setOwnHours] = useState(Boolean(group.weeklySchedule?.length));
  const [schedule, setSchedule] = useState(group.weeklySchedule?.length ? group.weeklySchedule : defaultWeeklySchedule);
  const [members, setMembers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [department, setDepartment] = useState(null);
  const [busy, setBusy] = useState(false);

  const employeeLoader = useMemo(
    () => makeLoader(erpUrls.employees, (e) => ({ ...employeeOption(e), _id: e.id }), { status: "active,probation" }),
    [],
  );
  const departmentLoader = useMemo(() => loadDepartments(), []);

  const loadMembers = async () => {
    const response = await erpGet(`${erpUrls.attendanceGroups}/${group.id}/members`);
    if (response?.success) setMembers(response.result || []);
  };

  useEffect(() => {
    loadMembers();
  }, [group.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (request, message) => {
    setBusy(true);
    const response = await request();
    setBusy(false);
    if (!response?.success) {
      toast.error(response?.message);
      return false;
    }
    toast.success(message);
    await Promise.all([loadMembers(), onChanged()]);
    return true;
  };

  const saveHours = () => {
    if (ownHours && !isWeeklyScheduleValid(schedule)) {
      toast.error(t("employees:schedule_invalid_range"));
      return;
    }
    send(
      () => erpPut(`${erpUrls.attendanceGroups}/${group.id}`, { weeklySchedule: ownHours ? schedule : [] }),
      t("attendance:group_hours_saved"),
    );
  };

  const addMembers = async () => {
    const saved = await send(
      () =>
        erpPost(`${erpUrls.attendanceGroups}/${group.id}/members`, {
          employeeIds: employees.map((e) => e._id),
          departmentId: department?.value || undefined,
        }),
      t("attendance:group_members_saved"),
    );
    if (saved) {
      setEmployees([]);
      setDepartment(null);
    }
  };

  const applyGroupHours = (member) =>
    send(
      () => erpPut(`${erpUrls.attendanceGroups}/member/${member.id}`, { ownSchedule: false }),
      t("attendance:group_hours_saved"),
    );

  return (
    <div className="space-y-6">
      {!isDefault && canEdit && (
        <div className={card}>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">{t("attendance:group_hours")}</h3>
          <p className="text-sm text-slate-500 dark:text-white/50 mb-4">{t("attendance:group_hours_desc")}</p>
          <Checkboxes
            enabled={ownHours}
            onChange={setOwnHours}
            label={t("attendance:group_has_hours")}
            labelClass="text-sm font-medium text-slate-800 dark:text-white"
          />
          {ownHours && (
            <FormProvider {...form}>
              <div className="mt-4">
                <WeeklySchedule value={schedule} onChange={setSchedule} />
              </div>
            </FormProvider>
          )}
          <div className="flex justify-end mt-4">
            <Button type="button" title={t("attendance:group_save_hours")} btn="primary" onClick={saveHours} disabled={busy} className="!w-auto !text-white" />
          </div>
        </div>
      )}

      <div className={card}>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
          {t("attendance:group_members")} ({members.length})
        </h3>
        <p className="text-sm text-slate-500 dark:text-white/50 mb-4">
          {isDefault ? t("attendance:group_default_members_desc") : t("attendance:group_members_desc")}
        </p>

        {canAssign && (
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-4 items-end mb-5">
            <ApiMultiSelectDropdown
              label={t("attendance:select_employees")}
              loadOptions={employeeLoader}
              selected={employees}
              setSelected={setEmployees}
            />
            <ApiSelectDropdown
              label={t("attendance:group_whole_department")}
              loadOptions={departmentLoader}
              selected={department || {}}
              setSelected={(v) => setDepartment(v?.value ? v : null)}
            />
            <Button
              type="button"
              title={t("attendance:group_add_members")}
              btn="primary"
              onClick={addMembers}
              disabled={busy || (!employees.length && !department)}
              className="!w-auto !text-white"
            />
          </div>
        )}

        {members.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-white/40 py-4 text-center">{t("attendance:group_no_members")}</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/10 max-h-80 overflow-y-auto">
            {members.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <span className="font-medium text-slate-900 dark:text-white">{member.name}</span>
                <span className="text-slate-500 dark:text-white/50">{member.employeeCode}</span>
                {!isDefault && member.ownSchedule && (
                  <>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                      {t("attendance:group_own_hours")}
                    </span>
                    {canEdit && (
                      <button type="button" onClick={() => applyGroupHours(member)} className="text-xs font-semibold text-teal-600 dark:text-teal-300 hover:underline">
                        {t("attendance:group_use_hours")}
                      </button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default GroupPanel;
