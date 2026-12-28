/**
 * Today's calendar date as "YYYY-MM-DD" in the user's own timezone.
 * `new Date().toISOString()` is UTC, so east of UTC it gives yesterday's
 * date for the first hours of the day (e.g. before 05:00 in Pakistan) —
 * wrong default, and a `max` that blocks picking today.
 */
export const localTodayIso = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/**
 * The calendar day of a picked Date as "YYYY-MM-DD", in the user's own
 * timezone (`toISOString()` would give the day before, east of UTC).
 */
export const toLocalIsoDate = (d) => {
  if (!d) return undefined;
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
