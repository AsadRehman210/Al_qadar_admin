import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { FiX } from "react-icons/fi";
import { erpGet, buildQuery } from "api/erpClient";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import Table from "components/Table";
import TableState from "components/TableState";
import { DateRangePicker } from "components/DateRangePicker";
import { erpUrls } from "global/config";
import { tableRows } from "global/constant";
import { tenantCurrency } from "global/currency";
import { formatAmount, formatDisplayDate } from "global/helper";
import { toLocalIsoDate } from "global/today";

// One party's share of the Collected / Recoverable Tax report: what each
// document added to (or, for returns and cancellations, took off) the tax.
const KINDS = {
  customer: {
    url: `${erpUrls.saleInvoices}/collected-tax-report`,
    param: "customerId",
    detail: "/sales/detail/",
    total: "finance:total_collected_tax",
  },
  supplier: {
    url: `${erpUrls.purchaseInvoices}/recoverable-tax-report`,
    param: "supplierId",
    detail: "/purchases/detail/",
    total: "finance:total_recoverable_tax",
  },
};

const ROW_LABEL = {
  credit_note: "finance:credit_note_row",
  debit_note: "finance:debit_note_row",
  cancellation: "finance:cancellation_row",
  asset_purchase: "finance:asset_purchase_row",
};

const PartyTaxTab = ({ kind, party }) => {
  const { t } = useTranslation();
  const config = KINDS[kind];
  const [page, setPage] = useState(1);
  const [selRows, setSelRows] = useState(tableRows[0]);
  const [dateRange, setDateRange] = useState({ from: undefined, to: undefined });
  const [data, setData] = useState({ rows: [], count: 0, tax: 0 });
  const [loading, setLoading] = useState(true);
  const filtered = Boolean(dateRange.from || dateRange.to);

  useEffect(() => {
    if (!party?.id) return;
    let stale = false;
    setLoading(true);
    const query = buildQuery({
      page,
      limit: selRows.id,
      [config.param]: party.id,
      fromDate: toLocalIsoDate(dateRange.from),
      toDate: toLocalIsoDate(dateRange.to),
    });
    erpGet(`${config.url}?${query}`).then((response) => {
      if (stale) return;
      const result = response?.success ? response.result : null;
      setData({ rows: result?.result || [], count: result?.total_records || 0, tax: result?.totalTaxAmount || 0 });
      setLoading(false);
    });
    return () => {
      stale = true;
    };
  }, [config, party?.id, page, selRows, dateRange]);

  const clearFilters = () => {
    setDateRange({ from: undefined, to: undefined });
    setPage(1);
  };
  const currency = party?.currency || tenantCurrency();
  const head = "px-4 py-3 font-semibold text-slate-900 dark:text-white";
  const cell = "px-4 py-3 text-slate-600 dark:text-white/90";

  return (
    <div>
      <div className="mb-4 max-w-xs p-4 rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/20">
        <p className="text-xs text-slate-500 dark:text-white/60">{t(config.total)}</p>
        <p className="font-bold text-lg text-slate-900 dark:text-white mt-0.5">{formatAmount(data.tax)} {currency}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 p-3 mb-4 rounded-md border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/5">
        <div className="w-full sm:w-72">
          <DateRangePicker
            value={filtered ? dateRange : undefined}
            onChange={(range) => { setDateRange(range || { from: undefined, to: undefined }); setPage(1); }}
            numberOfMonths={1}
          />
        </div>
        {filtered && (
          <button type="button" onClick={clearFilters} className="flex items-center gap-1 h-10 px-3 rounded-md text-sm text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 ms-auto">
            <FiX className="h-3.5 w-3.5" /> {t("clear_filters")}
          </button>
        )}
      </div>

      <Table>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-100 dark:bg-white/10">
              <th className={`${head} text-start`}>{t("finance:tax_document")}</th>
              <th className={`${head} text-start`}>{t("sales:date")}</th>
              <th className={`${head} text-end`}>{t("sales:subtotal")}</th>
              <th className={`${head} text-end`}>{t("sales:tax_amount")}</th>
            </tr>
          </thead>
          <tbody>
            <TableState loading={loading} data={data.rows} colSpan={4} filtered={filtered} onClearFilters={clearFilters}>
              {data.rows.map((row) => (
                <tr key={row.id} className="border-t border-slate-100 dark:border-white/5">
                  <td className={cell}>
                    {ROW_LABEL[row.source] ? (
                      <>
                        {row.invoiceNumber}
                        <span className="ms-2 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-[10px] text-amber-700 dark:text-amber-300">{t(ROW_LABEL[row.source])}</span>
                        {row.originalInvoiceNumber && <span className="block text-[11px] text-slate-400 mt-0.5">{t("finance:against_invoice", { number: row.originalInvoiceNumber })}</span>}
                      </>
                    ) : (
                      <Link to={`${config.detail}${row.id}`} className="text-teal-700 hover:underline dark:text-teal-400">{row.invoiceNumber}</Link>
                    )}
                  </td>
                  <td className={cell}>{formatDisplayDate(row.date, "-")}</td>
                  <td className={`${cell} text-end tabular-nums`}>{formatAmount(row.subtotal)} {row.currency || currency}</td>
                  <td className={`px-4 py-3 text-end tabular-nums font-semibold ${row.taxAmount < 0 ? "text-amber-700 dark:text-amber-300" : "text-slate-900 dark:text-white"}`}>{formatAmount(row.taxAmount)} {row.currency || currency}</td>
                </tr>
              ))}
            </TableState>
          </tbody>
        </table>
      </Table>

      <div className="flex items-center flex-wrap gap-4 mt-5 pt-5 border-t border-slate-200 dark:border-white/20">
        <div className="flex items-center gap-4">
          <SelectDropdown data={tableRows} selected={selRows} setSelected={(v) => { setSelRows(v); setPage(1); }} hideClear classes="!h-10 !rounded-md" />
          <span className="whitespace-nowrap">{t("per_page")}</span>
        </div>
        <div className="pagination ltr:ml-auto rtl:mr-auto">
          <Pagination
            breakLabel="..."
            nextLabel={<FaAngleRight />}
            previousLabel={<FaAngleLeft />}
            onPageChange={(e) => setPage(e.selected + 1)}
            pageRangeDisplayed={3}
            marginPagesDisplayed={1}
            pageCount={Math.ceil(data.count / selRows.id) || 1}
            forcePage={page - 1}
            renderOnZeroPageCount={null}
            containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
          />
        </div>
      </div>
    </div>
  );
};

export default PartyTaxTab;
