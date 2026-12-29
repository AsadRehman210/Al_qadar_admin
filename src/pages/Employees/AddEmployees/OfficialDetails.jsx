import { useEffect, useMemo, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import moment from "moment";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import Datepicker from "components/Datepicker";
import Checkboxes from "components/Checkboxes";
import Button from "components/Button";
import Calender from "images/icons/calender.png";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import {
  loadDepartments,
  loadDesignations,
  makeLoader,
  employeeOption,
  departmentById,
  designationById,
  fetchEmployeeOption,
  fetchFirstOption,
  toSelected,
} from "global/dropdownLoaders";
import { defaultWeeklySchedule, isWeeklyScheduleValid } from "global/helper";
import {
  employeeStatusOptions,
  employmentTypeOptions,
  noManagerOption,
} from "global/constant";
import { erpUrls } from "global/config";
import WeeklySchedule from "./WeeklySchedule";

const HOD_ALLOWED_STATUSES = ["active", "probation"];
const MANAGER_ALLOWED_STATUSES = ["active", "probation"];

const OfficialDetails = ({ setSelectedIndex, setValidValues, existing }) => {
  const { t } = useTranslation();

  // Paginated + server-searched pickers (50 per page, next page on scroll).
  // Managers: active/probation only (server-filtered), never the employee
  // being edited.
  const deptLoader = useMemo(() => loadDepartments({ status: "Active" }), []);
  const managerLoader = useMemo(
    () =>
      makeLoader(
        erpUrls.employees,
        (e) => (e.id === existing?.id ? null : employeeOption(e)),
        { status: MANAGER_ALLOWED_STATUSES.join(",") },
      ),
    [existing?.id],
  );

  const [selDept, setSelDept] = useState(null);
  const [selStatus, setSelStatus] = useState(
    () => employeeStatusOptions.find((s) => s.id === existing?.status) || null,
  );
  const [selEmpType, setSelEmpType] = useState(
    () => employmentTypeOptions.find((s) => s.id === existing?.employment_type) ?? null,
  );
  const [selManager, setSelManager] = useState(null);
  const [weeklySchedule, setWeeklySchedule] = useState(
    () => (existing?.weekly_schedule?.length ? existing.weekly_schedule : defaultWeeklySchedule),
  );
  const [selJoin, setSelJoin] = useState(() =>
    existing?.joining_date ? moment(existing.joining_date).format("DD-MM-YYYY") : "",
  );
  const [selProbation, setSelProbation] = useState(() =>
    existing?.probation_end ? moment(existing.probation_end).format("DD-MM-YYYY") : "",
  );
  const [selResignation, setSelResignation] = useState(() =>
    existing?.resignation_date ? moment(existing.resignation_date).format("DD-MM-YYYY") : "",
  );
  const [selRetirement, setSelRetirement] = useState(() =>
    existing?.retirement_date ? moment(existing.retirement_date).format("DD-MM-YYYY") : "",
  );
  const [selTermination, setSelTermination] = useState(() =>
    existing?.termination_date ? moment(existing.termination_date).format("DD-MM-YYYY") : "",
  );
  const [selLastSeen, setSelLastSeen] = useState(() =>
    existing?.last_seen_date ? moment(existing.last_seen_date).format("DD-MM-YYYY") : "",
  );
  // Not a stored Employee field — a one-time action read by Salary.jsx's
  // final submit, which (if checked) calls updateDepartment to point that
  // department's hodEmployeeId at this employee. Passed across tabs the same
  // way designation_overtime_rate already is: setValue only, no register().
  const [setAsHod, setSetAsHod] = useState(false);

  const {
    register,
    formState: { errors },
    setValue,
    trigger,
    watch,
    getFieldState,
  } = useFormContext();

  useEffect(() => {
    setValue("setAsHod", setAsHod);
  }, [setAsHod, setValue]);

  // HOD is only valid for active/probation — drop the flag when status leaves that set.
  useEffect(() => {
    if (setAsHod && !HOD_ALLOWED_STATUSES.includes(selStatus?.id)) {
      setSetAsHod(false);
    }
  }, [selStatus?.id, setAsHod]);

  const [lifecycleDateError, setLifecycleDateError] = useState(null);

  // Exactly one lifecycle date makes sense per status — show only that one.
  const LIFECYCLE_DATE_FIELD = {
    probation: "probation_end",
    resigned: "resignation_date",
    retired: "retirement_date",
    terminated: "termination_date",
    absconding: "last_seen_date",
  };
  const currentStatus = watch("status") || selStatus?.id;
  const lifecycleField = LIFECYCLE_DATE_FIELD[currentStatus];

  // Switching status remounts the lifecycle Datepicker — clear any stale error/date
  // so Probation End doesn't keep a wrong auto-filled value from a prior open.
  useEffect(() => {
    setLifecycleDateError(null);
    if (lifecycleField === "probation_end" && !existing?.probation_end) {
      setSelProbation("");
      setValue("probation_end", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lifecycleField]);

  const LIFECYCLE_DATE_LABEL = {
    probation_end: t("employees:probation_end"),
    resignation_date: t("employees:resignation_date"),
    retirement_date: t("employees:retirement_date"),
    termination_date: t("employees:termination_date"),
    last_seen_date: t("employees:last_seen_date"),
  };
  const LIFECYCLE_DATE_STATE = {
    probation_end: [selProbation, setSelProbation],
    resignation_date: [selResignation, setSelResignation],
    retirement_date: [selRetirement, setSelRetirement],
    termination_date: [selTermination, setSelTermination],
    last_seen_date: [selLastSeen, setSelLastSeen],
  };

  // Department: the employee's own (edit) or the first one (create).
  useEffect(() => {
    let alive = true;
    // Edit mode shows the employee's own department; when adding, nothing is
    // pre-selected (the user picks it).
    const pick = existing?.departmentId ? departmentById(existing.departmentId).then(toSelected) : Promise.resolve(null);
    pick.then((opt) => alive && opt && setSelDept((cur) => cur || opt)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [existing?.departmentId, deptLoader]);

  // Designation list cascades off the selected department only — never fall
  // back to other departments' titles (cross-dept pairing is invalid).
  const deptId = selDept?.id || null;
  const designationLoader = useMemo(
    () => loadDesignations(() => (deptId ? { departmentId: deptId, status: "Active" } : false)),
    [deptId],
  );

  const [selRole, setSelRole] = useState(null);

  // Carry the designation's overtime rate into the shared form so the Salary
  // step can show it read-only (overtime rate lives on Designation).
  const applyRole = (opt) => {
    setSelRole(opt?.id ? opt : null);
    setValue("designationId", opt?.id || "");
    setValue("designation_overtime_rate", opt?.overtimeRate ?? 0);
  };

  // On every department change: the employee's real designation if it
  // belongs to this department (edit mode), else the department's first.
  useEffect(() => {
    if (!deptId) {
      applyRole(null);
      return;
    }
    let alive = true;
    const own =
      existing?.designationId && existing?.departmentId === deptId
        ? designationById(existing.designationId).then(toSelected)
        : Promise.resolve(null);
    own
      
      .then((opt) => alive && applyRole(opt))
      .catch(() => alive && applyRole(null));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deptId]);

  const onSelectRole = (opt) => applyRole(opt);

  // Edit mode: show the employee's current manager.
  useEffect(() => {
    if (!existing?.managerEmployeeId) return;
    let alive = true;
    fetchEmployeeOption(existing.managerEmployeeId).then((opt) => alive && opt && setSelManager(toSelected(opt)));
    return () => {
      alive = false;
    };
  }, [existing?.managerEmployeeId]);

  const STEP_FIELDS = [
    "employeeCode",
    "departmentId",
    "designationId",
    "joining_date",
    "status",
    "employment_type",
    "work_location",
    "biometricId",
  ];

  const FIELD_LABELS = {
    employeeCode: t("employees:employee_id"),
    departmentId: t("employees:department"),
    designationId: t("employees:designation"),
    joining_date: t("employees:joining_date"),
    status: t("status"),
    employment_type: t("employees:employment_type"),
    work_location: t("employees:work_location"),
    biometricId: t("employees:biometric_id"),
    ...(lifecycleField ? { [lifecycleField]: LIFECYCLE_DATE_LABEL[lifecycleField] } : {}),
  };

  const onNext = async (e) => {
    e.preventDefault();
    const fieldsToValidate = lifecycleField
      ? [...STEP_FIELDS, lifecycleField]
      : STEP_FIELDS;
    const valid = await trigger(fieldsToValidate);
    if (!weeklySchedule.some((d) => d.isWorking)) {
      toast.error(t("employees:schedule_needs_working_day"));
      return;
    }
    if (!isWeeklyScheduleValid(weeklySchedule)) {
      toast.error(t("employees:schedule_invalid_range"));
      return;
    }
    if (lifecycleField && selJoin) {
      const lifeVal = LIFECYCLE_DATE_STATE[lifecycleField][0];
      if (lifeVal && !moment(lifeVal, "DD-MM-YYYY").isAfter(moment(selJoin, "DD-MM-YYYY"), "day")) {
        toast.error(t("employees:lifecycle_after_joining", "This date must be after the joining date"));
        return;
      }
    }
    if (valid) {
      setValidValues(2);
      setSelectedIndex(2);
    } else {
      // getFieldState (not the destructured `errors`, which is a snapshot
      // from render time) reflects the state trigger() just computed, so the
      // toast can name exactly which fields are still invalid.
      const invalidFields = fieldsToValidate.filter((f) => getFieldState(f).invalid);
      toast.error(
        invalidFields.length
          ? `${t("employees:fill_required_fields")} ${invalidFields.map((f) => FIELD_LABELS[f] || f).join(", ")}`
          : t("employees:fill_required_fields"),
      );
    }
  };

  return (
    <form onSubmit={onNext} className="w-full">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <FormInput
          label={t("employees:employee_id")}
          name="employeeCode"
          register={register}
          errors={errors}
          placeholder={t("employees:employee_id_auto_hint")}
          pattern={/[A-Za-z0-9\-_]/}
          minLength={2}
          maxLength={20}
        />
        <ApiSelectDropdown
          label={t("employees:department")}
          loadOptions={deptLoader}
          selected={selDept || {}}
          setSelected={(v) => setSelDept(v?.id ? v : null)}
          name="departmentId"
          valueKey="id"
          register={register} errors={errors}
          setValue={setValue}
          trigger={trigger}
          required
        />
        <ApiSelectDropdown
          label={t("employees:designation")}
          loadOptions={designationLoader}
          reloadKey={deptId}
          selected={selRole || {}}
          setSelected={onSelectRole}
          name="designationId"
          valueKey="id"
          register={register} errors={errors}
          setValue={setValue}
          trigger={trigger}
          required
          emptyMessage={t("employees:no_designations_for_department")}
          disabled={!selDept?.id}
        />
        <div className="md:col-span-2">
          <Checkboxes
            enabled={setAsHod}
            onChange={setSetAsHod}
            label={t("employees:set_as_hod")}
            disabled={!selDept?.id || !HOD_ALLOWED_STATUSES.includes(selStatus?.id)}
          />
          {selDept?.id && !HOD_ALLOWED_STATUSES.includes(selStatus?.id) && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
              {t("employees:set_as_hod_requires_active")}
            </p>
          )}
        </div>
        <div className="relative">
          <Datepicker
            label={t("employees:joining_date")}
            name="joining_date"
            errors={errors}
            position="right"
            Icon={Calender}
            register={register}
            trigger={trigger}
            setValue={setValue}
            selected={selJoin}
            setSelected={setSelJoin}
            defaultValue={false}
            required
          />
        </div>
        <ApiSelectDropdown
          label={t("employees:manager")}
          loadOptions={managerLoader}
          selected={selManager || {}}
          setSelected={(v) => setSelManager(v?.id ? v : null)}
          placeholder={noManagerOption.title}
          name="managerEmployeeId"
          valueKey="id"
          register={register}
          setValue={setValue}
          trigger={trigger}
        />
        <SelectDropdown
          label={t("status")}
          // Leaving statuses (resigned/retired/terminated/absconding) are set
          // only by Offboarding's final settlement — the server rejects them
          // here — so an editable employee only switches probation <-> active.
          data={
            existing && !["probation", "active"].includes(existing.status)
              ? employeeStatusOptions.filter((s) => s.id === existing.status)
              : employeeStatusOptions.filter((s) => ["probation", "active"].includes(s.id))
          }
          selected={selStatus}
          setSelected={setSelStatus}
          name="status"
          valueKey="id"
          register={register}
          setValue={setValue}
          trigger={trigger}
          required
        />
        <FormInput
          label={t("employees:work_location")}
          name="work_location"
          register={register}
          errors={errors}
          pattern={/[a-zA-Z0-9\s.'-]/}
          minLength={2}
          maxLength={100}
        />
        <FormInput
          label={t("employees:biometric_id")}
          name="biometricId"
          register={register}
          errors={errors}
          maxLength={30}
        />
        <SelectDropdown
          label={t("employees:employment_type")}
          data={employmentTypeOptions}
          selected={selEmpType}
          setSelected={setSelEmpType}
          name="employment_type"
          valueKey="id"
          register={register} errors={errors}
          setValue={setValue}
          trigger={trigger}
          required
        />
        {lifecycleField && (
          <div className="relative">
            <Datepicker
              key={lifecycleField}
              label={LIFECYCLE_DATE_LABEL[lifecycleField]}
              name={lifecycleField}
              errors={errors}
              position="right"
              Icon={Calender}
              register={register}
              trigger={trigger}
              setValue={setValue}
              selected={LIFECYCLE_DATE_STATE[lifecycleField][0]}
              setSelected={(v) => {
                setLifecycleDateError(null);
                LIFECYCLE_DATE_STATE[lifecycleField][1](v);
              }}
              isDefaultSelection={false}
              defaultValue={false}
              required={t("this_field_is_required")}
              customError={lifecycleDateError}
              setCustomError={setLifecycleDateError}
              min={selJoin ? moment(selJoin, "DD-MM-YYYY").add(1, "day").format("DD-MM-YYYY") : undefined}
              minErrorMessage={t("employees:lifecycle_after_joining", "This date must be after the joining date")}
            />
          </div>
        )}
      </div>
      <div className="mt-6">
        <WeeklySchedule value={weeklySchedule} onChange={setWeeklySchedule} />
      </div>
      <div className="flex flex-wrap gap-3 justify-end mt-7 pt-6 border-t border-slate-200 dark:border-white/20">
        <Button
          type="button"
          title={t("back")}
          btn="outline"
          onClick={() => setSelectedIndex(0)}
        />
        <Button type="submit" title={t("next")} btn="primary" />
      </div>
    </form>
  );
};

export default OfficialDetails;
