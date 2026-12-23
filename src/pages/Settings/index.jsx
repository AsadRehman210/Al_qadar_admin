import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { TabGroup, TabList, Tab, TabPanels, TabPanel } from "@headlessui/react";
import {
  FiSettings, FiDollarSign, FiPercent, FiBell,
  FiSave,
} from "react-icons/fi";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import FormInput from "components/FormInput";
import CountryCitySelect from "components/CountryCitySelect";
import PhoneNumberInput from "components/PhoneNumberInput";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { erpGet, erpPost, erpPut } from "api/erpClient";
import { erpUrls } from "global/config";
import { showUserData } from "store/slices/uniqueSlice";
import { refreshSession } from "store/slices/authSlice";
import { fiscalYearRange } from "global/fiscalYear";
import { localTodayIso } from "global/today";
import { t as i18nT } from "i18next";

const { view_settings, edit_settings, view_finance_vat, edit_finance_vat } = alqadar_role_ids;

const inputCls = "w-full h-[46px] px-3 rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-white";
const formInputCls = "!h-[46px] !rounded-xl";
const labelCls = "text-sm font-medium text-slate-700 dark:text-white/70 mb-1.5 block";
const sectionHead = "text-base font-semibold text-slate-900 dark:text-white mb-4 pb-2 border-b border-slate-100 dark:border-white/10";
const NAME_AMP = /[a-zA-Z0-9\s.'&,-]/;

const Toggle = ({ checked, onChange, label, disabled }) => (
  <label className={`flex items-center justify-between gap-4 py-3 border-b border-slate-50 dark:border-white/5 last:border-0 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}>
    <span className="text-sm text-slate-700 dark:text-white/80">{label}</span>
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className={`disabled:opacity-50 disabled:cursor-not-allowed relative w-11 h-6 rounded-full transition-colors shrink-0 ${checked ? "bg-teal-500" : "bg-slate-200 dark:bg-white/20"}`}>
      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform start-0 ${checked ? "translate-x-6 rtl:-translate-x-6" : "translate-x-1 rtl:-translate-x-1"}`} />
    </button>
  </label>
);

// -- Company Profile Tab -------------------------------------------------------
// Real data: the tenant Account (GET/PUT /tenant-profile). Login email and
// currency are shown but locked.
const PROFILE_KEYS = ["companyName", "legalName", "phone", "website", "taxNumber", "crNumber", "country", "city", "address"];
const CompanyTab = ({ canEdit }) => {
  const { t } = useTranslation();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const dispatch = useDispatch();
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    erpGet(erpUrls.tenantProfile).then((res) => {
      if (res?.success) setForm(res.result || {});
      else toast.error(res?.message || t("set_load_profile_failed", "Could not load company profile."));
    });
  }, []);

  const save = async () => {
    if (!form.companyName?.trim() || form.companyName.trim().length < 2) {
      toast.error(t("set_company_name_required", "Company name is required."));
      return;
    }
    if (form.phone && !parsePhoneNumberFromString(form.phone)?.isValid()) {
      toast.error(t("set_phone_invalid", "Enter a valid phone number."));
      return;
    }
    setSaving(true);
    try {
      const body = Object.fromEntries(PROFILE_KEYS.map((k) => [k, form[k] ?? ""]));
      const res = await erpPut(erpUrls.tenantProfile, body);
      if (!res?.success) {
        toast.error(res?.message || t("set_save_profile_failed", "Could not save company profile."));
        return;
      }
      setForm(res.result || form);
      dispatch(refreshSession());
      toast.success(t("set_company_saved", "Company settings saved."));
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-white/10 animate-pulse" />;
  const ro = !canEdit;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
        <h3 className={sectionHead}>{t("set_company_information", "Company Information")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <FormInput label={t("set_company_name", "Company Name")} required disabled={ro} value={form.companyName || ""} onValueChange={(v) => set("companyName", v)} placeholder={i18nT("ui_rafeeqi_enterprise")} pattern={NAME_AMP} minLength={2} maxLength={100} inputClass={formInputCls} labelClass={labelCls} />
          <FormInput label={t("set_legal_name", "Legal Name")} disabled={ro} value={form.legalName || ""} onValueChange={(v) => set("legalName", v)} placeholder={i18nT("ui_rafeeqi_enterprise_co_ltd")} pattern={NAME_AMP} maxLength={100} inputClass={formInputCls} labelClass={labelCls} />
          <FormInput label={t("set_login_email", "Login Email")} disabled value={form.email || ""} inputClass={formInputCls} labelClass={labelCls} />
          <PhoneNumberInput label={t("set_phone", "Phone")} name="phone" labelClass="text-slate-700! dark:text-white/70!" inputClass="h-[46px]! rounded-xl!" disabled={ro} value={form.phone || ""} onChange={(v) => set("phone", v)} />
          <FormInput label={t("set_website", "Website")} disabled={ro} value={form.website || ""} onValueChange={(v) => set("website", v)} placeholder="https://example.com" pattern={/[a-zA-Z0-9:/.\-_?=&%]/} maxLength={200} inputClass={formInputCls} labelClass={labelCls} />
          <FormInput label={t("set_currency_locked", "Currency (locked)")} disabled value={form.currency || ""} inputClass={formInputCls} labelClass={labelCls} />
          <FormInput label={t("set_tax_number", "Tax Number")} disabled={ro} value={form.taxNumber || ""} onValueChange={(v) => set("taxNumber", v)} placeholder="300XXXXXXXXX" pattern={/[A-Za-z0-9-]/} maxLength={50} inputClass={formInputCls} labelClass={labelCls} />
          <FormInput label={t("set_cr_number", "CR Number")} disabled={ro} value={form.crNumber || ""} onValueChange={(v) => set("crNumber", v)} placeholder="1010XXXXXX" pattern={/[A-Za-z0-9-]/} maxLength={20} inputClass={formInputCls} labelClass={labelCls} />
          <CountryCitySelect country={form.country || ""} city={form.city || ""} disabled={ro} labelClass={labelCls} triggerClassName="h-[46px] rounded-xl border-slate-200" onChange={({ country, city }) => setForm((f) => ({ ...f, country, city }))} />
          <FormInput wrapperClass="md:col-span-2 lg:col-span-3" label={t("set_address", "Address")} disabled={ro} value={form.address || ""} onValueChange={(v) => set("address", v)} placeholder={t("set_full_address", "Full address")} pattern={/[a-zA-Z0-9\s.,'#/()-]/} maxLength={255} inputClass={formInputCls} labelClass={labelCls} />
        </div>
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <button onClick={save} disabled={saving} className="flex items-center gap-2 h-10 px-5 rounded-lg bg-[var(--color-teal-500)] hover:bg-[var(--color-teal-600)] text-white text-sm font-medium transition-colors disabled:opacity-60">
            <FiSave size={14} />{saving ? t("set_saving", "Saving...") : t("set_save_company", "Save Company Info")}
          </button>
        </div>
      )}
    </div>
  );
};

// -- Financial Settings Tab ----------------------------------------------------
// Real data: GET/PUT /tenant-settings. The fiscal year drives the default
// period of Financial Reports and the Budget vs Actual year. Journals are
// always posted automatically and amounts always use 2 decimals (ledger), so
// those are not settings.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fyEndIndex = (m) => ((m + 10) % 12) + 1;
// Business time zones offered for the books' calendar (journals posted
// "now" are booked on this zone's date).
const TIMEZONES = [
  "Asia/Riyadh", "Asia/Dubai", "Asia/Qatar", "Asia/Bahrain", "Asia/Kuwait", "Asia/Muscat",
  "Asia/Karachi", "Asia/Kolkata", "Africa/Cairo", "Europe/London", "UTC",
];

const useTenantSettings = () => {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  useEffect(() => {
    erpGet(erpUrls.tenantSettings).then((res) => {
      if (res?.success) setData(res.result);
      else toast.error(res?.message || t("set_load_failed", "Could not load settings."));
    });
  }, []);
  return [data, setData];
};

const FinancialTab = ({ canEdit }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [data, setData] = useTenantSettings();
  const [month, setMonth] = useState(null);
  const [timezone, setTimezone] = useState("");
  const [lockedUntil, setLockedUntil] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (data && month === null) {
      setMonth(data.fiscalYearStartMonth || 1);
      setTimezone(data.timezone || "Asia/Riyadh");
      setLockedUntil(data.booksLockedUntil || "");
    }
  }, [data, month]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await erpPut(erpUrls.tenantSettings, {
        fiscalYearStartMonth: month,
        timezone,
        booksLockedUntil: lockedUntil || null,
      });
      if (!res?.success) {
        toast.error(res?.message || t("set_save_financial_failed", "Could not save financial settings."));
        return;
      }
      setData(res.result);
      dispatch(refreshSession());
      toast.success(t("set_financial_saved", "Financial settings saved."));
    } finally {
      setSaving(false);
    }
  };

  if (!data || month === null) return <div className="h-48 rounded-2xl bg-slate-200/60 dark:bg-white/10 animate-pulse" />;
  // From the month picked above (updates before saving), on today's local date.
  const fy = fiscalYearRange(localTodayIso(), month);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
        <h3 className={sectionHead}>{t("set_fiscal_currency", "Fiscal Year & Currency")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <FormInput label={t("set_currency_locked", "Currency (locked)")} disabled value={data.currency || ""} inputClass={formInputCls} labelClass={labelCls} />
          <div>
            <label className={labelCls}>{t("set_fy_starts", "Fiscal Year Starts In")}</label>
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={inputCls} disabled={!canEdit}>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{t(`set_month_${i + 1}`, m)}</option>)}
            </select>
          </div>
          <FormInput label={t("set_fy_ends", "Fiscal Year Ends In")} disabled value={t(`set_month_${fyEndIndex(month)}`, MONTHS[fyEndIndex(month) - 1])} inputClass={formInputCls} labelClass={labelCls} />
        </div>
        <p className="text-sm text-slate-500 dark:text-white/50 mt-4">
          {t("set_current_fy", "Current fiscal year:")} <span className="font-medium text-slate-700 dark:text-white/80">{fy.label}</span> ({fy.from} → {fy.to}).{" "}
          {t("set_fy_hint", "Financial Reports open on this period and Budget vs Actual uses these 12 months.")}
        </p>
        <p className="text-xs text-slate-500 dark:text-white/50 mt-2">{t("set_journal_hint", "Journal entries are always created automatically and amounts use 2 decimal places.")}</p>
      </div>
      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
        <h3 className={sectionHead}>{t("set_books_heading", "Books calendar & closing")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className={labelCls}>{t("set_timezone", "Business time zone")}</label>
            <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputCls} disabled={!canEdit}>
              {[...new Set([timezone, ...TIMEZONES])].filter(Boolean).map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </div>
          <FormInput
            label={t("set_books_locked", "Books closed up to")}
            type="date"
            name="booksLockedUntil"
            value={lockedUntil}
            max={localTodayIso()}
            onValueChange={setLockedUntil}
            disabled={!canEdit}
            inputClass={formInputCls}
            labelClass={labelCls}
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-white/50 mt-3">
          {t("set_books_hint", "Entries are booked on this time zone's date. Nothing can be posted on or before the closing date — corrections go on a later date. Leave it empty to keep every period open. VAT entries are also blocked inside a settled VAT period.")}
        </p>
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <button onClick={save} disabled={saving} className="flex items-center gap-2 h-10 px-5 rounded-lg bg-[var(--color-teal-500)] hover:bg-[var(--color-teal-600)] text-white text-sm font-medium transition-colors disabled:opacity-60">
            <FiSave size={14} />{saving ? t("set_saving", "Saving...") : t("set_save_financial", "Save Financial Settings")}
          </button>
        </div>
      )}
    </div>
  );
};

// -- Tax (VAT) Tab -------------------------------------------------------------
// Real data: the tenant's VAT config (GET/PUT /finance/vat-config) — the rate
// every Customer Invoice / Vendor Bill uses for its VAT amount.
const TaxTab = ({ canEdit }) => {
  const { t } = useTranslation();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    erpGet(erpUrls.vatConfig).then((res) => {
      if (!res?.success) {
        toast.error(res?.message || t("set_load_vat_failed", "Could not load VAT settings."));
        return;
      }
      const r = res.result || {};
      setForm({ vatRegistered: Boolean(r.vatRegistered), rate: r.vatRegistered ? String(r.rate ?? "") : "", registrationNumber: r.registrationNumber || "" });
    });
  }, []);

  const save = async () => {
    if (form.vatRegistered) {
      const rate = Number(form.rate);
      if (form.rate === "" || !(rate > 0) || rate > 100) {
        toast.error(t("set_vat_rate_invalid", "VAT rate must be more than 0 and at most 100."));
        return;
      }
      if (!form.registrationNumber.trim()) {
        toast.error(t("set_vat_number_required", "VAT number is required."));
        return;
      }
    }
    setSaving(true);
    try {
      const res = await erpPut(
        erpUrls.vatConfig,
        form.vatRegistered
          ? { vatRegistered: true, rate: Number(form.rate), registrationNumber: form.registrationNumber.trim() }
          : { vatRegistered: false },
      );
      if (!res?.success) {
        toast.error(res?.message || t("set_save_vat_failed", "Could not save VAT settings."));
        return;
      }
      toast.success(t("set_vat_saved", "VAT settings saved."));
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <div className="h-48 rounded-2xl bg-slate-200/60 dark:bg-white/10 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
        <h3 className={sectionHead}>{t("set_vat", "VAT")}</h3>
        <Toggle disabled={!canEdit} checked={form.vatRegistered} onChange={(v) => set("vatRegistered", v)} label={t("set_vat_registered", "This business is VAT registered")} />
        {form.vatRegistered ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">
            <FormInput label={t("set_vat_rate", "VAT Rate (%)")} required disabled={!canEdit} type="number" min={0} max={100} decimal decimalPlaces={2} value={form.rate} onValueChange={(v) => set("rate", v)} placeholder="15" inputClass={formInputCls} labelClass={labelCls} />
            <FormInput label={t("set_vat_number", "VAT Number")} required disabled={!canEdit} value={form.registrationNumber} onValueChange={(v) => set("registrationNumber", v)} placeholder="300XXXXXXXXX" pattern={/[A-Za-z0-9-]/} maxLength={50} inputClass={formInputCls} labelClass={labelCls} />
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-white/50 mt-3">{t("set_vat_not_registered", "Not registered: invoices and bills are created with 0% VAT.")}</p>
        )}
        <p className="text-xs text-slate-500 dark:text-white/50 mt-4">{t("set_vat_rate_hint", "A new rate applies to invoices and bills created after saving; existing documents keep their VAT.")}</p>
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <button onClick={save} disabled={saving} className="flex items-center gap-2 h-10 px-5 rounded-lg bg-[var(--color-teal-500)] hover:bg-[var(--color-teal-600)] text-white text-sm font-medium transition-colors disabled:opacity-60">
            <FiSave size={14} />{saving ? t("set_saving", "Saving...") : t("set_save_vat", "Save VAT Settings")}
          </button>
        </div>
      )}
    </div>
  );
};

// -- Notifications Tab ---------------------------------------------------------
// Real data: GET/PUT /tenant-settings. A daily job (06:00 Riyadh) turns every
// enabled alert into a notification in the header bell, and — when email
// alerts are on — one digest email to the alert email.
// Each language is named in itself, whatever the portal is showing.
const EMAIL_LANGUAGES = [["en", "English"], ["ur", "اردو"], ["ar", "العربية"]];
const ALERT_TOGGLES = [
  ["lowStockAlert", "Low stock (items at or below their low-stock level)", "set_alert_low_stock"],
  ["paymentDueAlert", "Payments due (customer invoices & vendor bills overdue or due in 3 days)", "set_alert_payment_due"],
  ["leaveApproval", "Leave requests waiting for approval", "set_alert_leave"],
  ["payrollReminder", "Payroll reminder (from the 25th, if this month's payroll isn't paid)", "set_alert_payroll"],
  ["assetWarranty", "Asset warranty / insurance ending within 30 days", "set_alert_warranty"],
  ["budgetOverrun", "Budget overrun (expense accounts over this month's budget)", "set_alert_budget"],
];
const NotificationsTab = ({ canEdit }) => {
  const { t } = useTranslation();
  const userData = useSelector(showUserData);
  const isOwner = userData?.is_default_user !== false;
  const [data, setData] = useTenantSettings();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (data && !form) setForm({ ...data.notifications, alertEmail: data.notifications.alertEmail || "" });
  }, [data, form]);
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const save = async () => {
    const email = (form.alertEmail || "").trim();
    if (email && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
      toast.error(t("set_alert_email_invalid", "Please enter a valid alert email."));
      return;
    }
    if (form.emailAlerts && !email) {
      toast.error(t("set_alert_email_required", "Alert email is required when email alerts are on."));
      return;
    }
    setSaving(true);
    try {
      const res = await erpPut(erpUrls.tenantSettings, { notifications: { ...form, alertEmail: email } });
      if (!res?.success) {
        toast.error(res?.message || t("set_save_notif_failed", "Could not save notification settings."));
        return;
      }
      setData(res.result);
      setForm({ ...res.result.notifications, alertEmail: res.result.notifications.alertEmail || "" });
      toast.success(t("set_notif_saved", "Notification settings saved."));
    } finally {
      setSaving(false);
    }
  };

  const runNow = async () => {
    setRunning(true);
    try {
      const res = await erpPost(erpUrls.notificationsRun, {});
      if (!res?.success) {
        toast.error(res?.message || t("set_check_alerts_failed", "Could not check alerts."));
        return;
      }
      const r = res.result || {};
      toast.success(r.created ? (r.email === "sent" ? t("set_alerts_added_emailed", { count: r.created, defaultValue: "{{count}} new alert(s) added to the bell and emailed." }) : t("set_alerts_added", { count: r.created, defaultValue: "{{count}} new alert(s) added to the bell." })) : t("set_no_new_alerts", "No new alerts right now."));
      window.dispatchEvent(new Event("erp-notifications-refresh"));
    } finally {
      setRunning(false);
    }
  };

  if (!form) return <div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-white/10 animate-pulse" />;

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
        <h3 className={sectionHead}>{t("set_email", "Email")}</h3>
        <Toggle disabled={!canEdit} checked={form.emailAlerts} onChange={(v) => set("emailAlerts", v)} label={t("set_daily_email", "Send a daily email with new alerts")} />
        <FormInput
          type="email"
          label={t("set_alert_email", "Alert Email")}
          required={form.emailAlerts}
          disabled={!canEdit}
          value={form.alertEmail || ""}
          onValueChange={(v) => set("alertEmail", v)}
          placeholder={data.ownerEmail || "alerts@company.com"}
          maxLength={100}
          wrapperClass="mt-4 max-w-sm"
          inputClass={formInputCls}
          labelClass={labelCls}
        />
        <div className="mt-4 max-w-sm">
          <label htmlFor="emailLanguage" className={labelCls}>{t("set_email_language", "Email Language")}</label>
          <select id="emailLanguage" value={form.emailLanguage || "en"} onChange={(e) => set("emailLanguage", e.target.value)} className={inputCls} disabled={!canEdit}>
            {EMAIL_LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
      </div>
      <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
        <h3 className={sectionHead}>{t("set_alerts", "Alerts")}</h3>
        <p className="text-xs text-slate-500 dark:text-white/50 mb-2">{t("set_alerts_hint", "Checked every day at 06:00 (Riyadh). Each alert shows in the bell at the top of the portal.")}</p>
        {ALERT_TOGGLES.map(([key, label, labelKey]) => (
          <Toggle key={key} disabled={!canEdit} checked={form[key]} onChange={(v) => set(key, v)} label={t(labelKey, label)} />
        ))}
      </div>
      {canEdit && (
        <div className="flex flex-wrap justify-end gap-2">
          {isOwner && (
            <button onClick={runNow} disabled={running} className="flex items-center gap-2 h-10 px-5 rounded-lg border border-slate-200 dark:border-white/20 text-sm font-medium text-slate-700 dark:text-white/80 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-60">
              <FiBell size={14} />{running ? t("set_checking", "Checking...") : t("set_check_now", "Check alerts now")}
            </button>
          )}
          <button onClick={save} disabled={saving} className="flex items-center gap-2 h-10 px-5 rounded-lg bg-[var(--color-teal-500)] hover:bg-[var(--color-teal-600)] text-white text-sm font-medium transition-colors disabled:opacity-60">
            <FiSave size={14} />{saving ? t("set_saving", "Saving...") : t("set_save_notif", "Save Notification Settings")}
          </button>
        </div>
      )}
    </div>
  );
};

// -- Main Settings Page --------------------------------------------------------
const Settings = () => {
  const { t } = useTranslation();
  const canEdit = checkRoleAuth(edit_settings);
  // The VAT config API is guarded by the finance-vat permissions, not settings.*
  const canViewVat = checkRoleAuth(view_finance_vat);
  const canEditVat = checkRoleAuth(edit_finance_vat);

  const tabCls = ({ selected }) =>
    `flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all outline-none ${
      selected ? "bg-[var(--color-teal-500)] text-white shadow-sm" : "text-slate-600 dark:text-white/60 hover:bg-slate-100 dark:hover:bg-white/10"
    }`;

  if (!checkRoleAuth(view_settings)) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{t("set_title", "Settings")}</h1>
        <p className="text-slate-500 dark:text-white/50 text-sm mt-1">{t("set_subtitle", "Manage company profile, financial settings, VAT and notifications")}</p>
      </div>

      <TabGroup>
        <TabList className="flex flex-wrap gap-1 p-1.5 bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
          <Tab className={tabCls}><FiSettings size={14} />{t("set_tab_company", "Company")}</Tab>
          <Tab className={tabCls}><FiDollarSign size={14} />{t("set_tab_financial", "Financial")}</Tab>
          {canViewVat && <Tab className={tabCls}><FiPercent size={14} />{t("set_tab_tax", "Tax (VAT)")}</Tab>}
          <Tab className={tabCls}><FiBell size={14} />{t("set_tab_notifications", "Notifications")}</Tab>
        </TabList>
        <TabPanels className="mt-6">
          <TabPanel><CompanyTab canEdit={canEdit} /></TabPanel>
          <TabPanel><FinancialTab canEdit={canEdit} /></TabPanel>
          {canViewVat && <TabPanel><TaxTab canEdit={canEditVat} /></TabPanel>}
          <TabPanel><NotificationsTab canEdit={canEdit} /></TabPanel>
        </TabPanels>
      </TabGroup>
    </div>
  );
};

export default Settings;
