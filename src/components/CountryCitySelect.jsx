import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import PaginatedSelectBox from "components/PaginatedSelectBox";
import { loadCountries, loadCities, findCountryByName } from "global/dropdownLoaders";

/**
 * Country -> City pair for forms that store plain names (`country`, `city`).
 * Both lists come from the backend's paginated /geo API: 50 per page, more on
 * scroll, searched on the server.
 *
 * Only names are stored, so the saved country name is looked up once to get
 * its ISO code (the cities endpoint needs it). Picking a new country clears
 * the city. If an old saved country no longer matches any country, its text
 * still shows and the city stays locked until a country is picked again.
 *
 * Renders two grid cells (a fragment), so it drops straight into a form grid.
 * `onChange({ country, city })` always sends both names.
 * `boxLabel` uses the select's own label (same look as the other selects in
 * a react-hook-form page); `ns` is the i18n namespace for the placeholders.
 */
export default function CountryCitySelect({
  country,
  city,
  onChange,
  disabled,
  countryLabel,
  cityLabel,
  required,
  labelClass = "text-sm font-medium text-slate-700 dark:text-white/70 mb-1.5 block",
  wrapperClass,
  countryError,
  cityError,
  triggerClassName,
  boxLabel = false,
  ns = "customers",
}) {
  const { t } = useTranslation();
  const [countryCode, setCountryCode] = useState(null);
  // The option the user just picked, so the name -> code lookup is skipped for it.
  const picked = useRef(null);

  useEffect(() => {
    if (!country) {
      setCountryCode(null);
      return undefined;
    }
    if (picked.current?.label === country) {
      setCountryCode(picked.current.value);
      return undefined;
    }
    let cancelled = false;
    findCountryByName(country).then((opt) => {
      if (!cancelled) setCountryCode(opt?.value ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [country]);

  const countryLoader = useMemo(() => loadCountries(), []);
  const cityLoader = useMemo(() => loadCities(countryCode), [countryCode]);

  const handleCountry = (opt) => {
    picked.current = opt || null;
    setCountryCode(opt?.value ?? null);
    onChange?.({ country: opt?.label || "", city: "" });
  };
  const handleCity = (opt) => onChange?.({ country: country || "", city: opt?.label || "" });

  const countryLabelText = countryLabel || t(`${ns}:country`, { defaultValue: "Country" });
  const cityLabelText = cityLabel || t(`${ns}:city`, { defaultValue: "City" });
  const star = required ? <span className="text-red-500"> *</span> : null;
  const err = (msg) => (msg ? <p className="text-xs text-red-500 mt-1">{msg}</p> : null);

  return (
    <>
      <div className={wrapperClass}>
        {!boxLabel && (
          <label className={labelClass}>
            {countryLabelText}
            {star}
          </label>
        )}
        <PaginatedSelectBox
          label={boxLabel ? countryLabelText : undefined}
          required={boxLabel && required}
          loadOptions={countryLoader}
          value={country ? countryCode || country : null}
          selectedOption={country ? { value: countryCode || country, label: country } : null}
          onOptionChange={handleCountry}
          triggerClassName={triggerClassName}
          disabled={disabled}
          placeholder={t(`${ns}:select_country`, { defaultValue: "Select country" })}
        />
        {err(countryError)}
      </div>
      <div className={wrapperClass}>
        {!boxLabel && (
          <label className={labelClass}>
            {cityLabelText}
            {star}
          </label>
        )}
        <PaginatedSelectBox
          label={boxLabel ? cityLabelText : undefined}
          required={boxLabel && required}
          key={countryCode || "none"}
          loadOptions={cityLoader}
          value={city || null}
          selectedOption={city ? { value: city, label: city } : null}
          onOptionChange={handleCity}
          triggerClassName={triggerClassName}
          disabled={disabled || !countryCode}
          placeholder={
            countryCode
              ? t(`${ns}:select_city`, { defaultValue: "Select city" })
              : t(`${ns}:select_country_first`, { defaultValue: "Select a country first" })
          }
        />
        {err(cityError)}
      </div>
    </>
  );
}
