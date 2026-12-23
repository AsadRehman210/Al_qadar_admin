import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { IoCloseOutline } from "react-icons/io5";
import { PaginatedMultiSelectBox } from "components/PaginatedSelectBox";
import Error from "images/icons/error.png";
import { t as i18nT } from "i18next";

/**
 * MultiSelectDropdown-compatible wrapper (same `selected` array of
 * `{ _id | id, title }` items, `setSelected`, `name` / `register` / `errors`)
 * around the paginated multi-select: 50 options per page, server search,
 * next page on scroll. `loadOptions` comes from global/dropdownLoaders.js.
 */
export default function ApiMultiSelectDropdown({
  label,
  labelClass,
  loadOptions,
  selected = [],
  setSelected,
  placeholder,
  emptyMessage,
  errors,
  name,
  register,
  required,
  trigger,
  setValue,
  disabled,
  reloadKey,
}) {
  const { t } = useTranslation();
  const items = useMemo(() => (Array.isArray(selected) ? selected : []), [selected]);
  const keyOf = (item) => item?._id ?? item?.id;
  const formValue = items.map((item) => item?.title).join(",");

  useEffect(() => {
    if (setValue && trigger && name) {
      setValue(name, formValue);
      if (formValue) trigger(name);
    }
  }, [formValue, setValue, trigger, name]);

  // Not memoised: react-hook-form mutates `errors` in place, so a memo keyed
  // on it kept returning the first (empty) result and the message never showed.
  const errorMessage = (() => {
    if (!name) return null;
    const error = errors?.[name];
    return error?.message || (error ? t("this_field_is_required") : null);
  })();

  const selectedOptions = useMemo(
    () => items.map((item) => ({ ...item, value: keyOf(item), label: t(item?.title || "") })),
    [items, t],
  );

  const toItem = (opt) => ({ ...opt, _id: opt._id ?? opt.value, id: opt.value, title: opt.label });

  return (
    <div className="w-full relative">
      {label && (
        <label className={`text-sm font-medium text-linkText leading-6 mb-1 block ${labelClass || ""}`}>
          {t(label)} <span className="text-[#EC1212]">{required ? "*" : ""}</span>
        </label>
      )}

      {name && register && (
        <input
          value={formValue}
          {...register(name, {
            required: required ? (typeof required === "string" ? required : t("this_field_is_required")) : false,
          })}
          className="absolute pointer-events-none -z-10 inset-0 opacity-0"
          type="text"
          tabIndex={-1}
          aria-hidden="true"
        />
      )}

      <PaginatedMultiSelectBox
        id={name}
        loadOptions={loadOptions}
        selectedOptions={selectedOptions}
        onOptionsChange={(opts) => setSelected?.(opts.map(toItem))}
        placeholder={t(placeholder || "select_here")}
        emptyMessage={emptyMessage || t("no_option")}
        searchPlaceholder={t("search", { defaultValue: "Search..." })}
        loadingMessage={t("loading")}
        summaryLabel={(n) => `${n} ${t("selected", { defaultValue: "selected" })}`}
        disabled={disabled}
        reloadKey={reloadKey}
        triggerClassName={errorMessage ? "!border-red" : ""}
      />

      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {items.map((item) => (
            <span
              key={keyOf(item)}
              className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-xs text-slate-700 dark:text-white/80"
            >
              {t(item?.title || "")}
              {!disabled && (
                <IoCloseOutline
                  className="size-4 cursor-pointer"
                  onClick={() => setSelected?.(items.filter((x) => keyOf(x) !== keyOf(item)))}
                />
              )}
            </span>
          ))}
        </div>
      )}

      {errorMessage && (
        <p className="text-red text-xs flex items-center gap-2 mt-1 font-medium">
          <img src={Error} alt={i18nT("ui_error")} />
          {errorMessage}
        </p>
      )}
    </div>
  );
}
