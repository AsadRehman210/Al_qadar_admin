// Fiscal year helpers — the tenant's start month comes from Settings →
// Financial (session: userData.tenant.fiscalYearStartMonth, 1 = January).

export const fiscalStartMonthOf = (userData) => {
  const m = Number(userData?.tenant?.fiscalYearStartMonth || 1);
  return m >= 1 && m <= 12 ? m : 1;
};

/** Start year of the fiscal year that contains `isoDate` (YYYY-MM-DD or YYYY-MM). */
export const fiscalStartYear = (isoDate, startMonth) => {
  const y = Number(String(isoDate).slice(0, 4));
  const m = Number(String(isoDate).slice(5, 7));
  return m >= startMonth ? y : y - 1;
};

export const fiscalYearStartDate = (isoDate, startMonth) =>
  `${fiscalStartYear(isoDate, startMonth)}-${String(startMonth).padStart(2, "0")}-01`;

/** "2026" for a calendar year, "2026-27" when the year starts mid-year. */
export const fiscalYearLabel = (startYear, startMonth) =>
  startMonth === 1 ? String(startYear) : `${startYear}-${String(Number(startYear) + 1).slice(2)}`;

/** Month labels in fiscal order. */
export const rotateMonths = (labels, startMonth) => [...labels.slice(startMonth - 1), ...labels.slice(0, startMonth - 1)];

/** { from, to, label } of the fiscal year containing `isoDate` — same rule as the backend. */
export const fiscalYearRange = (isoDate, startMonth) => {
  const y = fiscalStartYear(isoDate, startMonth);
  const from = `${y}-${String(startMonth).padStart(2, "0")}-01`;
  const end = new Date(Date.UTC(y + 1, startMonth - 1, 0)); // day before the next start
  return { from, to: end.toISOString().slice(0, 10), label: fiscalYearLabel(y, startMonth) };
};
