import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import { LuShieldCheck } from "react-icons/lu";
import { erpGet, erpPatch } from "api/erpClient";
import { erpUrls } from "global/config";
import { showUserData } from "store/slices/uniqueSlice";

/**
 * Tenant switch for maker-checker on payroll runs and special payments:
 * when on, whoever created a run/payment can't approve it or mark it paid.
 * Only the account owner can change it (the server enforces that too).
 */
const MakerCheckerToggle = () => {
  const { t } = useTranslation();
  const userData = useSelector(showUserData);
  const isOwner = userData?.is_default_user !== false;
  const [on, setOn] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    erpGet(erpUrls.hrSettings).then((res) => {
      if (res?.success) setOn(Boolean(res.result?.hrMakerChecker));
    });
  }, []);

  if (on === null) return null;

  const toggle = async () => {
    setBusy(true);
    try {
      const res = await erpPatch(erpUrls.hrSettings, { hrMakerChecker: !on });
      if (!res?.success) {
        toast.error(res?.message || t("payroll:maker_checker_failed", "Could not change the setting"));
        return;
      }
      setOn(Boolean(res.result?.hrMakerChecker));
      toast.success(
        res.result?.hrMakerChecker
          ? t("payroll:maker_checker_on", "Maker-checker turned on")
          : t("payroll:maker_checker_off", "Maker-checker turned off"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <label
      className="inline-flex items-center gap-2.5 h-11 px-4 rounded-lg border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-sm text-slate-700 dark:text-white cursor-pointer select-none"
      title={t(
        "payroll:maker_checker_hint",
        "When on, the person who creates a payroll run or special payment can't approve it or mark it paid — another user must.",
      )}
    >
      <LuShieldCheck className={`h-4 w-4 ${on ? "text-teal-600" : "text-slate-400"}`} />
      {t("payroll:maker_checker", "Maker-checker")}
      <input
        type="checkbox"
        className="h-4 w-4 accent-teal-600"
        checked={on}
        disabled={!isOwner || busy}
        onChange={toggle}
      />
    </label>
  );
};

export default MakerCheckerToggle;
