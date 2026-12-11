import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import Button from "components/Button";
import SearchInput from "components/SearchInput";
import SelectDropdown from "components/SelectDropdown";
import { IoAdd } from "react-icons/io5";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tableRows, statusFilterOptions, designationLevelFilterOptions } from "global/constant";
import { useListFilters } from "hooks/useListFilters";
import {
  fetchDesignations,
  showDesignations,
  showDesignationsTotal,
  showDesignationsLoading,
} from "store/slices/designationSlice";
import DesignationsTable from "./DesignationsTable";
import ResetFiltersButton from "components/ResetFiltersButton";

const { add_designation, view_designation } = alqadar_role_ids;

const Designations = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [filters, setFilters, resetFilters, isFiltered] = useListFilters("hr-designations", {
    page: 1,
    limitId: tableRows[0].id,
    search: "",
    levelId: "",
    statusId: "",
  });
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];

  const designations = useSelector(showDesignations);
  const totalRecords = useSelector(showDesignationsTotal);
  const loading = useSelector(showDesignationsLoading);

  const levelOpts = designationLevelFilterOptions;
  const statusOpts = statusFilterOptions;
  const filterLevel = levelOpts.find((o) => o.id === filters.levelId) || levelOpts[0];
  const filterStatus = statusOpts.find((o) => o.id === filters.statusId) || statusOpts[0];

  useEffect(() => {
    dispatch(fetchDesignations({
      page: filters.page,
      limit: selRows.id,
      search: filters.search || undefined,
      level: filterLevel?.id || undefined,
      status: filterStatus?.id || undefined,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, filters.page, filters.limitId, filters.search, filters.levelId, filters.statusId]);

  const totalPages = useMemo(() => Math.ceil((totalRecords || 0) / selRows.id) || 1, [totalRecords, selRows]);

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-[partners-cardIn_0.5s_ease-out] dark:text-white">
          <div className="flex flex-col space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">{t("designation:designations")}</h1>
            <p className="text-mutedForeground">{t("designation:module_desc")}</p>
          </div>
          {checkRoleAuth(add_designation) && (
            <div className="relative z-10 shrink-0">
              <Button
                className="!w-auto !rounded-lg !h-11 !px-5 flex-row rtl:flex-row-reverse !border-0 !text-white !bg-gradient-to-br !from-teal-500 !to-teal-600 hover:!from-teal-600 hover:!to-teal-700 hover:-translate-y-0.5"
                onClick={() => navigate("/designations/add")}
                type="button"
                title={t("designation:add_designation")}
                icon={IoAdd}
                btn="primary"
                iconClass="h-4 w-4 text-white"
              />
            </div>
          )}
        </div>

        <div className="mt-6 bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7 animate-[partners-cardIn_0.5s_ease-out_0.1s_both]">
          {checkRoleAuth(view_designation) && (
            <>
              <div className="mb-5 flex flex-wrap gap-3 items-center">
                <div className="flex-1 min-w-[200px] max-w-xs">
                  <SearchInput
                    placeholder={t("designation:search_placeholder")}
                    onSearch={(v) => setFilters({ search: v, page: 1 })}
                    initialValue={filters.search}
                  />
                </div>
                <div className="w-full sm:w-48">
                  <SelectDropdown
                    data={levelOpts}
                    selected={filterLevel}
                    setSelected={(v) => setFilters({ levelId: v?.id || "", page: 1 })}
                    hideClear
                    classes="!h-10 !rounded-lg"
                  />
                </div>
                <div className="w-full sm:w-48">
                  <SelectDropdown
                    data={statusOpts}
                    selected={filterStatus}
                    setSelected={(v) => setFilters({ statusId: v?.id || "", page: 1 })}
                    hideClear
                    classes="!h-10 !rounded-lg"
                  />
                </div>
                <ResetFiltersButton show={isFiltered} onClick={resetFilters} />
              </div>

              <DesignationsTable
                data={designations}
                loading={loading}
                page={filters.page}
                setPage={(p) => setFilters({ page: p })}
                selRows={selRows}
                setSelRows={(v) => setFilters({ limitId: v.id, page: 1 })}
                totalPages={totalPages}
                onDeleted={() => dispatch(fetchDesignations({
                  page: filters.page,
                  limit: selRows.id,
                  search: filters.search || undefined,
                  level: filterLevel?.id || undefined,
                  status: filterStatus?.id || undefined,
                }))}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Designations;
