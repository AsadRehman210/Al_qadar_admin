import { menuSections } from "global/constant";

// List page -> its Add page (only pages that have one).
const ADD_PAGES = {
  "/customers": "/customers/add",
  "/suppliers": "/suppliers/add",
  "/sales": "/sales/add",
  "/quotation": "/quotation/add",
  "/credit-notes": "/credit-notes/add",
  "/purchases": "/purchases/add",
  "/debit-notes": "/debit-notes/add",
  "/inventory/products": "/inventory/products/add",
  "/inventory/categories": "/inventory/categories/add",
  "/inventory/variants": "/inventory/variants/add",
  "/inventory/production": "/inventory/production/add",
  "/assets": "/assets/add",
  "/assets/purchases": "/assets/purchases/add",
  "/assets-categories": "/assets-categories/add",
  "/finance/coa": "/finance/coa/add",
  "/finance/expenses": "/finance/expenses/add",
  "/finance/income": "/finance/income/add",
  "/finance/bank-cash": "/finance/bank-cash/add",
  "/warehouse": "/warehouse/add",
  "/warehouse_transfers": "/warehouse_transfers/add",
  "/warehouse_issues": "/warehouse_issues/add",
  "/roles": "/roles/add",
  "/users": "/users/add",
  "/performance": "/performance/add",
  "/recruitment": "/recruitment/add",
  "/designations": "/designations/add",
  "/merchant-management": "/merchant-management/add",
  "/employees": "/employees/add",
  "/departments": "/departments/add",
  "/attendance": "/attendance/add",
  "/attendance-policy": "/attendance-policy/add",
  "/loans": "/loans/add",
  "/leave-management": "/leave-management/add",
  "/requests": "/requests/add",
  "/offboarding": "/offboarding/add",
  "/payroll-batch": "/payroll-batch/create",
  "/special-payments": "/special-payments/create",
  "/expenses": "/expenses/add"
};

const flatten = (items = []) => items.flatMap((item) => (item.children ? flatten(item.children) : [item]));

// What the empty state needs to know about the list page at `pathname`.
export const emptyPage = (pathname) => {
  const item = flatten(menuSections.flatMap((section) => section.items || [])).find((entry) => entry.href === pathname);
  if (!item) return null;
  const addPermission = String(item.role || "").split(",").find((key) => key.endsWith(".create"));
  return { nameKey: item.nameKey, addPath: addPermission ? ADD_PAGES[pathname] : undefined, addPermission };
};
