import { useTranslation } from "react-i18next";
import SelectDropdown from "components/SelectDropdown";
import SearchInput from "components/SearchInput";
import { employeeStatusFilterOptions } from "global/constant";
import ResetFiltersButton from "components/ResetFiltersButton";

const EmployeesFilter = ({ filters, setFilters, resetFilters, isFiltered }) => {
  const { t } = useTranslation();

  const selectedStatus =
    employeeStatusFilterOptions.find((status) => status.id === (filters.filterStatus || "all")) ||
    employeeStatusFilterOptions[0];

  const handleStatusChange = (status) => {
    setFilters({ page: 1, filterStatus: status.id === "all" ? null : status.id });
  };

  const handleSearch = (value) => {
    setFilters({ page: 1, search: value });
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex-1 min-w-[220px] max-w-xs">
        <SearchInput
          onSearch={handleSearch}
          initialValue={filters.search}
          placeholder={t("employees:search_employees")}
        />
      </div>
      <div className="w-full sm:w-48">
        <SelectDropdown
          data={employeeStatusFilterOptions}
          selected={selectedStatus}
          setSelected={handleStatusChange}
          hideClear
          classes="!h-10 !rounded-lg"
        />
      </div>
      <ResetFiltersButton show={isFiltered} onClick={resetFilters} />
    </div>
  );
};

export default EmployeesFilter;
