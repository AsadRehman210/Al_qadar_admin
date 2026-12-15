import { formatDisplayDate } from "global/helper";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useNavigate } from "react-router";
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
import { financeJournalStatusBadge, tableRows } from "global/constant";
import { useListFilters } from "hooks/useListFilters";
import { SkeletonCards } from "components/Skeleton";
import EmptyState from "components/EmptyState";
import { fetchJournalEntries, reverseJournalEntry, showJournalEntries, showJournalEntriesTotal, showJournalEntriesLoading } from "store/slices/financeSlice";
import FinancePage from "../FinancePage";
import { AuditLine } from "components/AuditMeta";

const { view_finance_journal, add_finance_journal, delete_finance_journal } = alqadar_role_ids;

const JournalEntries = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const journals = useSelector(showJournalEntries);
  const total = useSelector(showJournalEntriesTotal);
  const loading = useSelector(showJournalEntriesLoading);
  const [filters, setFilters] = useListFilters("finance-journal-entries", { search: "", page: 1, limitId: tableRows[0].id });
  const { search, page } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];
  const [reloadKey, setReloadKey] = useState(0);
  const [reversingId, setReversingId] = useState(null);
  const canReverse = checkRoleAuth(delete_finance_journal);

  // Only manual entries can be reversed here; system entries are corrected
  // from the document that created them.
  const handleReverse = async (j) => {
    if (!window.confirm(t("finance:reverse_confirm"))) return;
    setReversingId(j.id);
    const res = await dispatch(reverseJournalEntry(j.id));
    setReversingId(null);
    if (res.meta.requestStatus === "fulfilled") {
      toast.success(t("finance:reversed_ok"));
      setReloadKey((k) => k + 1);
    } else {
      toast.error(res.payload || t("finance:action_failed"));
    }
  };

  useEffect(() => {
    dispatch(fetchJournalEntries({ page, limit: selRows.id, search: search || undefined }));
  }, [reloadKey, dispatch, page, selRows.id, search]);

  const totalPages = Math.ceil((total || 0) / selRows.id) || 1;
  const handlePageClick = (event) => setFilters({ page: event.selected + 1 });

  return (
    <FinancePage
      title={t("finance:journal_title")}
      description={t("finance:journal_desc")}
      action={
        checkRoleAuth(add_finance_journal) ? (
          <Button
            className="!w-auto !rounded-lg !h-11 !px-5 !border-0 !text-white !bg-gradient-to-br !from-teal-500 !to-teal-600"
            onClick={() => navigate("/finance/journal/add")}
            title={t("finance:add_journal")}
            icon={IoAdd}
            btn="primary"
            iconClass="h-4 w-4 text-white"
          />
        ) : null
      }
    >
      {checkRoleAuth(view_finance_journal) && (
        <>
          <div className="mb-6 max-w-md">
            <SearchInput
              placeholder={t("finance:search_placeholder")}
              onSearch={(v) => setFilters({ search: v, page: 1 })}
              initialValue={search}
            />
          </div>
          {loading ? (
            <SkeletonCards count={4} columns="grid-cols-1" />
          ) : journals.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-4">
              {journals.map((j) => (
                <div
                  key={j.id}
                  className="rounded-2xl border border-slate-200 dark:border-white/10 p-4"
                >
                  <div className="flex flex-wrap justify-between gap-2 mb-3">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-white">
                        {j.journalNo}
                      </span>
                      <span className="text-mutedForeground text-sm ms-3">
                        {j.date ? formatDisplayDate(j.date) : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${financeJournalStatusBadge[j.status] || ""}`}
                      >
                        {j.status === "Posted" ? t("finance:posted") : t("finance:draft")}
                      </span>
                      {j.reversedById && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                          {t("finance:reversed")}
                        </span>
                      )}
                      {j.reversalOfId && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                          {t("finance:reversal_entry")}
                        </span>
                      )}
                      {canReverse && j.isManual && !j.reversedById && !j.reversalOfId && (
                        <button
                          type="button"
                          disabled={reversingId === j.id}
                          onClick={() => handleReverse(j)}
                          className="px-3 py-1 rounded-md border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                        >
                          {t("finance:reverse")}
                        </button>
                      )}
                    </div>
                  </div>
                  <AuditLine record={j} className="mt-1" />
                  <p className="text-sm text-mutedForeground mb-3">{j.memo}</p>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-mutedForeground">
                        <th className="pb-1">{t("finance:account_name")}</th>
                        <th className="pb-1 text-end">{t("finance:debit")}</th>
                        <th className="pb-1 text-end">{t("finance:credit")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(j.lines || []).map((ln, idx) => (
                        <tr key={idx}>
                          <td className="py-1">{ln.accountCode ? `${ln.accountCode} — ${ln.accountName}` : "—"}</td>
                          <td className="py-1 text-end tabular-nums">
                            {ln.debit ? formatAmount(ln.debit) : "—"}
                          </td>
                          <td className="py-1 text-end tabular-nums">
                            {ln.credit ? formatAmount(ln.credit) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {journals.length > 0 && (
            <div className="flex items-center flex-wrap gap-4 mt-6 pt-5 border-t border-slate-200 dark:border-white/20 [&_.pagination_li.selected_a]:!bg-gradient-to-br [&_.pagination_li.selected_a]:!from-teal-500 [&_.pagination_li.selected_a]:!to-teal-600 [&_.pagination_li.selected_a]:!border-transparent [&_.pagination_li.selected_a]:!text-white [&_.pagination_li_a:hover]:!text-teal-600 [&_.pagination_li_a:hover]:!bg-teal-50 dark:[&_.pagination_li_a:hover]:!border-teal-500 dark:[&_.pagination_li_a:hover]:!text-teal-300 dark:[&_.pagination_li_a:hover]:!bg-teal-500/20">
              <div className="flex items-center gap-4">
                <SelectDropdown
                  data={tableRows}
                  selected={selRows}
                  setSelected={(v) => setFilters({ limitId: v.id, page: 1 })}
                  hideClear
                  classes="!h-10 !rounded-lg"
                />
                <span className="whitespace-nowrap text-sm text-slate-500 dark:text-white/50">{t("per_page")}</span>
              </div>
              <div className="pagination ltr:ml-auto rtl:mr-auto">
                <Pagination
                  breakLabel="..."
                  nextLabel={<FaAngleRight />}
                  previousLabel={<FaAngleLeft />}
                  onPageChange={handlePageClick}
                  pageRangeDisplayed={3}
                  marginPagesDisplayed={1}
                  pageCount={totalPages}
                  forcePage={page - 1}
                  renderOnZeroPageCount={null}
                  containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
                />
              </div>
            </div>
          )}
        </>
      )}
    </FinancePage>
  );
};

export default JournalEntries;
