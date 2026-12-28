import { useState, useEffect, useCallback } from "react";
import { debounce } from "global/helper";
import Input from "components/Input";
import { AiOutlineSearch } from "react-icons/ai";
import { IoCloseOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";

const SearchInput = ({
  onSearch,
  debounceTime = 500,
  placeholder = "Search",
  initialValue = "",
  className = "",
  inputProps = {},
  label = "",
  prefixText = "",
  inputClass,
}) => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState(initialValue);

  // Create a debounced search function
  const debouncedSearch = useCallback(
    debounce((value) => {
      if (onSearch) onSearch(value);
    }, debounceTime),
    [onSearch, debounceTime]
  );

  // Same space logic as FormInput: trimStart + replace on change; trim (trailing) only on blur
  const formatValue = (value, isBlur = false) => {
    let v = value.trimStart().replace(/\s\s+/g, " ");
    if (isBlur) v = v.trim();
    return v;
  };

  const handleChange = (value) => {
    const formatted = formatValue(value, false);
    setInputValue(formatted);
    debouncedSearch(formatted);
  };

  // Follow external changes to initialValue (e.g. a list's "Reset" clearing
  // the search). Typing never fights this: the debounced search writes back the
  // same value the box already shows.
  useEffect(() => {
    setInputValue(initialValue || "");
  }, [initialValue]);

  return (
    <div className={`relative ${className}`}>
      <Input
        label={label}
        value={inputValue}
        onChange={handleChange}
        placeholder={placeholder}
        icon={AiOutlineSearch}
        prefixText={prefixText}
        iconClass="w-5 h-5 text-gray-400"
        {...inputProps}
        className={`${inputClass || ""} ${inputValue ? "ltr:!pr-9 rtl:!pl-9" : ""}`}
      />
      {inputValue && !inputProps.disabled && (
        <button
          type="button"
          onClick={() => handleChange("")}
          aria-label={t("clear_search")}
          title={t("clear_search")}
          className={`absolute ltr:right-2 rtl:left-2 flex h-6 w-6 items-center justify-center rounded-full text-gray-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white ${
            label ? "bottom-2" : "top-1/2 -translate-y-1/2"
          }`}
        >
          <IoCloseOutline className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export default SearchInput;
