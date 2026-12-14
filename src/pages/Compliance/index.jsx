import { formatDisplayDate } from "global/helper";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { LuShieldAlert, LuCalendarClock } from "react-icons/lu";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { SkeletonCards } from "components/Skeleton";
import SelectDropdown from "components/SelectDropdown";
import SearchInput from "components/SearchInput";
import Pagination from "components/Pagination";
import Table from "components/Table";
import TableState from "components/TableState";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { useListFilters } from "hooks/useListFilters";
import { tableRows } from "global/constant";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import ResetFiltersButton from "components/ResetFiltersButton";

const { view_employee } = alqadar_role_ids;

const WINDOW_OPTS = [30, 60, 90];

const DOC_FIELDS = [
  { key: "national_id_expiry", labelKey: "orgHr:national_id" },
  { key: "work_permit_expiry", labelKey: "orgHr:work_permit" },
];

const Compliance = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [filters, setFilters, resetFilters, isFiltered] = useListFilters("hr-compliance", {
    search: "",
    windowDays: 60,
    docFilter: "all",
    page: 1,
    limitId: tableRows[0].id,
  });
  const { windowDays, docFilter, search } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchActiveEmployees = useCallback(async () => {
    setLoading(true);
    try {
      let page = 1;
      const all = [];
      while (true) {
        const query = buildQuery({ page, limit: 200, status: "active" });
        const res = await erpGet(`${erpUrls.employees}?${query}`);
        if (!res?.success) break;
        const batch = res.result || [];
        all.push(...batch);
        if (page >= (res.total_pages || 1) || !batch.length) break;
        page += 1;
      }
      setEmployees(all);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActiveEmployees();
  }, [fetchActiveEmployees]);

  const today = dayjs();

  const rows = useMemo(() => {
    const out = [];
    employees.forEach((emp) => {
      DOC_FIELDS.forEach(({ key, labelKey }) => {
        const dateStr = emp[key];
        if (!dateStr) return;
        const expiry = dayjs(dateStr);
        const daysLeft = expiry.diff(today, "day");
        if (daysLeft > windowDays) return;
        out.push({
          employeeId: emp.id,
          employeeName: `${emp.first_name || ""} ${emp.last_name || ""}`.trim(),
          employeeIdNo: emp.employeeCode,
          department: emp.departmentName || "—",
          docKey: key,
          docLabel: t(labelKey),
          expiryDate: dayjs(dateStr).format("YYYY-MM-DD"),
          daysLeft,
        });
      });
    });
    return out.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [employees, windowDays, today, t]);

  const filtered = useMemo(() => {
    let list = docFilter === "all" ? rows : rows.filter((r) => r.docKey === docFilter);
    const q = (search || "").trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.employeeName.toLowerCase().includes(q) ||
          String(r.employeeIdNo || "").toLowerCase().includes(q) ||
          String(r.department || "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [rows, docFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / selRows.id));
  const currentPage = Math.min(filters.page, totalPages);
  const paginatedFiltered = useMemo(() => {
    const start = (currentPage - 1) * selRows.id;
    return filtered.slice(start, start + selRows.id);
  }, [filtered, currentPage, selRows.id]);
  const expiredCount = filtered.filter((r) => r.daysLeft < 0).length;
  const soonCount = filtered.filter((r) => r.daysLeft >= 0).length;

  const statusFor = (daysLeft) => {
    if (daysLeft < 0) return { label: t("orgHr:expired"), cls: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" };
    return { label: t("orgHr:expiring_soon"), cls: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" };
  };

  if (!checkRoleAuth(view_employee)) return null;

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1] space-y-6">
        <div className="dark:text-white">
          <h1 className="text-3xl font-bold tracking-tight">{t("orgHr:compliance")}</h1>
          <p className="text-mutedForeground mt-1">{t("orgHr:compliance_desc")}</p>
        </div>

        {loading ? (
          <SkeletonCards count={2} columns="grid-cols-2" />
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-600 text-white">
              <p className="text-xs font-medium opacity-80 mb-1">{t("orgHr:expired")}</p>
              <p className="text-2xl font-bold flex items-center gap-2"><LuShieldAlert className="h-5 w-5" /> {expiredCount}</p>
            </div>
            <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white">
              <p className="text-xs font-medium opacity-80 mb-1">{t("orgHr:expiring_soon")}</p>
              <p className="text-2xl font-bold flex items-center gap-2"><LuCalendarClock className="h-5 w-5" /> {soonCount}</p>
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-xl text-slate-900 dark:text-white">{t("orgHr:all_documents")}</h2>
            <div className="flex flex-wrap gap-2">
              <div className="flex gap-1 bg-slate-100 dark:bg-white/5 rounded-xl p-1 max-w-full overflow-x-auto whitespace-nowrap">
                {[{ id: "all", label: t("orgHr:all_documents") }, ...DOC_FIELDS.map((d) => ({ id: d.key, label: t(d.labelKey) }))].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilters({ docFilter: opt.id, page: 1 })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${docFilter === opt.id ? "bg-white dark:bg-white/20 text-teal-600 shadow" : "text-slate-600 dark:text-white/60 hover:text-slate-800"}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-1 bg-slate-100 dark:bg-white/5 rounded-xl p-1 max-w-full overflow-x-auto whitespace-nowrap">
                {WINDOW_OPTS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setFilters({ windowDays: d, page: 1 })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${windowDays === d ? "bg-white dark:bg-white/20 text-teal-600 shadow" : "text-slate-600 dark:text-white/60 hover:text-slate-800"}`}
                  >
                    {t("orgHr:within_days", { count: d })}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 mb-5">
            <div className="flex-1 min-w-[220px] max-w-xs">
              <SearchInput
                placeholder={`${t("search")}...`}
                onSearch={(v) => setFilters({ search: v, page: 1 })}
                initialValue={search}
              />
            </div>
            <ResetFiltersButton show={isFiltered} onClick={resetFilters} />
          </div>

          <Table className="overflow-hidden">
            <div className="min-w-[750px]">
              <table className="w-full border-collapse text-sm mb-0">
                <thead>
                  <tr className="bg-[var(--color-teal-500)] border-none">
                    {[t("employees:employee_name"), t("employees:department"), t("orgHr:document_type"), t("orgHr:expiry_date"), t("orgHr:days_left"), t("status")].map((h, i) => (
                      <th
                        key={h}
                        className={`px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap ${i === 0 ? "pl-6 rounded-tl-md" : ""} ${i === 5 ? "pr-6 rounded-tr-md" : ""}`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <TableState loading={loading} data={paginatedFiltered} colSpan={6}>
                    {paginatedFiltered.map((r) => {
                      const status = statusFor(r.daysLeft);
                      return (
                        <tr
                          key={`${r.employeeId}-${r.docKey}`}
                          className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 cursor-pointer last:[&_td]:border-b-0"
                          onClick={() => navigate(`/employees/details/${r.employeeId}`)}
                        >
                          <td className="px-4 py-4 pl-6">
                            <p className="font-semibold text-slate-900 dark:text-white">{r.employeeName}</p>
                            <p className="text-xs text-slate-500 dark:text-white/60">{r.employeeIdNo}</p>
                          </td>
                          <td className="px-4 py-4 text-slate-600 dark:text-white/70">{r.department}</td>
                          <td className="px-4 py-4 text-slate-600 dark:text-white/70">{r.docLabel}</td>
                          <td className="px-4 py-4 text-slate-600 dark:text-white/70">{formatDisplayDate(r.expiryDate)}</td>
                          <td className={`px-4 py-4 font-semibold ${r.daysLeft < 0 ? "text-rose-600" : "text-amber-600"}`}>
                            {r.daysLeft < 0
                              ? t("orgHr:days_ago", { count: Math.abs(r.daysLeft) })
                              : t("orgHr:days_remaining", { count: r.daysLeft })}
                          </td>
                          <td className="px-4 py-4 pr-6">
                            <span className={`inline-flex whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${status.cls}`}>{status.label}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </TableState>
                </tbody>
              </table>
            </div>
          </Table>

          <div className="flex items-center flex-wrap gap-4 mt-6 pt-5 border-t border-slate-200 dark:border-white/20 [&_.pagination_li.selected_a]:!bg-gradient-to-br [&_.pagination_li.selected_a]:!from-teal-500 [&_.pagination_li.selected_a]:!to-teal-600 [&_.pagination_li.selected_a]:!border-transparent [&_.pagination_li.selected_a]:!text-white [&_.pagination_li_a:hover]:!text-teal-600 [&_.pagination_li_a:hover]:!bg-teal-50 dark:[&_.pagination_li_a:hover]:!border-teal-500 dark:[&_.pagination_li_a:hover]:!text-teal-300 dark:[&_.pagination_li_a:hover]:!bg-teal-500/20">
            <div className="flex items-center gap-4">
              <SelectDropdown
                data={tableRows}
                selected={selRows}
                setSelected={(v) => setFilters({ limitId: v.id, page: 1 })}
                hideClear
                classes="!h-10 !rounded-lg"
              />
              <span className="whitespace-nowrap">{t("per_page")}</span>
            </div>
            <div className="pagination ltr:ml-auto rtl:mr-auto">
              <Pagination
                breakLabel="..."
                nextLabel={<FaAngleRight />}
                previousLabel={<FaAngleLeft />}
                onPageChange={(e) => setFilters({ page: e.selected + 1 })}
                pageRangeDisplayed={3}
                marginPagesDisplayed={1}
                pageCount={totalPages}
                forcePage={currentPage - 1}
                renderOnZeroPageCount={null}
                containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Compliance;
