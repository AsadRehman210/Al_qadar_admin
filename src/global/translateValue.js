import i18n from "i18next";

/**
 * Translates a value that the API returns in English (status, type, gender…)
 * for display only. Unknown values are shown as they are.
 */
export const tv = (value) => {
  if (typeof value !== "string" || !value) return value;
  const key = value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return key ? i18n.t(`val.${key}`, { defaultValue: value }) : value;
};

/** A date written with the month's name ("October 2026") in the language on screen. */
export const monthText = (date, options = { month: "long", year: "numeric" }) => {
  const lng = i18n.language === "ar" || i18n.language === "ur" ? `${i18n.language}-u-nu-latn-ca-gregory` : "en";
  return new Intl.DateTimeFormat(lng, options).format(new Date(date));
};
