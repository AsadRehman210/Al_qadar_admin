// Settings — mutable in-memory store. No seeded company/tax rows: values start
// blank/neutral and are filled in by the user from the Settings page.
let _settings = {
  company: {
    name:        "",
    legalName:   "",
    logo:        "",
    email:       "",
    phone:       "",
    website:     "",
    address:     "",
    taxNumber:   "",
    crNumber:    "",
    country:     "",
    city:        "",
    currency:    "SAR",
  },
  financial: {
    fiscalYearStart:  "01-01",
    fiscalYearEnd:    "12-31",
    defaultCurrency:  "SAR",
    decimalPlaces:    2,
    dateFormat:       "DD/MM/YYYY",
    autoJournalEntry: true,
    vatRegistered:    false,
    vatNumber:        "",
  },
  taxRates: [],
  notifications: {
    emailAlerts:       true,
    lowStockAlert:     true,
    paymentDueAlert:   true,
    leaveApproval:     true,
    payrollReminder:   true,
    assetWarranty:     true,
    budgetOverrun:     true,
    alertEmail:        "",
  },
  system: {
    language:    "en",
    timezone:    "Asia/Riyadh",
    dateFormat:  "DD/MM/YYYY",
    timeFormat:  "12h",
    theme:       "light",
    maintenanceMode: false,
  },
};

export const getCompany     = ()         => ({ ..._settings.company });
export const getFinancial   = ()         => ({ ..._settings.financial });
export const getTaxRates    = ()         => [..._settings.taxRates];
export const getNotifications = ()       => ({ ..._settings.notifications });
export const getSystemSettings = ()      => ({ ..._settings.system });

export function saveCompany(data)        { _settings.company     = { ..._settings.company,     ...data }; }
export function saveFinancial(data)      { _settings.financial   = { ..._settings.financial,   ...data }; }
export function saveNotifications(data)  { _settings.notifications = { ..._settings.notifications, ...data }; }
export function saveSystem(data)         { _settings.system      = { ..._settings.system,      ...data }; }

export function addTaxRate(data) {
  const entry = { ...data, id: `tax-${Date.now()}` };
  _settings.taxRates = [..._settings.taxRates, entry];
  return entry;
}
export function updateTaxRate(id, data) {
  _settings.taxRates = _settings.taxRates.map((t) => t.id === id ? { ...t, ...data } : t);
}
export function deleteTaxRate(id) {
  _settings.taxRates = _settings.taxRates.filter((t) => t.id !== id);
}
export {
  settingsTaxTypeOptions as TAX_TYPE_OPTS,
  settingsCurrencyOptions as CURRENCY_OPTS,
  settingsDateFormatOptions as DATE_FORMAT_OPTS,
  settingsTimezoneOptions as TIMEZONE_OPTS,
  settingsLanguageOptions as LANGUAGE_OPTS,
  settingsTimeFormatOptions as TIME_FORMAT_OPTS,
} from "global/constant";
