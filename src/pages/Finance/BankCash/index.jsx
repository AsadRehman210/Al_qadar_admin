import { useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import Pagination from "components/Pagination";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import Button from "components/Button";
import { IoAdd } from "react-icons/io5";
import SearchInput from "components/SearchInput";
import SelectDropdown from "components/SelectDropdown";
import { checkRoleAuth, formatAmount } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tableRows } from "global/constant";
import { fetchBankAccounts, showBankAccounts, showBankAccountsTotal, showBankAccountsLoading } from "store/slices/financeSlice";
import FinancePage from "../FinancePage";
import { AiOutlineEdit } from "react-icons/ai";
import { IoEyeOutline } from "react-icons/io5";
import { SkeletonTable } from "components/Skeleton";
import EmptyState from "components/EmptyState";
import { useListFilters } from "hooks/useListFilters";
import { labelOf } from "components/AuditMeta";
import { tv } from "global/translateValue";

const { view_finance_bank, add_finance_bank, edit_finance_bank } = alqadar_role_ids;


const BankCash = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const accounts = useSelector(showBankAccounts);
  const total = useSelector(showBankAccountsTotal);
  const loading = useSelector(showBankAccountsLoading);
  const [filters, setFilters] = useListFilters("finance-bank-cash", { search: "", page: 1, limitId: tableRows[0].id });
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];

  useEffect(() => {
    dispatch(fetchBankAccounts({ page: filters.page, limit: selRows.id, search: filters.search || undefined }));
  }, [dispatch, filters.page, selRows.id, filters.search]);

  const filtered = useMemo(() => accounts, [accounts]);
  // Default Cash on Hand / Bank - Main without an opening balance yet: every
  // payroll / supplier / loan payment from them is refused until it's set.
  const unsetDefaults = useMemo(
    () => (accounts || []).filter((a) => a.isSystem && !a.openingBalanceDate),
    [accounts],
  );
  const totalPages = Math.max(1, Math.ceil((total || 0) / selRows.id));

  return (
    <FinancePage
      title={t("finance:bank_title")}
      description={t("finance:bank_desc")}
      action={
        checkRoleAuth(add_finance_bank) ? (
          <Button
            className="!w-auto !rounded-lg !h-11 !px-5 !border-0 !text-white !bg-gradient-to-br !from-teal-500 !to-teal-600"
            onClick={() => navigate("/finance/bank-cash/add")}
            title={t("finance:add_bank")}
            icon={IoAdd}
            btn="primary"
            iconClass="h-4 w-4 text-white"
          />
        ) : null
      }
    >
      {checkRoleAuth(view_finance_bank) && (
        <>
          {!loading && unsetDefaults.length > 0 && (
            <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-100">
              <p className="font-semibold">{t("finance:opening_balance_banner_title")}</p>
              <p className="mt-1">{t("finance:opening_balance_banner_desc")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {unsetDefaults.map((a) => (
                  <Link
                    key={a.id}
                    to={`/finance/bank-cash/account/${a.id}?openingBalance=1`}
                    className="inline-flex items-center rounded-lg bg-white px-3 py-1.5 font-medium text-teal-700 border border-amber-300 hover:bg-teal-50 dark:bg-white/10 dark:text-teal-300 dark:border-white/20"
                  >
                    {t("finance:set_opening_balance")} — {a.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
          <div className="mb-6 max-w-md">
            <SearchInput
              placeholder={t("finance:search_placeholder")}
              onSearch={(v) => setFilters({ search: v, page: 1 })}
              initialValue={filters.search}
            />
          </div>
          {loading ? (
            <SkeletonTable rows={6} columns={5} />
          ) : filtered.length === 0 ? (
            <EmptyState />
          ) : (
            <>
            <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
              <table className="w-full border-collapse text-sm mb-0 min-w-[900px]">
                <thead>
                  <tr className="bg-[var(--color-teal-500)] border-none">
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pl-6 rounded-tl-md">
                      {t("finance:account_name")}
                    </th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:bank_name")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:iban")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:acct_type")}</th>
                    <th className="px-4 py-4 text-end font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:balance")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">
                      {t("created_by")}
                    </th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">
                      {t("updated_by")}
                    </th>
                    <th className="w-24 px-4 py-4 text-end font-semibold text-white/95 border-none whitespace-nowrap pr-6 rounded-tr-md">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0"
                    >
                      <td className="px-4 py-4 align-middle pl-6 font-medium">
                        <Link
                          to={`/finance/bank-cash/account/${row.id}`}
                          className="text-teal-700 hover:underline dark:text-teal-400"
                        >
                          {row.name}
                        </Link>
                        {row.isSystem && (
                          <span
                            className="ms-2 inline-flex items-center rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"
                            title={t("finance:default_account_hint")}
                          >
                            {t("finance:default_account")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 align-middle">{row.bankName || "—"}</td>
                      <td className="px-4 py-4 align-middle font-mono text-xs">
                        {row.accountNumber || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle">{tv(row.type)}</td>
                      <td
                        className={`px-4 py-4 align-middle text-end tabular-nums font-semibold ${Number(row.currentBalance) < 0 ? "text-red-600 dark:text-red-400" : ""}`}
                        title={Number(row.currentBalance) < 0 ? t("finance:negative_balance_hint") : undefined}
                      >
                        {formatAmount(row.currentBalance)} {row.currency}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(row, "created") || ""}>
                        {labelOf(row, "created") || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(row, "updated") || ""}>
                        {labelOf(row, "updated") || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle pr-6">
                        <div className="flex items-center justify-end gap-3">
                          {checkRoleAuth(view_finance_bank) && (
                            <Link
                              to={`/finance/bank-cash/account/${row.id}`}
                              className="text-slate-500 hover:text-teal-600 inline-flex"
                              title={t("finance:ledger_title")}
                            >
                              <IoEyeOutline className="h-4 w-4" />
                            </Link>
                          )}
                          {checkRoleAuth(edit_finance_bank) && (
                            <Link
                              to={`/finance/bank-cash/edit/${row.id}`}
                              className="text-slate-500 hover:text-teal-600 inline-flex"
                              title={t("edit")}
                            >
                              <AiOutlineEdit className="h-4 w-4" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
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
                  forcePage={filters.page - 1}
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

export default BankCash;
