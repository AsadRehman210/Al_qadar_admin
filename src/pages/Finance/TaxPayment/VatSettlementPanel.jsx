import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { erpGet, erpPost, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { checkRoleAuth, formatAmount, formatDisplayDate } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { localTodayIso } from "global/today";
import { askConfirm, askReason } from "global/askReason";
import FormInput from "components/FormInput";
import BankAccountSelect from "components/BankAccountSelect";

const { view_finance_vat_settlement, add_finance_vat_settlement, delete_finance_vat_settlement } = alqadar_role_ids;

// Last day of the previous month — the usual end of a VAT period.
const lastMonthEnd = () => {
  const [y, m] = localTodayIso().split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 0));
  return d.toISOString().slice(0, 10);
};

/**
 * Settling a VAT return with the tax authority: output VAT is offset against
 * input VAT up to the period end and the difference is paid from a bank or
 * cash account (Dr VAT Payable / Cr VAT Receivable / Cr Bank). Extra input
 * VAT stays as a credit for the next return. Reversal needs a reason.
 */
const VatSettlementPanel = ({ onChanged }) => {
  const { t } = useTranslation();
  const [periodTo, setPeriodTo] = useState(lastMonthEnd());
  const [date, setDate] = useState(localTodayIso());
  const [bank, setBank] = useState(null);
  const [reference, setReference] = useState("");
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState("");
  const [saving, setSaving] = useState(false);
  const [list, setList] = useState([]);

  const loadList = useCallback(() => {
    erpGet(`${erpUrls.vatSettlements}?${buildQuery({ page: 1, limit: 12 })}`).then((res) => {
      setList(res?.success ? res.result?.result || res.result || [] : []);
    });
  }, []);

  const loadPreview = useCallback(() => {
    if (!periodTo) return;
    erpGet(`${erpUrls.vatSettlements}/preview?${buildQuery({ periodTo })}`).then((res) => {
      if (res?.success) {
        setPreview(res.result);
        setPreviewError("");
      } else {
        setPreview(null);
        setPreviewError(res?.message || "");
      }
    });
  }, [periodTo]);

  useEffect(() => {
    if (checkRoleAuth(view_finance_vat_settlement)) loadList();
  }, [loadList]);

  useEffect(() => {
    if (checkRoleAuth(add_finance_vat_settlement)) loadPreview();
  }, [loadPreview]);

  if (!checkRoleAuth(view_finance_vat_settlement)) return null;

  const refresh = () => {
    loadList();
    loadPreview();
    onChanged?.();
  };

  const submit = async () => {
    if (!preview) return;
    if (preview.amountPayable > 0 && !bank?.id) {
      toast.error(t("finance:vat_settle_bank_required"));
      return;
    }
    if (!(await askConfirm(t("finance:vat_settle_confirm", { amount: formatAmount(preview.amountPayable) })))) return;
    setSaving(true);
    const res = await erpPost(erpUrls.vatSettlements, {
      periodTo,
      date,
      bankAccountId: preview.amountPayable > 0 ? bank?.id : undefined,
      reference: reference || undefined,
    });
    setSaving(false);
    if (res?.success) {
      toast.success(t("finance:vat_settled_ok"));
      setReference("");
      refresh();
    } else {
      toast.error(res?.message || t("finance:action_failed"));
    }
  };

  const reverse = async (row) => {
    const reason = await askReason(t, t("finance:vat_settle_reverse_prompt"));
    if (!reason) return;
    const res = await erpPost(`${erpUrls.vatSettlements}/${row._id}/reverse`, { reason });
    if (res?.success) {
      toast.success(t("finance:vat_settle_reversed_ok"));
      refresh();
    } else {
      toast.error(res?.message || t("finance:action_failed"));
    }
  };

  return (
    <div className="mt-8 space-y-6">
      <h3 className="font-semibold text-slate-900 dark:text-white">{t("finance:vat_settlement_title")}</h3>
      <p className="text-sm text-slate-500 -mt-4">{t("finance:vat_settlement_desc")}</p>

      {checkRoleAuth(add_finance_vat_settlement) && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap gap-4 items-end">
            <FormInput
              label={t("finance:vat_period_end")}
              labelClass="!text-xs font-medium text-slate-500"
              name="vatPeriodTo"
              type="date"
              value={periodTo}
              max={localTodayIso()}
              onValueChange={setPeriodTo}
              wrapperClass="min-w-[160px]"
              inputClass="!h-10 !rounded-lg"
            />
            <FormInput
              label={t("finance:vat_payment_date")}
              labelClass="!text-xs font-medium text-slate-500"
              name="vatPaymentDate"
              type="date"
              value={date}
              max={localTodayIso()}
              onValueChange={setDate}
              wrapperClass="min-w-[160px]"
              inputClass="!h-10 !rounded-lg"
            />
            <div className="min-w-[220px]">
              <BankAccountSelect placeholder={t("finance:vat_settle_bank_required")} value={bank} onChange={setBank} classes="!h-10 !rounded-lg" />
            </div>
            <FormInput
              label={t("finance:vat_reference")}
              labelClass="!text-xs font-medium text-slate-500"
              name="vatReference"
              value={reference}
              onValueChange={setReference}
              maxLength={60}
              wrapperClass="min-w-[160px]"
              inputClass="!h-10 !rounded-lg"
            />
          </div>

          {previewError ? (
            <p className="text-sm text-amber-700 dark:text-amber-300">{previewError}</p>
          ) : preview ? (
            <dl className="grid sm:grid-cols-4 gap-3 text-sm">
              <div><dt className="text-slate-500">{t("finance:vat_output")}</dt><dd className="font-semibold tabular-nums">{formatAmount(preview.outputVat)}</dd></div>
              <div><dt className="text-slate-500">{t("finance:vat_input_offset")}</dt><dd className="font-semibold tabular-nums">{formatAmount(preview.inputOffset)}</dd></div>
              <div><dt className="text-slate-500">{t("finance:vat_amount_payable")}</dt><dd className="font-bold tabular-nums text-red-600">{formatAmount(preview.amountPayable)}</dd></div>
              <div><dt className="text-slate-500">{t("finance:vat_carried_forward")}</dt><dd className="font-semibold tabular-nums text-emerald-600">{formatAmount(preview.carriedForward)}</dd></div>
            </dl>
          ) : null}

          <button
            type="button"
            disabled={saving || !preview || preview.outputVat <= 0}
            onClick={submit}
            className="h-10 px-5 rounded-lg bg-[var(--color-teal-500)] text-white text-sm font-medium disabled:opacity-50"
          >
            {t("finance:vat_settle_button")}
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-white/10">
        <table className="w-full text-sm min-w-[800px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-white/5 text-xs text-slate-500">
              <th className="px-4 py-3 text-start">{t("finance:vat_period")}</th>
              <th className="px-4 py-3 text-start">{t("finance:vat_payment_date")}</th>
              <th className="px-4 py-3 text-end">{t("finance:vat_output")}</th>
              <th className="px-4 py-3 text-end">{t("finance:vat_input_offset")}</th>
              <th className="px-4 py-3 text-end">{t("finance:vat_amount_paid")}</th>
              <th className="px-4 py-3 text-start">{t("finance:status")}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {!list.length ? (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-400">{t("finance:vat_no_settlements")}</td></tr>
            ) : (
              list.map((row, i) => (
                <tr key={row._id} className="border-t border-slate-100 dark:border-white/5">
                  <td className="px-4 py-3">
                    {row.periodFrom ? `${formatDisplayDate(row.periodFrom)} – ` : `${t("finance:vat_up_to")} `}
                    {formatDisplayDate(row.periodTo)}
                    {row.reference && <span className="block text-xs text-slate-400">{row.reference}</span>}
                  </td>
                  <td className="px-4 py-3">{formatDisplayDate(row.date)}{row.bankAccount?.name && <span className="block text-xs text-slate-400">{row.bankAccount.name}</span>}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatAmount(row.outputVat)}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatAmount(row.inputOffset)}</td>
                  <td className="px-4 py-3 text-end tabular-nums font-semibold">{formatAmount(row.amountPaid)} {row.currency}</td>
                  <td className="px-4 py-3">
                    {row.status === "Reversed" ? (
                      <span className="text-xs text-red-600" title={row.reverseReason || ""}>{t("finance:reversed")}</span>
                    ) : (
                      <span className="text-xs text-emerald-600">{t("finance:posted")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-end">
                    {row.status === "Posted" && checkRoleAuth(delete_finance_vat_settlement) && list.findIndex((r) => r.status === "Posted") === i && (
                      <button type="button" onClick={() => reverse(row)} className="text-xs text-red-600 hover:underline">{t("finance:reverse")}</button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default VatSettlementPanel;
