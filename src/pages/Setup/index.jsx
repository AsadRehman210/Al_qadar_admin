import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { FiBriefcase, FiDollarSign, FiCreditCard, FiPercent, FiLogOut, FiCheckCircle, FiClock } from "react-icons/fi";
import { erpGet, erpPost } from "api/erpClient";
import CountryCitySelect from "components/CountryCitySelect";
import PhoneNumberInput from "components/PhoneNumberInput";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { erpUrls } from "global/config";
import { formatAmount, logOut } from "global/helper";
import { showUserData } from "store/slices/uniqueSlice";
import { refreshSession } from "store/slices/authSlice";
import { localTodayIso } from "global/today";
import { t as i18nT } from "i18next";

// First-login setup. Until it is submitted the portal shows only this page
// (Router RequireAuth) and the backend refuses business APIs (setup_required).

const inputCls =
  "w-full h-[44px] px-3 rounded-lg border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-60";
const labelCls = "text-sm font-medium text-slate-700 dark:text-white/70 mb-1.5 block";
const errCls = "text-xs text-red-500 mt-1";
const hintCls = "text-xs text-slate-500 dark:text-white/50 mt-1";

const yearStart = () => `${new Date().getFullYear()}-01-01`;
const AMOUNT_RE = /^\d{0,13}(\.\d{0,2})?$/;

const Field = ({ label, required, error, hint, children }) => (
  <div>
    <label className={labelCls}>
      {label}
      {required && <span className="text-red-500"> *</span>}
    </label>
    {children}
    {error ? <p className={errCls}>{error}</p> : hint ? <p className={hintCls}>{hint}</p> : null}
  </div>
);

const Section = ({ icon: Icon, step, title, desc, children }) => (
  <section className="bg-white dark:bg-white/10 rounded-3xl border border-slate-200 dark:border-white/20 p-6">
    <div className="flex items-start gap-3 mb-5">
      <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-300 shrink-0">
        <Icon size={18} />
      </span>
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          {step}. {title}
        </h2>
        {desc && <p className="text-sm text-slate-500 dark:text-white/50 mt-0.5">{desc}</p>}
      </div>
    </div>
    {children}
  </section>
);

const Setup = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const userData = useSelector(showUserData);
  const isOwner = userData?.is_default_user !== false;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [info, setInfo] = useState(null);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    companyName: "",
    legalName: "",
    phone: "",
    website: "",
    taxNumber: "",
    crNumber: "",
    country: "",
    city: "",
    address: "",
    openingDate: yearStart(),
    cashOpeningBalance: "",
    bankOpeningBalance: "",
    bankAccountName: "",
    bankName: "",
    bankAccountNumber: "",
    vatRegistered: false,
    vatRate: "",
    vatNumber: "",
  });
  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };
  const setAmount = (k, v) => {
    if (v === "" || AMOUNT_RE.test(v)) set(k, v);
  };

  useEffect(() => {
    let cancelled = false;
    erpGet(erpUrls.setup)
      .then((res) => {
        if (cancelled) return;
        if (!res?.success) {
          toast.error(res?.message || t("finance:setup_load_failed"));
          return;
        }
        const r = res.result;
        if (r.setupCompleted) {
          navigate("/dashboard", { replace: true });
          return;
        }
        setInfo(r);
        const p = r.profile || {};
        const ob = (acc) => (acc && acc.openingBalanceDate ? String(acc.openingBalance ?? "") : "");
        setForm((f) => ({
          ...f,
          companyName: p.companyName || "",
          legalName: p.legalName || "",
          phone: p.phone || "",
          website: p.website || "",
          taxNumber: p.taxNumber || "",
          crNumber: p.crNumber || "",
          country: p.country || "",
          city: p.city || "",
          address: p.address || "",
          openingDate: (r.bank?.openingBalanceDate || r.cash?.openingBalanceDate || "").slice(0, 10) || f.openingDate,
          cashOpeningBalance: ob(r.cash),
          bankOpeningBalance: ob(r.bank),
          bankAccountName: r.bank?.name || "",
          bankName: r.bank?.bankName || "",
          bankAccountNumber: r.bank?.accountNumber || "",
          vatRegistered: Boolean(r.vat?.vatRegistered),
          vatRate: r.vat?.vatRegistered ? String(r.vat.rate ?? "") : "",
          vatNumber: r.vat?.registrationNumber || "",
        }));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currency = info?.profile?.currency || userData?.currency || "";
  const minCash = Number(info?.cash?.minimumOpening || 0);
  const minBank = Number(info?.bank?.minimumOpening || 0);
  const money = (n) => `${formatAmount(n)} ${currency}`.trim();

  const validate = () => {
    const e = {};
    if (!form.companyName.trim() || form.companyName.trim().length < 2) e.companyName = t("finance:setup_err_company");
    if (form.phone && !parsePhoneNumberFromString(form.phone)?.isValid()) e.phone = t("finance:setup_err_phone");
    if (!form.openingDate) e.openingDate = t("finance:setup_err_date");
    else if (form.openingDate > localTodayIso()) e.openingDate = t("finance:setup_err_future");
    if (form.cashOpeningBalance === "") e.cashOpeningBalance = t("finance:setup_err_amount");
    else if (Number(form.cashOpeningBalance) < minCash) e.cashOpeningBalance = t("finance:setup_err_min", { amount: money(minCash) });
    if (form.bankOpeningBalance === "") e.bankOpeningBalance = t("finance:setup_err_amount");
    else if (Number(form.bankOpeningBalance) < minBank) e.bankOpeningBalance = t("finance:setup_err_min", { amount: money(minBank) });
    if (!form.bankAccountName.trim()) e.bankAccountName = t("finance:setup_err_bank_label");
    if (form.vatRegistered) {
      const r = Number(form.vatRate);
      if (form.vatRate === "" || !(r > 0) || r > 100) e.vatRate = t("finance:setup_err_vat_rate");
      if (!form.vatNumber.trim()) e.vatNumber = t("finance:setup_err_vat_number");
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) {
      toast.error(t("finance:setup_fix_errors"));
      return;
    }
    setSaving(true);
    try {
      const res = await erpPost(erpUrls.setupComplete, {
        openingDate: form.openingDate,
        cashOpeningBalance: Number(form.cashOpeningBalance),
        bankOpeningBalance: Number(form.bankOpeningBalance),
        bankAccountName: form.bankAccountName.trim(),
        bankName: form.bankName.trim(),
        bankAccountNumber: form.bankAccountNumber.trim(),
        profile: {
          companyName: form.companyName,
          legalName: form.legalName,
          phone: form.phone,
          website: form.website,
          taxNumber: form.taxNumber,
          crNumber: form.crNumber,
          country: form.country,
          city: form.city,
          address: form.address,
        },
        vat: form.vatRegistered
          ? { vatRegistered: true, rate: Number(form.vatRate), registrationNumber: form.vatNumber.trim() }
          : { vatRegistered: false },
      });
      if (!res?.success) {
        toast.error(res?.message || t("finance:setup_save_failed"));
        return;
      }
      await dispatch(refreshSession()).unwrap().catch(() => {});
      toast.success(t("finance:setup_done"));
      navigate("/dashboard", { replace: true });
    } finally {
      setSaving(false);
    }
  };

  const companyLabel = useMemo(
    () => info?.profile?.companyName || userData?.tenant?.companyName || userData?.name || "",
    [info, userData],
  );

  const shell = (children) => (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1220] py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500 dark:text-white/50">{companyLabel}</p>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t("finance:setup_title")}</h1>
          </div>
          <button
            type="button"
            onClick={() => logOut(navigate, false)}
            className="flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 dark:border-white/20 text-sm text-slate-600 dark:text-white/70 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <FiLogOut size={14} />
            {t("finance:setup_logout")}
          </button>
        </div>
        {children}
      </div>
    </div>
  );

  if (!isOwner) {
    return shell(
      <div className="bg-white dark:bg-white/10 rounded-3xl border border-slate-200 dark:border-white/20 p-10 text-center">
        <FiClock size={36} className="mx-auto text-amber-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t("finance:setup_pending_title")}</h2>
        <p className="text-sm text-slate-500 dark:text-white/50 mt-2">{t("finance:setup_pending_desc")}</p>
      </div>,
    );
  }

  if (loading) {
    return shell(
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-40 rounded-3xl bg-slate-200/60 dark:bg-white/10 animate-pulse" />
        ))}
      </div>,
    );
  }

  return shell(
    <form onSubmit={submit} className="space-y-6" noValidate>
      <div className="rounded-lg border border-teal-200 dark:border-teal-500/30 bg-teal-50 dark:bg-teal-500/10 px-4 py-3 text-sm text-teal-800 dark:text-teal-200">
        {t("finance:setup_intro")}
      </div>

      <Section icon={FiDollarSign} step={1} title={t("finance:setup_opening_title")} desc={t("finance:setup_opening_desc", { currency })}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Field label={t("finance:opening_balance_date")} required error={errors.openingDate} hint={t("finance:setup_date_hint")}>
            <input type="date" className={inputCls} value={form.openingDate} max={localTodayIso()} onChange={(e) => set("openingDate", e.target.value)} />
          </Field>
          <Field
            label={`${info?.cash?.name || "Cash on Hand"} (${currency})`}
            required
            error={errors.cashOpeningBalance}
            hint={minCash > 0 ? t("finance:setup_min_hint", { amount: money(minCash) }) : null}
          >
            <input inputMode="decimal" className={inputCls} placeholder="0.00" value={form.cashOpeningBalance} onChange={(e) => setAmount("cashOpeningBalance", e.target.value)} />
          </Field>
          <Field
            label={`${t("finance:setup_bank_balance")} (${currency})`}
            required
            error={errors.bankOpeningBalance}
            hint={minBank > 0 ? t("finance:setup_min_hint", { amount: money(minBank) }) : null}
          >
            <input inputMode="decimal" className={inputCls} placeholder="0.00" value={form.bankOpeningBalance} onChange={(e) => setAmount("bankOpeningBalance", e.target.value)} />
          </Field>
        </div>
      </Section>

      <Section icon={FiCreditCard} step={2} title={t("finance:setup_bank_title")} desc={t("finance:setup_bank_desc")}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Field label={t("finance:setup_bank_label")} required error={errors.bankAccountName}>
            <input className={inputCls} maxLength={100} value={form.bankAccountName} onChange={(e) => set("bankAccountName", e.target.value)} placeholder={i18nT("ui_bank_main")} />
          </Field>
          <Field label={t("finance:setup_bank_name")}>
            <input className={inputCls} maxLength={100} value={form.bankName} onChange={(e) => set("bankName", e.target.value)} placeholder={i18nT("ui_e_g_al_rajhi_bank")} />
          </Field>
          <Field label={t("finance:setup_bank_iban")}>
            <input className={inputCls} maxLength={50} value={form.bankAccountNumber} onChange={(e) => set("bankAccountNumber", e.target.value.toUpperCase())} placeholder="SA00 0000 0000 0000 0000 0000" />
          </Field>
        </div>
      </Section>

      <Section icon={FiBriefcase} step={3} title={t("finance:setup_company_title")} desc={t("finance:setup_company_desc")}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Field label={t("finance:setup_company_name")} required error={errors.companyName}>
            <input className={inputCls} maxLength={100} value={form.companyName} onChange={(e) => set("companyName", e.target.value)} />
          </Field>
          <Field label={t("finance:setup_legal_name")}>
            <input className={inputCls} maxLength={100} value={form.legalName} onChange={(e) => set("legalName", e.target.value)} />
          </Field>
          <Field label={t("finance:setup_email")} hint={t("finance:setup_email_hint")}>
            <input className={inputCls} value={info?.profile?.email || ""} disabled />
          </Field>
          <Field label={t("finance:setup_phone")} error={errors.phone}>
            <PhoneNumberInput name="phone" inputClass="h-[44px]! rounded-lg!" value={form.phone} onChange={(v) => set("phone", v)} />
          </Field>
          <Field label={t("finance:setup_website")}>
            <input className={inputCls} maxLength={200} value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://" />
          </Field>
          <Field label={t("finance:setup_currency")} hint={t("finance:setup_currency_hint")}>
            <input className={inputCls} value={currency} disabled />
          </Field>
          <Field label={t("finance:setup_tax_number")}>
            <input className={inputCls} maxLength={50} value={form.taxNumber} onChange={(e) => set("taxNumber", e.target.value)} />
          </Field>
          <Field label={t("finance:setup_cr_number")}>
            <input className={inputCls} maxLength={20} value={form.crNumber} onChange={(e) => set("crNumber", e.target.value)} />
          </Field>
          <CountryCitySelect
            country={form.country}
            city={form.city}
            countryLabel={t("finance:setup_country")}
            cityLabel={t("finance:setup_city")}
            labelClass={labelCls}
            triggerClassName="h-[44px] rounded-lg border-slate-200"
            onChange={({ country, city }) => setForm((f) => ({ ...f, country, city }))}
          />
          <div className="md:col-span-2">
            <Field label={t("finance:setup_address")}>
              <input className={inputCls} maxLength={255} value={form.address} onChange={(e) => set("address", e.target.value)} />
            </Field>
          </div>
        </div>
      </Section>

      <Section icon={FiPercent} step={4} title={t("finance:setup_vat_title")} desc={t("finance:setup_vat_desc")}>
        <label className="flex items-center gap-3 mb-5 cursor-pointer w-fit">
          <input type="checkbox" className="w-4 h-4 accent-teal-600" checked={form.vatRegistered} onChange={(e) => set("vatRegistered", e.target.checked)} />
          <span className="text-sm text-slate-700 dark:text-white/80">{t("finance:setup_vat_registered")}</span>
        </label>
        {form.vatRegistered && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Field label={t("finance:setup_vat_rate")} required error={errors.vatRate}>
              <input inputMode="decimal" className={inputCls} placeholder="15" value={form.vatRate} onChange={(e) => (e.target.value === "" || /^\d{0,3}(\.\d{0,2})?$/.test(e.target.value)) && set("vatRate", e.target.value)} />
            </Field>
            <Field label={t("finance:setup_vat_number")} required error={errors.vatNumber}>
              <input className={inputCls} maxLength={50} value={form.vatNumber} onChange={(e) => set("vatNumber", e.target.value)} />
            </Field>
          </div>
        )}
      </Section>

      <div className="flex items-center justify-end gap-3">
        <p className="text-xs text-slate-500 dark:text-white/50">{t("finance:setup_once_hint")}</p>
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 h-11 px-6 rounded-lg bg-[var(--color-teal-500)] hover:bg-[var(--color-teal-600)] text-white text-sm font-semibold disabled:opacity-60"
        >
          <FiCheckCircle size={16} />
          {saving ? t("finance:setup_saving") : t("finance:setup_submit")}
        </button>
      </div>
    </form>,
  );
};

export default Setup;
