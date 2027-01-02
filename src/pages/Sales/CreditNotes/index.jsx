import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { FiPlus } from "react-icons/fi";
import Button from "components/Button";
import SelectDropdown from "components/SelectDropdown";
import SearchInput from "components/SearchInput";
import { tableRows, noteStatusBadge as STATUS_BADGE } from "global/constant";
import TableState from "components/TableState";
import Pagination from "components/Pagination";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { useListFilters } from "hooks/useListFilters";
import { fetchCreditNotes, showCreditNotes, showCreditNotesTotal, showCreditNotesLoading, clearCreditNotesList } from "store/slices/creditNoteSlice";
import { checkRoleAuth, formatDisplayDate } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { labelOf } from "components/AuditMeta";
import { tv } from "global/translateValue";

const { view_sales_credit_note, add_sales_credit_note } = alqadar_role_ids;

const fmt = (n) => (parseFloat(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const CN_STATUS = ["Draft", "Approved", "Applied", "Voided"];

const CreditNotes = () => {
  const { t }    = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  useEffect(() => {
    return () => {
      dispatch(clearCreditNotesList());
    };
  }, [dispatch]);

  const [filters, setFilters] = useListFilters("sales-credit-notes", { page: 1, search: "", limitId: tableRows[0].id });
  const { page, search } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];

  const rows = useSelector(showCreditNotes);
  const total = useSelector(showCreditNotesTotal);
  const loading = useSelector(showCreditNotesLoading);
  const totalPages = Math.ceil(total / selRows.id) || 1;

  useEffect(() => {
    dispatch(fetchCreditNotes({ page, limit: selRows.id, search: search || undefined }));
  }, [dispatch, page, selRows.id, search]);

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-6 flex flex-wrap items-center gap-4 dark:text-white">
          <div className="flex-1 min-w-[200px]">
            <h1 className="text-3xl font-bold">{t("sales:credit_notes")}</h1>
            <p className="text-mutedForeground text-sm mt-1">{t("sales:credit_notes_desc")}</p>
          </div>
          {checkRoleAuth(add_sales_credit_note) && (
            <Button title={t("sales:add_credit_note")} icon={FiPlus} btn="primary"
              onClick={() => navigate("/credit-notes/add")}
              className="!w-auto !rounded-md !h-11 !px-5 !border-0 !text-white !bg-teal-500" />
          )}
        </div>

        <div className="bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7">
          <div className="mb-6 max-w-sm">
            <SearchInput
              placeholder={t("sales:search_cn")}
              onSearch={(v) => setFilters({ search: v, page: 1 })}
              initialValue={search}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[var(--color-teal-500)]">
                  {[t("sales:cn_number"), t("sales:customer"), t("sales:original_invoice"), t("sales:reason"), t("sales:date"), t("sales:warehouse"), t("sales:total"), t("sales:status"), t("created_by"), t("updated_by"), ""].map((h) => (
                    <th key={h} className="px-4 py-4 text-start font-semibold text-white/90 text-xs">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <TableState loading={loading} data={rows} colSpan={11}>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 cursor-pointer transition-colors"
                    onClick={() => navigate(`/credit-notes/detail/${r.id}`)}>
                    <td className="px-4 py-3 font-mono text-teal-600">{r.cnNumber}</td>
                    <td className="px-4 py-3">{r.customerName}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{r.originalInvoiceNumber || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{tv(r.reason)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDisplayDate(r.date, "—")}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{r.warehouseName || "—"}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{r.currency} {fmt(r.total)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_BADGE[r.status] || ""}`}>{tv(r.status)}</span>
                    </td>
                    <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(r, "created") || ""}>
                      {labelOf(r, "created") || "—"}
                    </td>
                    <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(r, "updated") || ""}>
                      {labelOf(r, "updated") || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={(e) => { e.stopPropagation(); navigate(`/credit-notes/detail/${r.id}`); }}
                        className="text-xs text-teal-600 hover:underline">{t("view")}</button>
                    </td>
                  </tr>
                ))}
                </TableState>
              </tbody>
            </table>
          </div>
          {rows.length > 0 && (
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
                  forcePage={page - 1}
                  renderOnZeroPageCount={null}
                  containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CreditNotes;
