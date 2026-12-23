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
