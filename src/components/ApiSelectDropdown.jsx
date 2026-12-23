import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import PaginatedSelectBox from "components/PaginatedSelectBox";
import Error from "images/icons/error.png";
import { t as i18nT } from "i18next";

/**
 * SelectDropdown-compatible wrapper around PaginatedSelectBox for dropdowns
 * whose options come from an API: options are fetched 50 at a time, searched
 * on the server, and the next page loads when the list is scrolled down.
 *
 * Same props as SelectDropdown (`selected` / `setSelected` with `{ id, title }`
 * objects, `name` + `register` / `setValue` / `trigger` / `errors`,
 * `required`, `valueKey`, `hideClear`, ...) except `data` is replaced by
 * `loadOptions` — build one with the helpers in global/dropdownLoaders.js.
 *
 * Every field an option was built with (see the loader's mapper) is kept on
 * the object handed to `setSelected`, so callers can still read extras such
 * as `departmentId` off the selection.
 *
 * `resolveOption(id)` (optional) fetches the label when `selected` carries
 * only an id — e.g. a list filter restored from the URL/session after
 * navigating back.
 */
export default function ApiSelectDropdown({
  label,
  labelClass,
  loadOptions,
  selected,
  setSelected,
  placeholder,
  emptyMessage,
  errors,
  name,
  register,
  required,
  trigger,
  setValue,
  valueKey,
  disabled,
  hideClear,
  classes,
  reloadKey,
  searchable = true,
  resolveOption,
}) {
  const { t } = useTranslation();
  const formValue = valueKey ? selected?.[valueKey] : selected?.title;

  // Same as SelectDropdown: keyed off the primitive so a freshly re-derived
  // `selected` object every render can't loop setValue → re-render.
  useEffect(() => {
    if (formValue != null && formValue !== "" && setValue && trigger && name) {
      setValue(name, formValue);
      trigger(name);
    }
  }, [formValue, setValue, trigger, name]);

  // Not memoised: react-hook-form mutates `errors` in place, so a memo keyed
  // on it kept returning the first (empty) result and the message never showed.
  const errorMessage = (() => {
    if (!name) return null;
    let error = errors;
    for (const part of name.split(/[[\].]+/).filter(Boolean)) {
      error = error?.[part];
      if (!error) break;
    }
    return error?.message || (error ? t("this_field_is_required") : null);
  })();

  const hasSelection = selected && selected.id !== undefined && selected.id !== null && selected.id !== "";

  // Label for an id-only selection, fetched once per id.
  const [resolved, setResolved] = useState(null);
  const needsLabel = hasSelection && !selected.title && Boolean(resolveOption);
  const selectedId = hasSelection ? selected.id : null;
  const alreadyResolved = resolved?.id === selectedId;
  useEffect(() => {
    if (!needsLabel || alreadyResolved) return;
    let alive = true;
    Promise.resolve(resolveOption(selectedId))
      .then((opt) => alive && setResolved(opt ? { id: selectedId, label: opt.label } : null))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsLabel, selectedId]);

  const selectedLabel = selected?.title || (resolved?.id === selectedId ? resolved.label : "");
  const selectedOption = hasSelection ? { value: selected.id, label: t(selectedLabel || "") } : null;

  const handleOptionChange = (opt) => {
    if (!opt) {
      setSelected?.({});
      if (name && setValue) setValue(name, "");
      return;
    }
    // Remember the picked label so an id-only `selected` needs no re-fetch.
    setResolved({ id: opt.value, label: opt.label });
    setSelected?.({ ...opt, id: opt.value, title: opt.label });
    // Validate right away so a "required" error from an earlier submit clears
    // even when the picked value equals the one already in the form.
    if (name && setValue) {
      setValue(name, valueKey ? opt.value : opt.label, { shouldValidate: true });
    }
  };

  return (
    <div className="w-full relative">
      {label && (
        <label className={`text-sm font-medium text-linkText leading-6 mb-1 block ${labelClass || ""}`}>
          {t(label)} <span className="text-[#EC1212]">{required ? "*" : ""}</span>
        </label>
      )}

      {name && register && (
        <input
          value={formValue ?? ""}
          {...register(name, {
            required: required
              ? typeof required === "string"
                ? required
                : t("this_field_is_required")
              : false,
          })}
          className="absolute pointer-events-none -z-10 inset-0 opacity-0"
          type="text"
          tabIndex={-1}
          aria-hidden="true"
        />
      )}

      <PaginatedSelectBox
        id={name}
        loadOptions={loadOptions}
        value={hasSelection ? selected.id : null}
        selectedOption={selectedOption}
        onOptionChange={handleOptionChange}
        placeholder={t(placeholder || "select_here")}
        emptyMessage={emptyMessage || t("no_option")}
        searchPlaceholder={t("search", { defaultValue: "Search..." })}
        loadingMessage={t("loading")}
        disabled={disabled}
        clearable={!hideClear}
        searchable={searchable}
        reloadKey={reloadKey}
        triggerClassName={`${classes || ""} ${errorMessage ? "!border-red" : ""}`}
      />

      {errorMessage && (
        <p className="text-red text-xs flex items-center gap-2 mt-1 font-medium">
          <img src={Error} alt={i18nT("ui_error")} />
          {errorMessage}
        </p>
      )}
    </div>
  );
}
