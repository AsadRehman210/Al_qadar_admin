import { useEffect } from "react";
import SalaryTable from "./SalaryTable";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import SalaryFilter from "./SalaryFilter";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tableRows } from "global/constant";
import { useListFilters } from "hooks/useListFilters";
import { SkeletonTable } from "components/Skeleton";
import {
  fetchAllEmployeesPayrollHistory,
  showAllEmployeesPayrollHistory,
  showAllEmployeesPayrollHistoryTotal,
  showAllEmployeesPayrollHistoryLoading,
} from "store/slices/payrollBatchSlice";

const { view_salary } = alqadar_role_ids;

// Read-only view of what Payroll Processing actually computed and paid:
// one row per employee line of every real run (submitted, not cancelled or
// reversed). Filtering, the employee / department names and pagination all
// come from the server.
const Salary = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const rows = useSelector(showAllEmployeesPayrollHistory);
  const total = useSelector(showAllEmployeesPayrollHistoryTotal);
  const loading = useSelector(showAllEmployeesPayrollHistoryLoading);
  const [filters, setFilters] = useListFilters("hr-salary", {
    selectedEmployeeId: null,
    departmentId: null,
    fromMonth: "",
    toMonth: "",
    page: 1,
    limitId: tableRows[0].id,
  });
  const { selectedEmployeeId, departmentId, fromMonth, toMonth, page } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];
  const setPage = (p) => setFilters({ page: p });

  useEffect(() => {
    dispatch(fetchAllEmployeesPayrollHistory({
      page,
      limit: selRows.id,
      employeeId: selectedEmployeeId || undefined,
      departmentId: departmentId || undefined,
      fromMonth: fromMonth || undefined,
      toMonth: toMonth || undefined,
    }));
  }, [dispatch, page, selRows.id, selectedEmployeeId, departmentId, fromMonth, toMonth]);

  const totalPages = Math.max(1, Math.ceil((total || 0) / selRows.id));

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-[partners-cardIn_0.5s_ease-out] dark:text-white">
          <div className="flex flex-col space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">{t("salary:salary")}</h1>
            <p className="text-mutedForeground">{t("salary:salary_module_desc")}</p>
          </div>
        </div>
        <div className="mt-6 bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7 animate-[partners-cardIn_0.5s_ease-out_0.1s_both]">
          {checkRoleAuth(view_salary) && (
            <div className="mb-6">
              <SalaryFilter filters={filters} onChange={(patch) => setFilters({ ...patch, page: 1 })} />
            </div>
          )}
          {checkRoleAuth(view_salary) &&
            (loading ? (
              <SkeletonTable rows={6} columns={7} />
            ) : (
              <SalaryTable
                data={rows || []}
                page={page}
                setPage={setPage}
                selRows={selRows}
                setSelRows={(v) => setFilters({ limitId: v.id, page: 1 })}
                totalPages={totalPages}
              />
            ))}
        </div>
      </div>
    </div>
  );
};

export default Salary;
