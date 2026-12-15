import { formatDisplayDate } from "global/helper";
import { useEffect } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import Pagination from "components/Pagination";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import SearchInput from "components/SearchInput";
import SelectDropdown from "components/SelectDropdown";
import TableState from "components/TableState";
import { SkeletonCards } from "components/Skeleton";
import { checkRoleAuth, formatAmount } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tableRows } from "global/constant";
import { useListFilters } from "hooks/useListFilters";
import {
  fetchRecoverableTaxReport,
  showRecoverableTax,
  showRecoverableTaxTotal,
  showRecoverableTaxTotalAmount,
  showRecoverableTaxLoading,
} from "store/slices/purchaseInvoiceSlice";
import FinancePage from "../FinancePage";
import FormInput from "components/FormInput";
import { localTodayIso } from "global/today";

const { view_finance_vat } = alqadar_role_ids;


const RecoverableTax = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const rows = useSelector(showRecoverableTax);
  const total = useSelector(showRecoverableTaxTotal);
  const totalAmount = useSelector(showRecoverableTaxTotalAmount);
  const loading = useSelector(showRecoverableTaxLoading);
  const [filters, setFilters] = useListFilters("finance-recoverable-tax", {
    search: "",
    page: 1,
    limitId: tableRows[0].id,
    // Defaults to the current month — the period a VAT return covers.
    fromDate: localTodayIso().slice(0, 7) + "-01",
    toDate: localTodayIso(),
  });
  const { search, page, fromDate, toDate } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];

  useEffect(() => {
    dispatch(fetchRecoverableTaxReport({ page, limit: selRows.id, search: search || undefined, fromDate: fromDate || undefined, toDate: toDate || undefined }));
  }, [dispatch, page, selRows.id, search, fromDate, toDate]);

  const totalPages = Math.ceil((total || 0) / selRows.id) || 1;
  const handlePageClick = (event) => setFilters({ page: event.selected + 1 });

  return (
    <FinancePage title={t("finance:recoverable_tax_title")} description={t("finance:recoverable_tax_desc")}>
      {checkRoleAuth(view_finance_vat) && (
        <>
          <div className="mb-6 max-w-xs">
            {loading ? (
              <SkeletonCards count={1} columns="grid-cols-1" />
            ) : (
              <div className="p-4 rounded-2xl border border-teal-200 bg-teal-50 dark:bg-teal-500/10 dark:border-teal-500/20">
                <p className="text-xs text-slate-500">{t("finance:total_recoverable_tax")}</p>
                <p className="font-bold text-lg text-slate-900 dark:text-white mt-0.5">{formatAmount(totalAmount)}</p>
              </div>
            )}
          </div>

          <div className="mb-5 flex flex-wrap gap-4 items-end">
            <div className="max-w-md flex-1 min-w-[240px]">
              <SearchInput placeholder={t("finance:search_placeholder")} onSearch={(v) => setFilters({ search: v, page: 1 })} initialValue={search} />
            </div>
            <FormInput
              label={t("finance:from_date")}
              labelClass="!text-xs font-medium text-slate-500"
              name="fromDate"
              type="date"
              value={fromDate}
              onValueChange={(v) => setFilters({ fromDate: v, page: 1 })}
              wrapperClass="min-w-[160px]"
              inputClass="!h-10 !rounded-lg"
            />
            <FormInput
              label={t("finance:to_date")}
              labelClass="!text-xs font-medium text-slate-500"
              name="toDate"
              type="date"
              value={toDate}
              onValueChange={(v) => setFilters({ toDate: v, page: 1 })}
              wrapperClass="min-w-[160px]"
              inputClass="!h-10 !rounded-lg"
            />
          </div>

          <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
            <table className="w-full border-collapse text-sm mb-0 min-w-[900px]">
              <thead>
                <tr className="bg-[var(--color-teal-500)] border-none">
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pl-6 rounded-tl-md">{t("purchase:invoice_number")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("purchase:supplier")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("purchase:date")}</th>
                  <th className="px-4 py-4 text-end font-semibold text-white/95 border-none whitespace-nowrap">{t("purchase:subtotal")}</th>
                  <th className="px-4 py-4 text-end font-semibold text-white/95 border-none whitespace-nowrap pr-6 rounded-tr-md">{t("purchase:tax_amount")}</th>
                </tr>
              </thead>
              <tbody>
                <TableState loading={loading} data={rows} colSpan={5}>
                  {rows.map((row) => (
                    <tr key={row.id} className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0">
                      <td className="px-4 py-4 align-middle pl-6 font-mono text-xs">
                        {row.source && row.source !== "invoice" ? (
                          <span>
                            {row.invoiceNumber}{" "}
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-[10px] font-sans text-slate-500">
                              {row.source === "debit_note"
                                ? t("finance:debit_note_row")
                                : row.source === "asset_purchase"
                                  ? t("finance:asset_purchase_row")
                                  : t("finance:expense_row", "Expense")}
                            </span>
                            {row.originalInvoiceNumber && <span className="block text-[10px] font-sans text-slate-400 mt-0.5">{t("finance:against_invoice", { number: row.originalInvoiceNumber })}</span>}
                          </span>
                        ) : (
                          <Link to={`/purchases/detail/${row.id}`} className="text-teal-700 hover:underline dark:text-teal-400">{row.invoiceNumber}</Link>
                        )}
                      </td>
                      <td className="px-4 py-4 align-middle">{row.supplierName}</td>
                      <td className="px-4 py-4 align-middle">{formatDisplayDate(row.date, "—")}</td>
                      <td className="px-4 py-4 align-middle text-end tabular-nums">{formatAmount(row.subtotal)} {row.currency}</td>
                      <td className={`px-4 py-4 align-middle text-end tabular-nums font-semibold pr-6 ${row.taxAmount < 0 ? "text-amber-700 dark:text-amber-300" : ""}`}>{formatAmount(row.taxAmount)} {row.currency}</td>
                    </tr>
                  ))}
                </TableState>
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
        </>
      )}
    </FinancePage>
  );
};

export default RecoverableTax;
