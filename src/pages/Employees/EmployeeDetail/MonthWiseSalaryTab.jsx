import { monthText } from "global/translateValue";
import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogPanel,
  Transition,
  TransitionChild,
} from "@headlessui/react";
import { HiOutlineArrowDownTray, HiOutlineCurrencyDollar } from "react-icons/hi2";
import { IoClose } from "react-icons/io5";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import { rows } from "global/constant";

import SalarySlipDocument from "components/SalarySlipDocument";
import { SkeletonTable } from "components/Skeleton";
import { formatAmount } from "global/helper";
import { Card, Stats, Table, Badge, EmptyState, TD, TR, LINK } from "./ui";

// `payrollHistory` is this employee's real line across every non-draft,
// non-cancelled Payroll Run (see payroll-run-service.getByEmployee) —
// [{ runId, runNumber, month, runStatus, line }], newest first. `employee`
// supplies the identity fields (name/department/designation) the slip
// header needs.
const MonthWiseSalaryTab = ({ employee, payrollHistory, payrollHistoryLoading }) => {
  const { t } = useTranslation();
  const [selectedSlip, setSelectedSlip] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [page, setPage] = useState(1);
  const [selRows, setSelRows] = useState(rows[0]);
  const slipRef = useRef(null);

  const fullList = payrollHistory || [];
  const totalPages = Math.ceil(fullList.length / selRows?.id) || 1;
  const startIndex = (page - 1) * selRows?.id;
  const pageRecords = fullList.slice(startIndex, startIndex + selRows?.id);

  const handlePageClick = (event) => {
    setPage(event.selected + 1);
  };
  const fmtMonth = (m) => (m ? monthText(`${m}-01`) : "-");

  const openSlip = (record) => {
    setSelectedSlip(record);
  };

  const closeSlip = () => setSelectedSlip(null);

  const handleDownload = async () => {
    if (!slipRef.current || !selectedSlip) return;
    setIsDownloading(true);
    try {
      const { jsPDF } = await import("jspdf");
      const html2canvas = (await import("html2canvas-pro")).default;
      const canvas = await html2canvas(slipRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfW = 210;
      const pdfH = 297;
      const imgW = canvas.width;
      const imgH = canvas.height;
      const ratio = Math.min((pdfW - 20) / imgW, (pdfH - 30) / imgH);
      const w = imgW * ratio;
      const h = imgH * ratio;
      pdf.addImage(imgData, "PNG", 10, 10, w, h, undefined, "FAST");
      pdf.save(`Salary_Slip_${(selectedSlip.month || "").replace("-", "_")}.pdf`);
    } catch (err) {
      console.error("Download error:", err);
    } finally {
      setIsDownloading(false);
    }
  };

  const fullName = [employee?.first_name, employee?.last_name].filter(Boolean).join(" ") || "-";

  if (payrollHistoryLoading) {
    return <SkeletonTable rows={5} columns={7} />;
  }

  if (!fullList.length) {
    return (
      <EmptyState
        icon={HiOutlineCurrencyDollar}
        title={t("employees:no_payroll_history")}
        hint={t("employees:no_payroll_history_hint")}
      />
    );
  }

  // Newest first, so the first paid line is the latest payment.
  const paid = fullList.filter((r) => r.line?.paymentStatus === "Paid");
  const totalPaid = paid.reduce((sum, r) => sum + (r.line?.netPay || 0), 0);
  const statusTone = (status) => (status === "Paid" ? "green" : status === "Reversed" ? "red" : "amber");

  return (
    <div className="space-y-4">
      <Stats
        items={[
          {
            label: t("employees:last_net_pay"),
            value: paid.length ? formatAmount(paid[0].line.netPay) : "-",
            hint: paid.length ? fmtMonth(paid[0].month) : "",
          },
          { label: t("employees:months_paid"), value: new Set(paid.map((r) => r.month)).size },
          { label: t("employees:total_paid"), value: formatAmount(totalPaid) },
        ]}
      />

      <Card title={t("employees:month_wise_salary")}>
        <Table
          columns={[
            t("employees:date"),
            { label: t("employees:basic_salary"), end: true },
            { label: t("employees:gross_earnings"), end: true },
            { label: t("employees:total_deductions"), end: true },
            { label: t("employees:net_pay"), end: true },
            t("employees:payment_status"),
            t("employees:salary_slip"),
          ]}
        >
          {pageRecords.map((record) => {
            const line = record.line || {};
            return (
              <tr key={record.runId} className={TR}>
                <td className={`${TD} font-semibold whitespace-nowrap`}>
                  {fmtMonth(record.month)}
                  {line.advanceGiven > 0 && <span className="block text-xs font-medium text-sky-600">{t("payroll:half_line")}</span>}
                </td>
                <td className={`${TD} text-end`}>{formatAmount(line.basic)}</td>
                <td className={`${TD} text-end`}>{formatAmount(line.grossEarnings)}</td>
                <td className={`${TD} text-end`} dir="ltr">
                  {line.totalDeductions > 0 ? "-" : ""}
                  {formatAmount(line.totalDeductions)}
                </td>
                <td className={`${TD} text-end font-bold`}>{formatAmount(line.netPay)}</td>
                <td className={TD}>
                  <Badge tone={statusTone(line.paymentStatus)}>
                    {t(`payroll:pay_status_${String(line.paymentStatus || "Pending").toLowerCase()}`, {
                      defaultValue: line.paymentStatus || "Pending",
                    })}
                  </Badge>
                </td>
                <td className={TD}>
                  <button type="button" onClick={() => openSlip(record)} className={LINK}>
                    {t("employees:view_salary_slip")}
                  </button>
                </td>
              </tr>
            );
          })}
        </Table>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-white/10">
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-white/70">
            <SelectDropdown
              data={rows}
              selected={selRows}
              setSelected={(newVal) => {
                setSelRows(newVal);
                setPage(1);
              }}
              hideClear
              classes="!h-10 !rounded-lg"
            />
            <span className="whitespace-nowrap">{t("per_page")}</span>
          </div>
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
      </Card>

      {/* Salary Slip Popup */}
      <Transition show={!!selectedSlip}>
        <Dialog
          as="div"
          className="relative z-[9999]"
          onClose={closeSlip}
        >
          <div className="fixed inset-0 bg-black/40" />
          <div className="fixed inset-0 flex items-center justify-center p-4 overflow-y-auto">
            <TransitionChild
              enter="ease-out duration-200"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <DialogPanel className="relative w-full rounded-2xl bg-white shadow-xl overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
                  <h3 className="text-lg font-semibold text-slate-900">
                    {t("employees:salary_slip")} - {fmtMonth(selectedSlip?.month)}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownload}
                      disabled={isDownloading}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-500 text-white font-medium hover:bg-teal-600 disabled:opacity-60 transition-colors"
                    >
                      <HiOutlineArrowDownTray className="h-5 w-5" />
                      {isDownloading ? t("employees:downloading") : t("employees:download")}
                    </button>
                    <button
                      type="button"
                      onClick={closeSlip}
                      className="p-2 rounded-lg hover:bg-slate-200 text-slate-600 transition-colors"
                    >
                      <IoClose className="h-6 w-6" />
                    </button>
                  </div>
                </div>
                <div className="p-6 overflow-x-auto">
                  <SalarySlipDocument
                    ref={slipRef}
                    line={selectedSlip?.line}
                    month={selectedSlip?.month}
                    runNumber={selectedSlip?.runNumber}
                    runStatus={selectedSlip?.runStatus}
                    employee={{
                      name: fullName,
                      code: employee?.employeeCode,
                      designation: employee?.role,
                      department: employee?.department,
                      joiningDate: employee?.joining_date_raw,
                    }}
                  />
                </div>
              </DialogPanel>
            </TransitionChild>
          </div>
        </Dialog>
      </Transition>
    </div>
  );
};

export default MonthWiseSalaryTab;
