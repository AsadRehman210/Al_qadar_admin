// Importing env variables for consistency
import i18n from "i18next";

export const GOOGLE_API_KEY = import.meta.env.VITE_GOOGLE_API_KEY;
export const BASE_URL = `${import.meta.env.VITE_APP_BASE_URL}/rafeeqi`;

// The real ERP backend (D:/start/backend) — a separate, unrelated service
// from the legacy BASE_URL above. Mounted at /api in app.ts.
export const ERP_BASE_URL = `${import.meta.env.VITE_ERP_BASE_URL}/api`;

// Endpoint map for the ERP backend, kept separate from the legacy `urls`
// object below so the two unrelated backends' paths never get confused.
export const erpUrls = {
  login: "/auth/login",
  me: "/auth/me",
  logout: "/auth/logout",
  forgotPassword: "/auth/forgot-password",
  verifyOtp: "/auth/verify-otp",
  resetPassword: "/auth/reset-password",

  departments: "/department",
  designations: "/designation",
  employees: "/employee",

  attendancePolicies: "/attendance-policy",
  attendanceGroups: "/attendance-group",
  attendanceRequests: "/attendance-request",
  attendance: "/attendance",

  salaries: "/salary",
  loans: "/loan",
  expenses: "/expense",

  pfPolicy: "/pf-policy",
  pfAccount: "/pf-account",
  pfContribution: "/pf-contribution",
  pfWithdrawal: "/pf-withdrawal",

  leaveTypes: "/leave-type",
  leaves: "/leave",

  payrollRuns: "/payroll-run",
  specialPaymentTypes: "/special-payment-type",
  specialPayments: "/special-payment",

  employeeRequests: "/employee-request",
  holidays: "/holiday",
  announcements: "/announcement",

  jobs: "/recruitment/job",
  candidates: "/recruitment/candidate",
  onboardingTemplates: "/onboarding-template",
  onboardings: "/onboarding",
  exits: "/offboarding",
  performance: "/performance",
  approvals: "/approvals",
  hrSettings: "/hr-settings",
  setup: "/setup",
  setupComplete: "/setup/complete",
  tenantProfile: "/tenant-profile",
  tenantSettings: "/tenant-settings",
  notifications: "/notification",
  notificationsReadAll: "/notification/read-all",
  notificationsRun: "/notification/run",
  vatConfig: "/finance/vat-config",

  merchants: "/merchant",

  chartOfAccounts: "/finance/chart-of-account",
  journalEntries: "/finance/journal",
  ledger: "/finance/ledger",
  financeReports: "/finance/reports",
  bankAccounts: "/finance/bank-account",
  incomeEntries: "/finance/income-entry",
  vatSettlements: "/finance/vat-settlement",
  yearEndClose: "/finance/year-end-close",
  businessExpenses: "/finance/business-expense",
  bankStatementLines: "/finance/bank-statement-line",
  reconciliationSessions: "/finance/reconciliation-session",
  budgets: "/finance/budget",

  assetCategories: "/asset-category",
  assets: "/asset",
  assetPurchases: "/asset-purchase",

  hrAnalytics: "/analytics/hr",
  inventoryAnalytics: "/analytics/inventory",
  salesAnalytics: "/analytics/sales",

  categories: "/inventory/category",
  products: "/inventory/product",
  variants: "/inventory/variant",
  production: "/inventory/production",
  quarantineLots: "/inventory/quarantine-lot",
  stock: "/inventory/stock",
  stockBatches: "/inventory/stock-batch",
  openingStockImport: "/inventory/opening-stock-import",

  warehouses: "/warehouse/warehouse",
  stockTransfers: "/warehouse/stock-transfer",
  stockIssues: "/warehouse/stock-issue",

  customers: "/sales/customer",
  saleInvoices: "/sales/sale-invoice",
  quotations: "/sales/quotation",
  creditNotes: "/sales/credit-note",

  suppliers: "/purchase/supplier",
  purchaseInvoices: "/purchase/purchase-invoice",
  debitNotes: "/purchase/debit-note",

  countries: "/geo/countries",
  currencies: "/geo/currencies",

  users: "/user",
  roles: "/role",
  activeRoles: "/role/active",
};
export const SOCKET_URL = import.meta.env.VITE_APP_BASE_URL;
export const STORE_KEY = import.meta.env.VITE_APP_STORE_KEY;
export const FIREBASE_VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;
export const APP_VERSION = "1.0.2";

export const SESSION_ERROR =
  "Your session has expired. Please log in again to continue.";

