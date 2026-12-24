import { useState } from "react";
import { useTranslation } from "react-i18next";
import { HiOutlineDocumentText } from "react-icons/hi2";
import Pagination from "components/Pagination";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import dayjs from "dayjs";
import SelectDropdown from "components/SelectDropdown";
import { tableRows } from "global/constant";
import { formatAmount } from "global/helper";
import { tenantCurrency } from "global/currency";
import SalarySlipPopup from "./SalarySlipPopup";

const fmtMonth = (m) => (m ? dayjs(`${m}-01`).format("MMMM YYYY") : "-");

const PAYMENT_BADGE = {
  Paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  Pending: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  Reversed: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

// `data` = one server-paginated page of real payroll lines (see
// payroll-run-service.getAllEmployeesHistory), each with its run, month,
// employee name/code and department.
const SalaryTable = ({ data, page = 1, setPage, selRows: selRowsProp, setSelRows, totalPages = 1 }) => {
  const { t } = useTranslation();
  const [slipRow, setSlipRow] = useState(null);
  const selRows = selRowsProp || tableRows[0];
  const currency = tenantCurrency();
  const list = data || [];

  const handlePageClick = (event) => setPage?.(event.selected + 1);

  const openSlip = (record) =>
    setSlipRow({
      line: record.line || {},
      month: record.month,
      runNumber: record.runNumber,
      runStatus: record.runStatus,
      employee: {
        name: record.employeeName,
        code: record.employeeCode,
        department: record.departmentName,
      },
    });

  const headers = [
    t("salary:employee"),
    t("salary:month"),
    t("payroll:department"),
    `${t("salary:gross_salary")} (${currency})`,
    t("salary:deductions"),
    t("salary:net_pay"),
    t("salary:status"),
    t("salary:actions"),
  ];

  return (
    <>
      <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
        <div className="min-w-[900px]">
          <table className="w-full border-collapse text-sm mb-0">
            <thead>
              <tr className="bg-[var(--color-teal-500)] border-none">
                {headers.map((h, i) => (
                  <th key={h} className={`px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap ${i === 0 ? "pl-6 rounded-tl-md" : ""} ${i === headers.length - 1 ? "pr-6 rounded-tr-md w-[80px]" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <td colSpan={headers.length} className="px-4 py-12 text-center text-slate-400">
                    {t("salary:no_salary_records")}
                  </td>
                </tr>
              ) : (
                list.map((record) => {
                  const line = record.line || {};
                  const status = line.paymentStatus || "Pending";
                  return (
                    <tr key={record.rowId || `${record.runId}-${record.employeeId}`}
                      className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0">
                      <td className="px-4 py-4 align-middle text-slate-700 dark:text-white/90 pl-6 font-medium whitespace-nowrap">
                        {record.employeeName || "-"}
                        {record.employeeCode && <span className="block text-xs text-slate-400">{record.employeeCode}</span>}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-700 dark:text-white/90 font-medium whitespace-nowrap">
                        {fmtMonth(record.month)}
                        {record.runNumber && <span className="block text-xs text-slate-400">{record.runNumber}</span>}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/80 whitespace-nowrap">{record.departmentName || "—"}</td>
                      <td className="px-4 py-4 align-middle text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{formatAmount(line.grossEarnings)}</td>
                      <td className="px-4 py-4 align-middle text-rose-600 dark:text-rose-400 whitespace-nowrap">{line.totalDeductions > 0 ? "-" : ""}{formatAmount(line.totalDeductions)}</td>
                      <td className="px-4 py-4 align-middle font-semibold text-teal-600 dark:text-teal-400 whitespace-nowrap">{formatAmount(line.netPay)}</td>
                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        <span className={`inline-flex whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${PAYMENT_BADGE[status] || PAYMENT_BADGE.Pending}`}>
                          {t(`payroll:pay_status_${status.toLowerCase()}`, { defaultValue: status })}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-middle pr-6 whitespace-nowrap">
                        <button type="button" onClick={() => openSlip(record)}
                          className="text-slate-500 dark:text-white/80 transition-all hover:text-teal-600 dark:hover:text-teal-300"
                          title={t("salary:view_salary_slip")}>
                          <HiOutlineDocumentText className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center flex-wrap gap-4 mt-6 pt-5 border-t border-slate-200 dark:border-white/20 [&_.pagination_li.selected_a]:!bg-gradient-to-br [&_.pagination_li.selected_a]:!from-teal-500 [&_.pagination_li.selected_a]:!to-teal-600 [&_.pagination_li.selected_a]:!border-transparent [&_.pagination_li.selected_a]:!text-white [&_.pagination_li_a:hover]:!text-teal-600 [&_.pagination_li_a:hover]:!bg-teal-50 dark:[&_.pagination_li_a:hover]:!border-teal-500 dark:[&_.pagination_li_a:hover]:!text-teal-300 dark:[&_.pagination_li_a:hover]:!bg-teal-500/20">
        <div className="flex items-center gap-4">
          <SelectDropdown
            data={tableRows}
            selected={selRows}
            setSelected={(newVal) => {
              setSelRows?.(newVal);
            }}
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

      <SalarySlipPopup isOpen={!!slipRow} onClose={() => setSlipRow(null)} row={slipRow} />
    </>
  );
};

export default SalaryTable;
