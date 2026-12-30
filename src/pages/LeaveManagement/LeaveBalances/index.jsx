import { useEffect, useMemo, useState } from "react";
import usePager from "hooks/usePager";
import EmptyResult from "components/EmptyResult";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import useOwnDataOnly from "hooks/useOwnDataOnly";
import useSelfEmployeeId from "hooks/useSelfEmployee";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import Button from "components/Button";
import { fetchLeaveBalance, showLeaveBalance, showLeaveBalanceLoading, clearLeaveBalance } from "store/slices/leaveSlice";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadEmployees, fetchEmployeeOption, toSelected } from "global/dropdownLoaders";
import { SkeletonTable } from "components/Skeleton";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";

const { view_leave } = alqadar_role_ids;

// No bulk "every employee's balance" endpoint exists on the backend — only
// a per-employee lookup (balances are computed live from that employee's
// own leave records) — so this is an employee-picker rather than a matrix
// of every employee at once (avoids an N+1 fetch loop; matches the Salary
// module's same-constraint redesign earlier this session).
const LeaveBalances = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isRTL = i18n.dir() === "rtl";

  const balance = useSelector(showLeaveBalance);
  const balanceLoading = useSelector(showLeaveBalanceLoading);
  const [selEmployee, setSelEmployee] = useState(null);

  // A self-service login sees its own balances; there is nobody else to pick.
  const ownOnly = useOwnDataOnly();
  const selfEmployeeId = useSelfEmployeeId();
  useEffect(() => {
    if (!ownOnly || !selfEmployeeId) return;
    fetchEmployeeOption(selfEmployeeId).then((opt) => {
      if (opt) setSelEmployee({ ...toSelected(opt), department: opt.employee?.departmentName || "—" });
    });
  }, [ownOnly, selfEmployeeId]);

  // Paginated + server-searched employee picker.
  const employeeLoader = useMemo(() => loadEmployees(), []);

  useEffect(() => {
    if (selEmployee?.id) dispatch(fetchLeaveBalance(selEmployee.id));
  }, [selEmployee, dispatch]);

  useEffect(() => {
    return () => dispatch(clearLeaveBalance());
  }, [dispatch]);

  const paginate = usePager(10, selEmployee?.id);

  if (!checkRoleAuth(view_leave)) return null;

  const paged = paginate(balance);
  const totalTaken = balance.reduce((s, b) => s + (b.taken || 0), 0);

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1] space-y-6">
        <div className="flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/leave-management")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md bg-white border border-slate-200 hover:bg-slate-50 dark:bg-white/10 dark:border-white/20"
            iconClass="!text-lg"
          />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t("leave:leave_balances")}</h1>
            <p className="text-mutedForeground">{t("leave:balances_desc")} — {t("leave:year")}: {new Date().getFullYear()}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-4">
          <div className="max-w-md">
            <ApiSelectDropdown
              label={t("leave:employee")}
              disabled={ownOnly}
              hideClear={ownOnly}
              loadOptions={employeeLoader}
              selected={selEmployee || {}}
              setSelected={(v) =>
                setSelEmployee(v?.id ? { ...v, department: v.employee?.departmentName || "—" } : null)
              }
              classes="!h-[46px] !rounded-lg"
            />
          </div>
        </div>

        {!selEmployee ? (
          <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-12 text-center text-slate-400">
            {t("leave:select_employee_hint")}
          </div>
        ) : balanceLoading ? (
          <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-md overflow-hidden p-4">
            <SkeletonTable rows={5} columns={5} />
          </div>
        ) : (
          <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[700px]">
                <thead>
                  <tr className="bg-[var(--color-teal-500)]">
                    <th className="px-4 py-4 text-start font-semibold text-white/95 pl-6">{t("leave:leave_type")}</th>
                    <th className="px-4 py-4 text-center font-semibold text-white/95">{t("leave:entitled")}</th>
                    <th className="px-4 py-4 text-center font-semibold text-white/95">{t("leave:taken")}</th>
                    <th className="px-4 py-4 text-center font-semibold text-white/95">{t("leave:pending")}</th>
                    <th className="px-4 py-4 text-center font-semibold text-white/95">{t("leave:remaining")}</th>
                  </tr>
                </thead>
                <tbody>
                  {balance.length === 0 && (
                    <tr>
                      <td colSpan={5}>
                        <EmptyResult action={null} />
                      </td>
                    </tr>
                  )}
                  {paged.rows.map((b) => (
                    <tr key={b.leaveTypeId} className="border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10">
                      <td className="px-4 py-4 pl-6 font-semibold text-slate-900 dark:text-white">{b.leaveTypeName}</td>
                      <td className="px-4 py-4 text-center text-slate-600 dark:text-white/70">
                        {b.entitled}
                        {b.carriedIn > 0 && (
                          <span className="block text-[11px] text-teal-600">
                            {t("leave:incl_carried", "incl.")} {b.carriedIn} {t("leave:carried_forward", "carried fwd")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center font-semibold text-rose-600">{b.taken}</td>
                      <td className="px-4 py-4 text-center text-amber-600">{b.pending}</td>
                      <td className={`px-4 py-4 text-center font-semibold ${b.remaining <= 3 ? "text-amber-600" : "text-emerald-600"}`}>{b.remaining}</td>
                    </tr>
                  ))}
                </tbody>
                {balance.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-50 dark:bg-white/5">
                      <td className="px-4 py-3 pl-6 font-bold text-slate-700 dark:text-white" colSpan={4}>{t("leave:total_taken")}</td>
                      <td className="px-4 py-3 text-center font-bold text-slate-700 dark:text-white">{totalTaken}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {paged.pager}
          </div>
        )}
      </div>
    </div>
  );
};

export default LeaveBalances;
