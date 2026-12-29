import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import { FiArrowLeft, FiArrowRight, FiUploadCloud } from "react-icons/fi";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import Button from "components/Button";
import Checkboxes from "components/Checkboxes";
import ExportButton from "components/ExportButton";
import Pagination from "components/Pagination";
import SelectDropdown from "components/SelectDropdown";
import { erpPost } from "api/erpClient";
import { erpUrls } from "global/config";
import { checkRoleAuth, formatDisplayDate, formatTime12 } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tv } from "global/translateValue";
import { parsePunches } from "./parseSheet";

const { add_attendance } = alqadar_role_ids;

const PAGE_SIZE = 20;
const MAX_PUNCHES = 10000;
const TEMPLATE_COLUMNS = [
  { label: "Machine ID", key: "code" },
  { label: "Date", key: "date" },
  { label: "Time", key: "time" },
];
const TEMPLATE_ROWS = [
  { code: "1", date: "2026-01-31", time: "09:00" },
  { code: "1", date: "2026-01-31", time: "17:00" },
];
const TONES = {
  new: "text-emerald-700 dark:text-emerald-400",
  update: "text-sky-700 dark:text-sky-400",
  unchanged: "text-slate-500 dark:text-white/50",
  skipped: "text-red-600 dark:text-red-400",
};
const panel = "bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-6";

const ImportAttendance = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isRTL = i18n.dir() === "rtl";
  const [sheet, setSheet] = useState(null);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState(null);
  const [preview, setPreview] = useState(null);
  const [replace, setReplace] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);

  if (!checkRoleAuth(add_attendance)) return null;

  const send = async (punches, asPreview, replacing) => {
    setBusy(true);
    const response = await erpPost(`${erpUrls.attendance}/import`, { rows: punches, preview: asPreview, replace: replacing });
    setBusy(false);
    if (!response?.success) {
      toast.error(response?.message || t("something_went_wrong"));
      return;
    }
    setPreview(response.result);
    setDone(!asPreview);
    setPage(1);
    if (!asPreview) toast.success(t("attendance:import_done"));
  };

  const read = (rows, order) => {
    const result = parsePunches(rows, order);
    setParsed(result);
    setPreview(null);
    setDone(false);
    if (result.punches.length > MAX_PUNCHES) return toast.error(t("attendance:import_too_many"));
    if (result.punches.length) return send(result.punches, true, replace);
    return undefined;
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      // raw: keep CSV text as written, so dates are not reinterpreted.
      const book = XLSX.read(await file.arrayBuffer(), { type: "array", raw: true });
      const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, defval: "" });
      setFileName(file.name);
      setSheet(rows);
      read(rows, "");
    } catch {
      toast.error(t("attendance:import_unreadable"));
    }
  };

  const orders = [
    { id: "dmy", title: "attendance:import_dmy" },
    { id: "mdy", title: "attendance:import_mdy" },
  ];
  const totals = preview?.totals;
  // Rows left out here, plus rows the server refused (a date like 31/02).
  const unreadRows = (parsed?.skipped || 0) + (totals?.badRows || 0);
  const days = preview?.days || [];
  const toWrite = totals ? totals.new + totals.update : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 dark:text-white">
        <Button
          type="button"
          onClick={() => navigate("/attendance")}
          icon={isRTL ? FiArrowRight : FiArrowLeft}
          className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md bg-white border border-slate-200 dark:bg-white/10 dark:border-white/20"
          iconClass="!text-lg"
        />
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-3xl font-bold tracking-tight">{t("attendance:import_title")}</h1>
          <p className="text-mutedForeground">{t("attendance:import_desc")}</p>
        </div>
        <ExportButton data={TEMPLATE_ROWS} columns={TEMPLATE_COLUMNS} filename="attendance_template.xlsx" title={t("attendance:import_sample")} />
      </div>

      <div className={`${panel} space-y-3`}>
        <label className="flex flex-col items-center gap-2 cursor-pointer border-2 border-dashed border-slate-300 dark:border-white/20 rounded-2xl p-8 text-center">
          <FiUploadCloud className="text-3xl text-teal-600" />
          <span className="font-medium text-slate-800 dark:text-white">{fileName || t("attendance:import_choose")}</span>
          <span className="text-xs text-slate-500 dark:text-white/60">{t("attendance:import_columns")}</span>
          <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFile} />
        </label>

        {parsed?.error === "columns" && <p className="text-sm text-red-600">{t("attendance:import_no_columns")}</p>}
        {parsed?.needsOrder && (
          <div className="max-w-sm">
            <SelectDropdown
              label={t("attendance:import_date_order")}
              data={orders}
              selected={{}}
              setSelected={(option) => option?.id && read(sheet, option.id)}
            />
          </div>
        )}
        {unreadRows > 0 && <p className="text-sm text-amber-700 dark:text-amber-300">{t("attendance:import_unread_rows", { count: unreadRows })}</p>}
      </div>

      {totals && (
        <div className={`${panel} space-y-4`}>
          <p className="font-semibold text-slate-900 dark:text-white">{t(done ? "attendance:import_result" : "attendance:import_preview")}</p>
          <p className="text-sm text-slate-600 dark:text-white/70">
            {t("attendance:import_summary", { added: totals.new, updated: totals.update, unchanged: totals.unchanged, skipped: totals.skipped, incomplete: totals.incomplete })}
          </p>
          {preview.unknown.length > 0 && (
            <p className="text-sm text-amber-700 dark:text-amber-300">
              {t("attendance:import_unknown", { codes: preview.unknown.map((u) => u.code).join(", ") })}
            </p>
          )}

          {days.length > 0 && (
            <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-white/20">
              <table className="w-full text-sm text-slate-700 dark:text-white/80">
                <thead className="bg-slate-50 dark:bg-white/5">
                  <tr>
                    {["employee", "date", "check_in", "check_out", "import_outcome"].map((key) => (
                      <th key={key} className="p-3 text-start font-semibold">{t(`attendance:${key}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {days.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((day) => (
                    <tr key={`${day.code}-${day.date}`} className="border-t border-slate-100 dark:border-white/10">
                      <td className="p-3">{day.employeeName} <span className="text-xs text-slate-400">{day.code}</span></td>
                      <td className="p-3 whitespace-nowrap">{formatDisplayDate(day.date)}</td>
                      <td className="p-3 whitespace-nowrap"><span dir="ltr">{formatTime12(day.checkIn)}</span></td>
                      <td className="p-3 whitespace-nowrap">{day.checkOut ? <span dir="ltr">{formatTime12(day.checkOut)}</span> : tv("Incomplete")}</td>
                      <td className={`p-3 ${TONES[day.result]}`}>
                        {t(`attendance:import_${day.result}`)}
                        {day.reason ? `: ${t(`attendance:import_reason_${day.reason}`, { defaultValue: day.reason })}` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {days.length > PAGE_SIZE && (
            <div className="flex justify-end">
              <Pagination
                breakLabel="..."
                nextLabel={<FaAngleRight />}
                previousLabel={<FaAngleLeft />}
                onPageChange={(e) => setPage(e.selected + 1)}
                pageCount={Math.ceil(days.length / PAGE_SIZE)}
                forcePage={page - 1}
              />
            </div>
          )}

          {!done && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Checkboxes
                enabled={replace}
                onChange={(value) => {
                  setReplace(value);
                  send(parsed.punches, true, value);
                }}
                label={t("attendance:import_replace")}
                labelClass="text-sm text-slate-700 dark:text-white"
              />
              <Button
                type="button"
                title={t("attendance:import_confirm", { count: toWrite })}
                btn="primary"
                disabled={busy || !toWrite}
                loading={busy}
                onClick={() => send(parsed.punches, false, replace)}
                className="!w-auto !text-white"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ImportAttendance;
