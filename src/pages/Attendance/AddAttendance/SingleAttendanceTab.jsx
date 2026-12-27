import { useTranslation } from "react-i18next";
import FormInput from "components/FormInput";
import FormTextarea from "components/FormTextarea";
import Checkboxes from "components/Checkboxes";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { t as i18nT } from "i18next";

const SingleAttendanceTab = ({
  register,
  errors,
  setValue,
  trigger,
  employeeLoader,
  selectedEmployee,
  onEmployeeChange,
  onDuty,
  setOnDuty,
  selShift,
  setSelShift,
  shiftOptions,
  overtimeHours,
  lockEmployee = false,
}) => {
  const { t } = useTranslation();

  return (
    <>
      <div className="col-span-full">
        <ApiSelectDropdown valueKey="id"
          label={t("attendance:select_employee")}
          loadOptions={employeeLoader}
          selected={selectedEmployee || {}}
          setSelected={onEmployeeChange}
          name="employee_id"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          required
          disabled={lockEmployee}
        />
      </div>
      <FormInput
        label={t("attendance:date")}
        name="date"
        type="date"
        register={register}
        errors={errors}
        required
        max={(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })()}
      />
      <FormInput
        label={t("attendance:check_in")}
        name="check_in"
        type="time"
        register={register}
        errors={errors}
      />
      <FormInput
        label={t("attendance:check_out")}
        name="check_out"
        type="time"
        register={register}
        errors={errors}
      />
      <div>
        <label className="text-sm font-medium text-linkText leading-6 mb-1 block">
          {t("attendance:overtime_hours")}
        </label>
        <div className="h-[46px] rounded-lg border border-slate-200 dark:border-white/20 bg-slate-50 dark:bg-white/5 flex items-center px-4 text-slate-600 dark:text-white/80">
          {/* The server works overtime out from this employee's own schedule for that day (and policy), so a figure here
              would only be a guess that can disagree with what is saved. */}
          <span className="text-sm text-slate-500">{i18nT("ui_calculated_automatically_from_the_employee_s_schedule_when_s")}</span>
        </div>
      </div>
      <div className="col-span-full rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 p-4">
        <Checkboxes
          enabled={onDuty}
          onChange={setOnDuty}
          label={t("attendance:on_duty_label")}
          labelClass="text-sm font-medium text-slate-800 dark:text-white"
        />
        <p className="text-xs text-slate-500 dark:text-white/50 mt-2">{t("attendance:status_auto_hint")}</p>
      </div>
      <FormTextarea
        label={t("attendance:notes")}
        name="notes"
        register={register}
        errors={errors}
        rows={3}
        maxLength={{ value: 500, message: "Maximum length is 500 characters" }}
        placeholder={t("attendance:notes")}
        wrapperClass="col-span-full"
      />
    </>
  );
};

export default SingleAttendanceTab;
