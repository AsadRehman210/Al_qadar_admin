import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import { LuPercent } from "react-icons/lu";
import { erpGet, erpPatch } from "api/erpClient";
import { erpUrls } from "global/config";
import { showUserData } from "store/slices/uniqueSlice";

export const LOAN_INTEREST_METHODS = ["flat_total", "flat_annual", "reducing_balance"];

/**
 * Company loan policy: how a loan's Interest % becomes interest.
 * Applies to loans applied for after the change (each loan keeps the method
 * it was applied under). Only the account owner can change it.
 */
const LoanInterestMethodSelect = () => {
  const { t } = useTranslation();
  const userData = useSelector(showUserData);
  const isOwner = userData?.is_default_user !== false;
  const [method, setMethod] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    erpGet(erpUrls.hrSettings).then((res) => {
      if (res?.success) setMethod(res.result?.loanInterestMethod || "flat_total");
    });
  }, []);

  if (method === null) return null;

  const change = async (e) => {
    const next = e.target.value;
    setBusy(true);
    try {
      const res = await erpPatch(erpUrls.hrSettings, { loanInterestMethod: next });
      if (!res?.success) {
        toast.error(res?.message || t("loans:interest_method_failed", "Could not change the interest method"));
        return;
      }
      setMethod(res.result?.loanInterestMethod || next);
      toast.success(t("loans:interest_method_saved", "Interest method saved — it applies to new loans"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <label
      className="inline-flex flex-wrap items-center gap-x-2.5 min-h-11 py-1 px-4 rounded-lg border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-sm text-slate-700 dark:text-white select-none"
      title={t(
        "loans:interest_method_hint",
        "Company policy for loan interest. Applies to loans applied for after a change; existing loans keep their method.",
      )}
    >
      <LuPercent className="h-4 w-4 text-teal-600" />
      <span className="whitespace-nowrap">{t("loans:interest_method", "Interest method")}</span>
      <select
        className="max-w-full bg-transparent outline-none text-sm font-medium dark:[&>option]:text-slate-900"
        value={method}
        disabled={!isOwner || busy}
        onChange={change}
      >
        {LOAN_INTEREST_METHODS.map((m) => (
          <option key={m} value={m}>
            {t(`loans:interest_method_${m}`)}
          </option>
        ))}
      </select>
    </label>
  );
};

export default LoanInterestMethodSelect;
