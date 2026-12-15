import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import FormInput from "components/FormInput";
import { loadEmployees, employeeById, loadDepartments, departmentById } from "global/dropdownLoaders";

// Filters for the payroll history: employee, department and a month range.
// All of them are applied on the server.
const SalaryFilter = ({ filters, onChange }) => {
  const { t } = useTranslation();
  const employeeLoader = useMemo(() => loadEmployees(), []);
  const departmentLoader = useMemo(() => loadDepartments(), []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-slate-900 dark:text-white font-bold text-xl tracking-tight leading-none">
          {t("salary:salary")}
        </h2>
        <p className="text-slate-500 dark:text-white/70 text-sm mt-1">
          {t("salary:salary_list_desc")}
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <ApiSelectDropdown
          loadOptions={employeeLoader}
          resolveOption={employeeById}
          selected={filters.selectedEmployeeId ? { id: filters.selectedEmployeeId } : {}}
          setSelected={(v) => onChange({ selectedEmployeeId: v?.id || null })}
          placeholder={t("salary:select_employee")}
        />
        <ApiSelectDropdown
          loadOptions={departmentLoader}
          resolveOption={departmentById}
          selected={filters.departmentId ? { id: filters.departmentId } : {}}
          setSelected={(v) => onChange({ departmentId: v?.id || null })}
          placeholder={t("payroll:all_departments")}
        />
        <FormInput
          type="month"
          value={filters.fromMonth || ""}
          onValueChange={(v) => onChange({ fromMonth: v || "" })}
          max={filters.toMonth || undefined}
          placeholder={t("payroll:from_month")}
          inputClass="!h-[42px] !rounded-lg"
        />
        <FormInput
          type="month"
          value={filters.toMonth || ""}
          onValueChange={(v) => onChange({ toMonth: v || "" })}
          min={filters.fromMonth || undefined}
          placeholder={t("payroll:to_month")}
          inputClass="!h-[42px] !rounded-lg"
        />
      </div>
    </div>
  );
};

export default SalaryFilter;
