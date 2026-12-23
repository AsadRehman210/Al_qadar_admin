import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import translationEN from "./locales/en.json";
import translationAR from "./locales/ar.json";
import translationUR from "./locales/ur.json";
import customersEN from "./locales/en/customers.json";
import customersAR from "./locales/ar/customers.json";
import customersUR from "./locales/ur/customers.json";
import assetSelectionEN from "./locales/en/assetSelection.json";
import assetSelectionAR from "./locales/ar/assetSelection.json";
import assetSelectionUR from "./locales/ur/assetSelection.json";
import documentsEN from "./locales/en/documents.json";
import documentsAR from "./locales/ar/documents.json";
import documentsUR from "./locales/ur/documents.json";
import dashboardEN from "./locales/en/dashboard.json";
import dashboardAR from "./locales/ar/dashboard.json";
import dashboardUR from "./locales/ur/dashboard.json";
import employeesEN from "./locales/en/employees.json";
import employeesAR from "./locales/ar/employees.json";
import employeesUR from "./locales/ur/employees.json";
import attendanceEN from "./locales/en/attendance.json";
import attendanceAR from "./locales/ar/attendance.json";
import attendanceUR from "./locales/ur/attendance.json";
import salaryEN from "./locales/en/salary.json";
import salaryAR from "./locales/ar/salary.json";
import salaryUR from "./locales/ur/salary.json";
import loansEN from "./locales/en/loans.json";
import loansAR from "./locales/ar/loans.json";
import loansUR from "./locales/ur/loans.json";
import expensesEN from "./locales/en/expenses.json";
import expensesAR from "./locales/ar/expenses.json";
import expensesUR from "./locales/ur/expenses.json";
import suppliersEN from "./locales/en/suppliers.json";
import suppliersAR from "./locales/ar/suppliers.json";
import suppliersUR from "./locales/ur/suppliers.json";
import salesEN from "./locales/en/sales.json";
import salesAR from "./locales/ar/sales.json";
import salesUR from "./locales/ur/sales.json";
import purchaseEN from "./locales/en/purchase.json";
import purchaseAR from "./locales/ar/purchase.json";
import purchaseUR from "./locales/ur/purchase.json";
import departmentEN from "./locales/en/department.json";
import departmentAR from "./locales/ar/department.json";
import departmentUR from "./locales/ur/department.json";
import productEN from "./locales/en/product.json";
import productAR from "./locales/ar/product.json";
import productUR from "./locales/ur/product.json";
import productionEN from "./locales/en/production.json";
import productionAR from "./locales/ar/production.json";
import productionUR from "./locales/ur/production.json";
import assetEN from "./locales/en/asset.json";
import assetAR from "./locales/ar/asset.json";
import assetUR from "./locales/ur/asset.json";
import financeEN from "./locales/en/finance.json";
import financeAR from "./locales/ar/finance.json";
import financeUR from "./locales/ur/finance.json";
import leaveEN from "./locales/en/leave.json";
import leaveAR from "./locales/ar/leave.json";
import leaveUR from "./locales/ur/leave.json";
import payrollBatchEN from "./locales/en/payrollBatch.json";
import payrollBatchAR from "./locales/ar/payrollBatch.json";
import payrollBatchUR from "./locales/ur/payrollBatch.json";
import providentFundEN from "./locales/en/providentFund.json";
import providentFundAR from "./locales/ar/providentFund.json";
import providentFundUR from "./locales/ur/providentFund.json";
import designationEN from "./locales/en/designation.json";
import designationAR from "./locales/ar/designation.json";
import designationUR from "./locales/ur/designation.json";
import adminEN from "./locales/en/admin.json";
import adminAR from "./locales/ar/admin.json";
import adminUR from "./locales/ur/admin.json";
import merchantEN from "./locales/en/merchant.json";
import merchantAR from "./locales/ar/merchant.json";
import merchantUR from "./locales/ur/merchant.json";
import warehouseEN from "./locales/en/warehouse.json";
import warehouseAR from "./locales/ar/warehouse.json";
import warehouseUR from "./locales/ur/warehouse.json";
import requestsEN from "./locales/en/requests.json";
import requestsAR from "./locales/ar/requests.json";
import requestsUR from "./locales/ur/requests.json";
import hrhubEN from "./locales/en/hrhub.json";
import hrhubAR from "./locales/ar/hrhub.json";
import hrhubUR from "./locales/ur/hrhub.json";
import offboardingEN from "./locales/en/offboarding.json";
import offboardingAR from "./locales/ar/offboarding.json";
import offboardingUR from "./locales/ur/offboarding.json";
import orgHrEN from "./locales/en/orgHr.json";
import orgHrAR from "./locales/ar/orgHr.json";
import orgHrUR from "./locales/ur/orgHr.json";
import performanceEN from "./locales/en/performance.json";
import performanceAR from "./locales/ar/performance.json";
import performanceUR from "./locales/ur/performance.json";
import recruitmentEN from "./locales/en/recruitment.json";
import recruitmentAR from "./locales/ar/recruitment.json";
import recruitmentUR from "./locales/ur/recruitment.json";
import reportsEN from "./locales/en/reports.json";
import reportsAR from "./locales/ar/reports.json";
import reportsUR from "./locales/ur/reports.json";

const resources = {
  en: {
    translation: translationEN,
    customers: customersEN,
    assetSelection: assetSelectionEN,
    documents: documentsEN,
    dashboard: dashboardEN,
    reports: reportsEN,
    employees: employeesEN,
    attendance: attendanceEN,
    salary: salaryEN,
    loans: loansEN,
    expenses: expensesEN,
    suppliers: suppliersEN,
    sales: salesEN,
    purchase: purchaseEN,
    department: departmentEN,
    product: productEN,
    production: productionEN,
    asset: assetEN,
    finance: financeEN,
    leave: leaveEN,
    payroll: payrollBatchEN,
    pf: providentFundEN,
    designation: designationEN,
    admin: adminEN,
    merchant: merchantEN,
    warehouse: warehouseEN,
    requests: requestsEN,
    hrhub: hrhubEN,
    offboarding: offboardingEN,
    orgHr: orgHrEN,
    performance: performanceEN,
    recruitment: recruitmentEN,
  },
  ar: {
    translation: translationAR,
    customers: customersAR,
    assetSelection: assetSelectionAR,
    documents: documentsAR,
    dashboard: dashboardAR,
    reports: reportsAR,
    employees: employeesAR,
    attendance: attendanceAR,
    salary: salaryAR,
    loans: loansAR,
    expenses: expensesAR,
    suppliers: suppliersAR,
    sales: salesAR,
    purchase: purchaseAR,
    department: departmentAR,
    product: productAR,
    production: productionAR,
    asset: assetAR,
    finance: financeAR,
    leave: leaveAR,
    payroll: payrollBatchAR,
    pf: providentFundAR,
    designation: designationAR,
    admin: adminAR,
    merchant: merchantAR,
    warehouse: warehouseAR,
    requests: requestsAR,
    hrhub: hrhubAR,
    offboarding: offboardingAR,
    orgHr: orgHrAR,
    performance: performanceAR,
    recruitment: recruitmentAR,
  },
  ur: {
    translation: translationUR,
    customers: customersUR,
    assetSelection: assetSelectionUR,
    documents: documentsUR,
    dashboard: dashboardUR,
    reports: reportsUR,
    employees: employeesUR,
    attendance: attendanceUR,
    salary: salaryUR,
    loans: loansUR,
    expenses: expensesUR,
    suppliers: suppliersUR,
    sales: salesUR,
    purchase: purchaseUR,
    department: departmentUR,
    product: productUR,
    production: productionUR,
    asset: assetUR,
    finance: financeUR,
    leave: leaveUR,
    payroll: payrollBatchUR,
    pf: providentFundUR,
    designation: designationUR,
    admin: adminUR,
    merchant: merchantUR,
    warehouse: warehouseUR,
    requests: requestsUR,
    hrhub: hrhubUR,
    offboarding: offboardingUR,
    orgHr: orgHrUR,
    performance: performanceUR,
    recruitment: recruitmentUR,
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  ns: [
    "translation",
    "customers",
    "assetSelection",
    "documents",
    "dashboard",
    "reports",
    "employees",
    "attendance",
    "salary",
    "loans",
    "expenses",
    "suppliers",
    "sales",
    "purchase",
    "department",
    "product",
    "production",
    "asset",
    "finance",
    "leave",
    "payroll",
    "pf",
    "designation",
    "admin",
    "merchant",
    "warehouse",
    "requests",
    "hrhub",
    "offboarding",
    "orgHr",
    "performance",
    "recruitment",
  ],
  defaultNS: "translation",
  interpolation: { escapeValue: false },
  transSupportBasicHtmlNodes: true,
});

// Arabic and Urdu are right-to-left; keep <body dir> and <html lang> in step.
export const RTL_LANGUAGES = ["ar", "ur"];
i18n.on("languageChanged", (lng) => {
  document.documentElement.lang = lng;
  if (document.body) document.body.dir = i18n.dir(lng);
});

export default i18n;
