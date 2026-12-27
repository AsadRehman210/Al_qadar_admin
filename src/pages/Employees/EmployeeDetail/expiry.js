import dayjs from "dayjs";

/**
 * "expired", "soon" (within 60 days, the Compliance module's default window)
 * or null, for a date as the API returns it.
 */
export const expiryStateOf = (raw) => {
  if (!raw) return null;
  const left = dayjs(String(raw).slice(0, 10)).diff(dayjs().startOf("day"), "day");
  if (left < 0) return "expired";
  return left <= 60 ? "soon" : null;
};
