import { useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import Button from "components/Button";
import { IoAdd } from "react-icons/io5";
import { AiOutlineEdit } from "react-icons/ai";
import SearchInput from "components/SearchInput";
import { buildCoaTree, checkRoleAuth } from "global/helper";
import {
  coaAccountTypeBadge,
  coaAccountTypeFilterOptions,
  coaAccountSubTypeOptions,
} from "global/constant";
import { alqadar_role_ids } from "global/alqadarRoles";
import { fetchChartOfAccounts, showChartOfAccounts, showChartOfAccountsLoading } from "store/slices/financeSlice";
import FinancePage from "../FinancePage";
import { SkeletonTable } from "components/Skeleton";
import EmptyState from "components/EmptyState";
import { useListFilters } from "hooks/useListFilters";
import { labelOf } from "components/AuditMeta";
import SelectDropdown from "components/SelectDropdown";
import Pagination from "components/Pagination";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { tableRows } from "global/constant";
import { tv } from "global/translateValue";

const { view_finance_coa, add_finance_coa } = alqadar_role_ids;

const SUB_TYPE_LABELS = {
  ...Object.fromEntries(coaAccountSubTypeOptions.map((o) => [o.id, o.title])),
  // System accounts use this spelling; same meaning as "cogs".
  cost_of_goods_sold: "Cost of Goods Sold",
  owner_capital: "Owner's Capital",
  owner_drawings: "Owner's Drawings",
};

const ChartOfAccounts = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const accounts = useSelector(showChartOfAccounts);
  const loading = useSelector(showChartOfAccountsLoading);
  const [filters, setFilters] = useListFilters("finance-chart-of-accounts", {
    search: "",
    filterType: "All",
    page: 1,
    limitId: tableRows[0].id,
  });
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];

  useEffect(() => {
    dispatch(fetchChartOfAccounts());
  }, [dispatch]);

  const rows = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    if (q || filters.filterType !== "All") {
      return accounts.filter((a) => {
        const matchType = filters.filterType === "All" || a.type === filters.filterType;
        const matchQ = !q || a.code?.toLowerCase().includes(q) || a.name?.toLowerCase().includes(q);
        return matchType && matchQ;
      }).map((a) => ({ ...a, depth: 0 }));
    }
    return buildCoaTree(accounts);
  }, [filters.search, filters.filterType, accounts]);

  const totalPages = Math.max(1, Math.ceil(rows.length / selRows.id));
  const currentPage = Math.min(filters.page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * selRows.id;
    return rows.slice(start, start + selRows.id);
  }, [rows, currentPage, selRows.id]);

  return (
    <FinancePage
      title={t("finance:coa_title")}
      description={t("finance:coa_desc")}
      action={
        checkRoleAuth(add_finance_coa) ? (
          <Button
            className="!w-auto !rounded-lg !h-11 !px-5 flex-row rtl:flex-row-reverse !border-0 !text-white !bg-gradient-to-br !from-teal-500 !to-teal-600 hover:!from-teal-600 hover:!to-teal-700"
            onClick={() => navigate("/finance/coa/add")}
            type="button"
            title={t("finance:add_account")}
            icon={IoAdd}
            btn="primary"
            iconClass="h-4 w-4 text-white"
          />
        ) : null
      }
    >
      {checkRoleAuth(view_finance_coa) && (
        <>
          <div className="mb-5 flex flex-wrap gap-3 items-center">
            <div className="flex-1 min-w-[200px] max-w-xs">
              <SearchInput placeholder={t("finance:search_placeholder")} onSearch={(v) => setFilters({ search: v, page: 1 })} initialValue={filters.search} />
            </div>
            <div className="flex flex-wrap gap-2">
              {coaAccountTypeFilterOptions.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setFilters({ filterType: opt.id, page: 1 })}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${filters.filterType === opt.id ? "bg-teal-600 text-white" : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-white/70 hover:bg-teal-50"}`}
                >
                  {t(opt.title, { ns: "translation" })}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <SkeletonTable rows={8} columns={6} />
          ) : rows.length === 0 ? (
            <EmptyState />
          ) : (
            <>
            <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
              <table className="w-full border-collapse text-sm mb-0">
                <thead>
                  <tr className="bg-[var(--color-teal-500)] border-none">
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pl-6 rounded-tl-md">{t("finance:account_code")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:account_name")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:account_type")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:coa_sub_type")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:coa_parent")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("product:status")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">
                      {t("created_by")}
                    </th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">
                      {t("updated_by")}
                    </th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pr-6 rounded-tr-md w-[80px]">{t("product:actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRows.map((row) => {
                    const parentAcc = row.parentId ? accounts.find((a) => a.id === row.parentId) : null;
                    return (
                      <tr key={row.id} className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0">
                        <td className="px-4 py-4 align-middle font-mono font-semibold" style={{ paddingLeft: `${24 + (row.depth || 0) * 20}px` }}>
                          {(row.depth || 0) > 0 && <span className="text-slate-400 mr-1">└</span>}
                          <Link to={`/finance/ledger?accountId=${row.id}`} className="hover:text-teal-600" title={t("finance:ledger_title")}>
                            {row.code}
                          </Link>
                        </td>
                        <td className="px-4 py-4 align-middle font-medium">{row.name}</td>
                        <td className="px-4 py-4 align-middle">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${coaAccountTypeBadge[row.type] || ""}`}>{tv(row.type)}</span>
                        </td>
                        <td className="px-4 py-4 align-middle text-xs text-slate-500 dark:text-white/60">{SUB_TYPE_LABELS[row.subType] ? t(SUB_TYPE_LABELS[row.subType], { defaultValue: tv(SUB_TYPE_LABELS[row.subType]) }) : row.subType || "—"}</td>
                        <td className="px-4 py-4 align-middle text-xs text-slate-500 dark:text-white/60">{parentAcc ? `${parentAcc.code} — ${parentAcc.name}` : "—"}</td>
                        <td className="px-4 py-4 align-middle">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${row.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{tv(row.status)}</span>
                        </td>
                        <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(row, "created") || ""}>
                          {labelOf(row, "created") || "—"}
                        </td>
                        <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(row, "updated") || ""}>
                          {labelOf(row, "updated") || "—"}
                        </td>
                        <td className="px-4 py-4 align-middle pr-6">
                          {checkRoleAuth(alqadar_role_ids.edit_finance_coa) && (
                            <Link to={`/finance/coa/edit/${row.id}`} className="text-slate-500 hover:text-teal-600" title={t("edit")}>
                              <AiOutlineEdit className="h-4 w-4" />
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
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
            </>
          )}
        </>
      )}
    </FinancePage>
  );
};

export default ChartOfAccounts;
