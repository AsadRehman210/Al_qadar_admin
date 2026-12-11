import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadEmployees, employeeById } from "global/dropdownLoaders";

// Salary has no flat list/search endpoint on the backend — every lookup is
// scoped to one employee, so this filter is really an employee picker that
// drives what the rest of the page fetches and displays. The picker itself
// is paginated + server-searched; a restored id gets its label by id.
const SalaryFilter = ({ selectedEmployeeId, onSelectEmployee }) => {
  const { t } = useTranslation();
  const employeeLoader = useMemo(() => loadEmployees(), []);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between flex-wrap">
        <div>
          <h2 className="text-slate-900 dark:text-white font-bold text-xl tracking-tight leading-none">
            {t("salary:salary")}
          </h2>
          <p className="text-slate-500 dark:text-white/70 text-sm mt-1">
            {t("salary:salary_list_desc")}
          </p>
        </div>
        <div className="min-w-[260px] w-full sm:w-auto">
          <ApiSelectDropdown
            loadOptions={employeeLoader}
            resolveOption={employeeById}
            selected={selectedEmployeeId ? { id: selectedEmployeeId } : {}}
            setSelected={(v) => onSelectEmployee?.(v?.id || null)}
            placeholder={t("salary:select_employee")}
          />
        </div>
      </div>
    </div>
  );
};

export default SalaryFilter;
