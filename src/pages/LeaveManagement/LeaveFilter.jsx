import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import SelectDropdown from "components/SelectDropdown";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import SearchInput from "components/SearchInput";
import { leaveStatusFilterOptions } from "global/constant";
import { loadLeaveTypes, loadDepartments, leaveTypeById, departmentById } from "global/dropdownLoaders";
import ResetFiltersButton from "components/ResetFiltersButton";

const LeaveFilter = ({ filters, setFilters, resetFilters, isFiltered }) => {
  const { t } = useTranslation();
  // Paginated + server-searched; nothing picked (cleared) = "all".
  const leaveTypeLoader = useMemo(() => loadLeaveTypes(), []);
  const departmentLoader = useMemo(() => loadDepartments(), []);

  const go = (key, val) => {
    setFilters({ page: 1, [key]: val === "all" ? null : val });
  };

  return (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h2 className="text-slate-900 dark:text-white font-bold text-xl">{t("leave:all_requests")}</h2>
        <p className="text-slate-500 dark:text-white/70 text-sm mt-0.5">{t("leave:list_desc")}</p>
      </div>
      <div className="flex flex-col sm:flex-row flex-wrap gap-3">
        <div className="w-full sm:w-[180px]">
          <ApiSelectDropdown
            loadOptions={leaveTypeLoader}
            resolveOption={leaveTypeById}
            selected={filters.filterType ? { id: filters.filterType } : {}}
            setSelected={(v) => go("filterType", v?.id || "all")}
            placeholder="leave:all_types"
          />
        </div>
        <div className="w-full sm:w-[180px]">
          <SelectDropdown
            data={leaveStatusFilterOptions}
            selected={leaveStatusFilterOptions.find((x) => x.id === (filters.filterStatus || "all")) || leaveStatusFilterOptions[0]}
            setSelected={(v) => go("filterStatus", v.id)}
          />
        </div>
        <div className="w-full sm:w-[170px]">
          <ApiSelectDropdown
            loadOptions={departmentLoader}
            resolveOption={departmentById}
            selected={filters.filterDept ? { id: filters.filterDept } : {}}
            setSelected={(v) => go("filterDept", v?.id || "all")}
            placeholder="leave:all_departments"
          />
        </div>
        <div className="w-full sm:w-[220px]">
          <SearchInput
            onSearch={(v) => setFilters({ page: 1, search: v })}
            initialValue={filters.search}
            placeholder={t("leave:search")}
          />
        </div>
      </div>
      <ResetFiltersButton show={isFiltered} onClick={resetFilters} />
    </div>
  );
};

export default LeaveFilter;
