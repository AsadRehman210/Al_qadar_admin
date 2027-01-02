import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { erpGet, erpPost, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { checkRoleAuth, formatAmount, formatDisplayDate } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { askConfirm, askReason } from "global/askReason";
import FormInput from "components/FormInput";

const { view_finance_year_end, add_finance_year_end, delete_finance_year_end } = alqadar_role_ids;

const shiftIso = (iso, years, days = 0) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y + years, m - 1, d + days)).toISOString().slice(0, 10);
};

/**
 * Year-end close: moves the year's revenue and expense into Retained
 * Earnings with one closing journal. Reports still show the year's real
 * activity (closing lines are left out of P&L); the Balance Sheet picks them
 * up. Reopening posts a reversal and needs a reason.
 */
const YearEndClosePanel = ({ firstOfYear, onChanged }) => {
  const { t } = useTranslation();
  const [fromDate, setFromDate] = useState(shiftIso(firstOfYear, -1));
  const [toDate, setToDate] = useState(shiftIso(firstOfYear, 0, -1));
  const [lockBooks, setLockBooks] = useState(true);
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState("");
  const [saving, setSaving] = useState(false);
  const [list, setList] = useState([]);

  const loadList = useCallback(() => {
    erpGet(`${erpUrls.yearEndClose}?${buildQuery({ page: 1, limit: 10 })}`).then((res) => {
      setList(res?.success ? res.result?.result || res.result || [] : []);
    });
  }, []);

  const loadPreview = useCallback(() => {
    if (!fromDate || !toDate) return;
    erpGet(`${erpUrls.yearEndClose}/preview?${buildQuery({ fromDate, toDate })}`).then((res) => {
      if (res?.success) {
        setPreview(res.result);
        setPreviewError("");
      } else {
        setPreview(null);
        setPreviewError(res?.message || "");
      }
    });
  }, [fromDate, toDate]);

  useEffect(() => {
    if (checkRoleAuth(view_finance_year_end)) loadList();
  }, [loadList]);
  useEffect(() => {
    if (checkRoleAuth(add_finance_year_end)) loadPreview();
  }, [loadPreview]);

  if (!checkRoleAuth(view_finance_year_end)) return null;

  const refresh = () => {
    loadList();
    loadPreview();
    onChanged?.();
  };

  const submit = async () => {
    if (!preview) return;
    if (!(await askConfirm(t("finance:ye_confirm", { from: fromDate, to: toDate, amount: formatAmount(preview.retainedChange ?? preview.netProfit) })))) return;
    setSaving(true);
    const res = await erpPost(erpUrls.yearEndClose, { fromDate, toDate, lockBooks });
    setSaving(false);
    if (res?.success) {
      toast.success(t("finance:ye_closed_ok"));
      refresh();
    } else {
      toast.error(res?.message || t("finance:action_failed"));
    }
  };

  const reopen = async (row) => {
    const reason = await askReason(t, t("finance:ye_reopen_prompt"));
    if (!reason) return;
    const res = await erpPost(`${erpUrls.yearEndClose}/${row.id}/reverse`, { reason });
    if (res?.success) {
      toast.success(t("finance:ye_reopened_ok"));
      refresh();
    } else {
      toast.error(res?.message || t("finance:action_failed"));
    }
  };

  return (
    <div className="mt-10 space-y-6 print:hidden">
      <h3 className="font-semibold text-slate-900 dark:text-white">{t("finance:ye_title")}</h3>
      <p className="text-sm text-slate-500 -mt-4">{t("finance:ye_desc")}</p>

      {checkRoleAuth(add_finance_year_end) && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap gap-4 items-end">
            <FormInput label={t("finance:ye_from")} labelClass="!text-xs font-medium text-slate-500" name="yeFrom" type="date"
              value={fromDate} onValueChange={setFromDate} wrapperClass="min-w-[160px]" inputClass="!h-10 !rounded-lg" />
            <FormInput label={t("finance:ye_to")} labelClass="!text-xs font-medium text-slate-500" name="yeTo" type="date"
              value={toDate} onValueChange={setToDate} wrapperClass="min-w-[160px]" inputClass="!h-10 !rounded-lg" />
            <label className="flex items-center gap-2 text-sm h-10">
              <input type="checkbox" checked={lockBooks} onChange={(e) => setLockBooks(e.target.checked)} />
              {t("finance:ye_lock_books")}
            </label>
          </div>

          {previewError ? (
            <p className="text-sm text-amber-700 dark:text-amber-300">{previewError}</p>
          ) : preview ? (
            <dl className={`grid gap-3 text-sm ${preview.drawings ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
              <div><dt className="text-slate-500">{t("finance:ye_revenue")}</dt><dd className="font-semibold tabular-nums">{formatAmount(preview.totalRevenue)}</dd></div>
              <div><dt className="text-slate-500">{t("finance:ye_expenses")}</dt><dd className="font-semibold tabular-nums">{formatAmount(preview.totalExpenses)}</dd></div>
              <div><dt className="text-slate-500">{t("finance:ye_net_profit")}</dt><dd className="font-bold tabular-nums text-emerald-600">{formatAmount(preview.netProfit)}</dd></div>
              {preview.drawings ? <div><dt className="text-slate-500">{t("finance:ye_drawings")}</dt><dd className="font-semibold tabular-nums">{formatAmount(preview.drawings)}</dd></div> : null}
            </dl>
          ) : null}

          <button type="button" disabled={saving || !preview || !preview.accounts} onClick={submit}
            className="h-10 px-5 rounded-lg bg-[var(--color-teal-500)] text-white text-sm font-medium disabled:opacity-50">
            {t("finance:ye_close_button")}
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-white/10">
        <table className="w-full text-sm min-w-[600px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-white/5 text-xs text-slate-500">
              <th className="px-4 py-3 text-start">{t("finance:ye_entry")}</th>
              <th className="px-4 py-3 text-start">{t("finance:posted_date")}</th>
              <th className="px-4 py-3 text-end">{t("finance:amount")}</th>
              <th className="px-4 py-3 text-start">{t("finance:status")}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {!list.length ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">{t("finance:ye_none")}</td></tr>
            ) : list.map((row) => (
              <tr key={row.id} className="border-t border-slate-100 dark:border-white/5">
                <td className="px-4 py-3">{row.journalNo}<span className="block text-xs text-slate-400">{row.memo}</span></td>
                <td className="px-4 py-3">{formatDisplayDate(row.date)}</td>
                <td className="px-4 py-3 text-end tabular-nums">{formatAmount(row.totalAmount)}</td>
                <td className="px-4 py-3">
                  {row.reversed
                    ? <span className="text-xs text-red-600" title={row.reversalReason || ""}>{t("finance:reversed")}</span>
                    : <span className="text-xs text-emerald-600">{t("finance:posted")}</span>}
                </td>
                <td className="px-4 py-3 text-end">
                  {!row.reversed && checkRoleAuth(delete_finance_year_end) && (
                    <button type="button" onClick={() => reopen(row)} className="text-xs text-red-600 hover:underline">{t("finance:ye_reopen")}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default YearEndClosePanel;
