import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";

/**
 * Loader factories for API-backed dropdowns (ApiSelectDropdown /
 * PaginatedSelectBox). Each returns `({ page, size, search }) => Promise<{
 * options, hasNextPage }>`: one page (50 by default) of the list endpoint,
 * filtered on the server by `search`.
 *
 * `extra` adds fixed query params (e.g. `{ status: "active" }`) and may be a
 * function so it is read at call time (e.g. the currently picked department).
 * `map` turns one API row into `{ value, label, ...extras }`; return null to
 * drop a row.
 */
export const makeLoader = (url, map, extra) => async ({ page, size, search }) => {
  const params = typeof extra === "function" ? extra() : extra;
  if (params === false) return { options: [], hasNextPage: false };
  const query = buildQuery({ page, limit: size, search, ...(params || {}) });
  const res = await erpGet(`${url}?${query}`);
  if (!res?.success) return { options: [], hasNextPage: false };
  return {
    options: (res.result || []).map(map).filter(Boolean),
    hasNextPage: page < (res.total_pages || 0),
  };
};

/**
 * Prepends an "All …" option (value "all") to page 1 of a loader when nothing is
 * searched, so a list filter can be switched back to "all" from the dropdown.
 */
export const withAllOption = (loader, label) => async (args) => {
  const res = await loader(args);
  if (args?.page === 1 && !args?.search) return { ...res, options: [{ value: "all", label }, ...res.options] };
  return res;
};

export const employeeName = (e) => `${e?.first_name || ""} ${e?.last_name || ""}`.trim();

export const employeeOption = (e) => ({
  value: e.id,
  label: `${employeeName(e) || e.employeeCode || e.id}${e.employeeCode ? ` (${e.employeeCode})` : ""}`,
  employee: e,
});

export const loadEmployees = (extra) => makeLoader(erpUrls.employees, employeeOption, extra);

export const loadDepartments = (extra) =>
  makeLoader(erpUrls.departments, (d) => departmentOption(d), extra);

export const loadDesignations = (extra) => makeLoader(erpUrls.designations, (d) => designationOption(d), extra);

/** One employee as an option (e.g. to pre-select the logged-in employee). */
export const fetchEmployeeOption = async (id) => {
  if (!id) return null;
  const res = await erpGet(`${erpUrls.employees}/${id}`);
  return res?.success && res.result ? employeeOption(res.result) : null;
};

/** ApiSelectDropdown `selected` shape for an option built by these loaders. */
export const toSelected = (opt) => (opt ? { ...opt, id: opt.value, title: opt.label } : null);

export const loadLeaveTypes = (extra = { status: "Active" }) =>
  makeLoader(erpUrls.leaveTypes, (x) => leaveTypeOption(x), extra);

/** First option a loader returns (for "pre-select the first one" defaults). */
export const fetchFirstOption = async (loader) => {
  const { options } = await loader({ page: 1, size: 1, search: "" });
  return toSelected(options?.[0] || null);
};

/** `resolveOption` for ApiSelectDropdown: GET `${url}/${id}` → option. */
export const byId = (url, map) => async (id) => {
  if (!id) return null;
  const res = await erpGet(`${url}/${id}`);
  return res?.success && res.result ? map(res.result) : null;
};

export const departmentOption = (d) => ({ value: d.id, label: d.name, department: d });
export const leaveTypeOption = (x) => ({ ...x, value: x.id, label: x.name });
export const departmentById = byId(erpUrls.departments, departmentOption);
export const leaveTypeById = byId(erpUrls.leaveTypes, leaveTypeOption);

/** How many employees match `params` — the list API's total_records. */
export const countEmployees = async (params = {}) => {
  const res = await erpGet(`${erpUrls.employees}?${buildQuery({ page: 1, limit: 1, ...params })}`);
  return res?.success ? Number(res.total_records) || 0 : 0;
};
export const employeeById = byId(erpUrls.employees, employeeOption);

export const loadActiveRoles = () =>
  makeLoader(erpUrls.activeRoles, (r) => ({ value: r.id, label: r.role_name, role: r }));

export const designationOption = (d) => ({
  value: d.id,
  label: d.title || d.name,
  overtimeRate: d.overtimeRate,
  departmentId: d.departmentId,
  designation: d,
});
export const designationById = byId(erpUrls.designations, designationOption);

export const assetCategoryOption = (c) => ({
  value: c.id,
  label: c.code ? `${c.code} — ${c.name}` : c.name,
  category: c,
});
export const loadAssetCategories = (extra) => makeLoader(erpUrls.assetCategories, (c) => assetCategoryOption(c), extra);
export const assetCategoryById = byId(erpUrls.assetCategories, assetCategoryOption);
export const loadAssetLocations = () => makeLoader(`${erpUrls.assets}/locations`, (loc) => ({ value: loc, label: loc }));

// Chart of accounts: "CODE — Name". `extra` may narrow by type ("Expense",
// "Revenue,Expense"), status, rootOnly, excludeId.
export const coaOption = (a) => ({ value: a.id, label: `${a.code} — ${a.name}`, account: a });
export const loadCoaAccounts = (extra) => makeLoader(erpUrls.chartOfAccounts, coaOption, extra);
export const coaById = byId(erpUrls.chartOfAccounts, coaOption);

// Bank / cash accounts: "Name (CUR)".
export const bankAccountOption = (a) => ({
  value: a.id,
  label: a.currency ? `${a.name} (${a.currency})` : a.name,
  chartAccountId: a.chartAccountId,
  bankAccount: a,
});
export const loadBankAccounts = (extra) => makeLoader(erpUrls.bankAccounts, bankAccountOption, extra);
export const bankAccountById = byId(erpUrls.bankAccounts, bankAccountOption);

// Warehouses: "CODE — Name".
export const warehouseOption = (w) => ({
  value: w.id,
  label: `${w.code ? `${w.code} — ` : ""}${w.name}`,
  warehouse: w,
});
export const loadWarehouses = (extra) => makeLoader(erpUrls.warehouses, warehouseOption, extra);
export const warehouseById = byId(erpUrls.warehouses, warehouseOption);

/**
 * Loader whose options carry the whole record (spread), so pages that used
 * `{ ...record, title }` off the old redux dropdown lists keep their fields.
 */
export const recordLoader = (url, labelOf, extra) =>
  makeLoader(url, (r) => ({ ...r, value: r.id, label: labelOf(r) }), extra);
export const recordById = (url, labelOf) => byId(url, (r) => ({ ...r, value: r.id, label: labelOf(r) }));
export const supplierById = recordById(erpUrls.suppliers, (s) => s.name);

// -- Country / City (/geo, static reference data served by the backend) ------
// Both use the country/city *name* as the label; a country's value is its ISO
// code (what the cities endpoint needs), a city's value is its name.
const geoOption = (c) => ({ value: c.id, label: c.name });
export const loadCountries = () => makeLoader(erpUrls.countries, geoOption);
export const loadCities = (countryCode) =>
  countryCode
    ? makeLoader(`${erpUrls.countries}/${encodeURIComponent(countryCode)}/cities`, geoOption)
    : async () => ({ options: [], hasNextPage: false });
/** Saved country name -> its option ({ value: ISO code, label }), or null. */
export const findCountryByName = async (name) => {
  const needle = String(name || "").trim().toLowerCase();
  if (!needle) return null;
  const { options } = await loadCountries()({ page: 1, size: 20, search: name.trim() });
  return options.find((o) => o.label.toLowerCase() === needle) || null;
};
