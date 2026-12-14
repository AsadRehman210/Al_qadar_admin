"use client";

/**
 * Paginated + searchable single select.
 *
 * Ported from Tracking-IoT-Platform-frontend
 * (components/ui/paginated-single-select-box.tsx, latest version with the
 * portal dropdown) and restyled to match this app's SelectDropdown. Fixes
 * applied on top of the original:
 *  - a ref-based in-flight guard, so a burst of scroll events near the bottom
 *    can't fire the same "next page" request twice (state updates lag behind
 *    scroll events);
 *  - the list scrolls back to the top when a new search replaces the results;
 *  - if a page doesn't fill the menu (e.g. de-duplicated rows) and more pages
 *    exist, the next page is fetched automatically — otherwise there would be
 *    no scrollbar to trigger it;
 *  - `reloadKey` (e.g. the parent's id for dependent dropdowns such as
 *    designations-of-a-department) drops the cached options and reloads page
 *    1 if the menu is open; `loadOptions` is always read from a ref, so an
 *    inline loader can't cause a reload loop;
 *  - the trigger can always be clicked closed (the original locked it while a
 *    page was loading);
 *  - the portal re-positioning ignores scroll events from inside the menu
 *    itself (it re-rendered on every scroll tick of the option list);
 *  - the trigger shows `selectedOption.label` even before any page is loaded.
 *
 * Contract: `loadOptions({ page, size, search })` →
 *   `{ options: [{ value, label, ...anything }], hasNextPage? , totalPages? }`.
 */

import { cn } from "@/lib/utils";
import { useTranslations } from "@/utils/locales/LanguageContext";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SelectOption } from "./multi-select-box";

export interface PaginatedSelectOption extends SelectOption {
  raw?: unknown;
  [key: string]: unknown;
}

export interface PaginatedSelectLoadParams {
  page: number;
  size: number;
  search: string;
}

export interface PaginatedSelectLoadResult {
  options: PaginatedSelectOption[];
  hasNextPage?: boolean;
  totalPages?: number;
}

export interface PaginatedSingleSelectBoxProps {
  value?: string | number | null;
  onChange?: (value: string | number | null) => void;
  onValueChange?: (value: string | number | null) => void;
  onOptionChange?: (option: PaginatedSelectOption | null) => void;
  loadOptions: (params: PaginatedSelectLoadParams) => Promise<PaginatedSelectLoadResult>;
  selectedOption?: PaginatedSelectOption | null;
  placeholder?: string;
  label?: string;
  helperText?: string;
  errorMessage?: string;
  required?: boolean;
  className?: string;
  triggerClassName?: string;
  valueType?: "string" | "number";
  clearable?: boolean;
  searchable?: boolean;
  size?: "sm" | "md" | "lg";
  emptyMessage?: string;
  disabled?: boolean;
  pageSize?: number;
  searchDebounceMs?: number;
  searchPlaceholder?: string;
  loadingMessage?: string;
  loadingMoreMessage?: string;
  menuHeight?: number | string;
  portalDropdown?: boolean;
  onBlur?: () => void;
  onFocus?: () => void;
  /** QA automation hook for the combobox trigger. */
  testId?: string;
  /** id put on the trigger (lets a <label htmlFor> / error anchor point at it). */
  id?: string;
  /** Change it to drop cached options (dependent dropdowns). */
  reloadKey?: unknown;
  /**
   * Multi-select mode (logic from Tracking's paginated-multi-select-box):
   * picking toggles an option and keeps the menu open; the selection is
   * `selectedOptions` and changes come through `onOptionsChange`.
   */
  multiple?: boolean;
  selectedOptions?: PaginatedSelectOption[];
  onOptionsChange?: (options: PaginatedSelectOption[]) => void;
  summaryLabel?: (count: number) => string;
  maxSelection?: number;
  onMaxSelection?: () => void;
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  const isFirstEffect = useRef(true);

  useEffect(() => {
    // Skip the mount tick — state already matches `value`.
    if (isFirstEffect.current) {
      isFirstEffect.current = false;
      return;
    }
    const timeoutId = window.setTimeout(() => setDebouncedValue(value), delayMs);
    return () => window.clearTimeout(timeoutId);
  }, [value, delayMs]);

  return debouncedValue;
}

function useDropdownPosition(triggerRef: React.RefObject<HTMLElement | null>, isOpen: boolean) {
  const [position, setPosition] = useState<"bottom" | "top">("bottom");

  useEffect(() => {
    if (!isOpen || !triggerRef.current) return;

    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const dropdownHeight = 280;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setPosition(spaceBelow < dropdownHeight && spaceAbove > spaceBelow ? "top" : "bottom");
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen, triggerRef]);

  return position;
}

type PortalDropdownLayout = {
  side: "top" | "bottom";
  style: React.CSSProperties;
  maxHeight: number;
};

function usePortalDropdownLayout(
  triggerRef: React.RefObject<HTMLElement | null>,
  dropdownRef: React.RefObject<HTMLElement | null>,
  isOpen: boolean,
  maxMenuHeight: number,
) {
  const [layout, setLayout] = useState<PortalDropdownLayout | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setLayout(null);
      return;
    }

    const updateLayout = (event?: Event) => {
      // Scrolling the option list itself doesn't move the trigger.
      if (event && event.target instanceof Node && dropdownRef.current?.contains(event.target)) return;
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const viewportPadding = 8;
      const gap = 4;
      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
      const spaceAbove = rect.top - viewportPadding;
      const side = spaceBelow < Math.min(maxMenuHeight, 280) && spaceAbove > spaceBelow ? "top" : "bottom";
      const availableHeight = side === "top" ? spaceAbove : spaceBelow;
      const dropdownMaxHeight = Math.max(72, Math.min(maxMenuHeight, availableHeight - gap));
      const width = Math.min(rect.width, window.innerWidth - viewportPadding * 2);
      const left = Math.min(Math.max(rect.left, viewportPadding), window.innerWidth - viewportPadding - width);

      setLayout({
        side,
        maxHeight: dropdownMaxHeight,
        style: {
          position: "fixed",
          ...(side === "bottom" ? { top: rect.bottom + gap } : { bottom: window.innerHeight - rect.top + gap }),
          left,
          width,
        },
      });
    };

    updateLayout();
    window.addEventListener("scroll", updateLayout, true);
    window.addEventListener("resize", updateLayout);
    return () => {
      window.removeEventListener("scroll", updateLayout, true);
      window.removeEventListener("resize", updateLayout);
    };
  }, [isOpen, maxMenuHeight, triggerRef, dropdownRef]);

  return layout;
}

function useClickOutside(refs: React.RefObject<HTMLElement | null>[], callback: () => void, isActive: boolean) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!isActive) return;

    const handleClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (!refs.some((ref) => ref.current?.contains(target))) callbackRef.current();
    };

    const timeoutId = window.setTimeout(() => {
      document.addEventListener("mousedown", handleClick, true);
      document.addEventListener("touchstart", handleClick, true);
    }, 100);

    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClick, true);
      document.removeEventListener("touchstart", handleClick, true);
    };
  }, [refs, isActive]);
}

function getOptionKey(value: string | number | null | undefined, valueType: "string" | "number") {
  if (value === null || value === undefined || value === "") return "";
  return valueType === "number" ? String(Number(value)) : String(value);
}

function mergeOptions(
  existing: PaginatedSelectOption[],
  incoming: PaginatedSelectOption[],
  valueType: "string" | "number",
) {
  const seen = new Set(existing.map((option) => getOptionKey(option.value, valueType)));
  const next = [...existing];
  incoming.forEach((option) => {
    const key = getOptionKey(option.value, valueType);
    if (!key || seen.has(key)) return;
    seen.add(key);
    next.push(option);
  });
  return next;
}

export function PaginatedSingleSelectBox({
  value,
  onChange,
  onValueChange,
  onOptionChange,
  loadOptions,
  selectedOption: externalSelectedOption,
  placeholder = "Select an option",
  label,
  helperText,
  errorMessage,
  required = false,
  className,
  triggerClassName,
  valueType = "string",
  clearable = true,
  searchable = true,
  size = "md",
  emptyMessage,
  disabled = false,
  pageSize = 50,
  searchDebounceMs = 500,
  searchPlaceholder,
  loadingMessage,
  loadingMoreMessage,
  menuHeight = 280,
  portalDropdown = true,
  onBlur,
  onFocus,
  testId,
  id,
  reloadKey,
  multiple = false,
  selectedOptions: externalSelectedOptions,
  onOptionsChange,
  summaryLabel,
  maxSelection,
  onMaxSelection,
}: PaginatedSingleSelectBoxProps) {
  const tForm = useTranslations("form");
  const tLoading = useTranslations("loading");
  const emit = onChange ?? onValueChange;
  const emitRef = useRef(emit);
  const loadOptionsRef = useRef(loadOptions);
  const valueTypeRef = useRef(valueType);
  const requestIdRef = useRef(0);
  const inFlightRef = useRef(false);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [options, setOptions] = useState<PaginatedSelectOption[]>([]);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(false);
  const [hasLoadedResults, setHasLoadedResults] = useState(false);
  const isLoading = isInitialLoading || isFetching;

  const debouncedSearch = useDebouncedValue(searchQuery, searchDebounceMs);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emitRef.current = emit;
  }, [emit]);

  useEffect(() => {
    valueTypeRef.current = valueType;
  }, [valueType]);

  loadOptionsRef.current = loadOptions;

  const position = useDropdownPosition(triggerRef as React.RefObject<HTMLElement | null>, isOpen);

  const clickOutsideRefs = useMemo(
    () => [triggerRef as React.RefObject<HTMLElement | null>, dropdownRef as React.RefObject<HTMLElement | null>],
    [],
  );

  useClickOutside(
    clickOutsideRefs,
    () => {
      setIsOpen(false);
      onBlur?.();
    },
    isOpen,
  );

  const panelMaxPx = useMemo(() => {
    if (typeof menuHeight === "number" && menuHeight > 0) return menuHeight;
    const parsed = parseInt(String(menuHeight).replace(/px\s*$/i, ""), 10);
    return !Number.isNaN(parsed) && parsed > 0 ? parsed : 280;
  }, [menuHeight]);

  const portalLayout = usePortalDropdownLayout(
    triggerRef as React.RefObject<HTMLElement | null>,
    dropdownRef as React.RefObject<HTMLElement | null>,
    isOpen && portalDropdown,
    panelMaxPx,
  );

  const optionsMap = useMemo(() => {
    const map = new Map<string, PaginatedSelectOption>();
    options.forEach((option) => map.set(getOptionKey(option.value, valueType), option));
    return map;
  }, [options, valueType]);

  const selectedOption = useMemo(() => {
    const key = getOptionKey(value, valueType);
    if (!key) return undefined;
    // Prefer the caller's option (it is what the form actually holds), then
    // the freshly loaded one.
    if (externalSelectedOption && getOptionKey(externalSelectedOption.value, valueType) === key) {
      return externalSelectedOption.label ? externalSelectedOption : optionsMap.get(key) || externalSelectedOption;
    }
    return optionsMap.get(key);
  }, [externalSelectedOption, optionsMap, value, valueType]);

  const multiSelected = useMemo(() => (multiple ? externalSelectedOptions || [] : []), [multiple, externalSelectedOptions]);
  const multiKeySet = useMemo(
    () => new Set(multiSelected.map((option) => getOptionKey(option.value, valueType))),
    [multiSelected, valueType],
  );
  const hasValue = multiple ? multiSelected.length > 0 : value !== null && value !== undefined && value !== "";

  const triggerText = multiple
    ? multiSelected.length === 0
      ? ""
      : multiSelected.length === 1
        ? multiSelected[0].label
        : summaryLabel
          ? summaryLabel(multiSelected.length)
          : `${multiSelected.length} selected`
    : selectedOption?.label || "";

  const loadPage = useCallback(
    async (nextPage: number, replace: boolean, search: string) => {
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      inFlightRef.current = true;
      setIsFetching(true);
      setIsInitialLoading(replace);

      try {
        const result = await loadOptionsRef.current({ page: nextPage, size: pageSize, search });
        if (requestId !== requestIdRef.current) return;

        const incomingOptions = result?.options ?? [];
        // Dedupe even on replace: duplicate values = duplicate React keys, which
        // leave stale rows on screen when the next search replaces the list.
        setOptions((prev) => mergeOptions(replace ? [] : prev, incomingOptions, valueTypeRef.current));
        setPage(nextPage);
        setHasNextPage(
          result?.hasNextPage ?? (result?.totalPages != null ? nextPage < result.totalPages : false),
        );
        setHasLoadedResults(true);
        if (replace && listRef.current) listRef.current.scrollTop = 0;
      } catch {
        if (requestId !== requestIdRef.current) return;
        if (replace) setOptions([]);
        setHasNextPage(false);
        setHasLoadedResults(true);
      } finally {
        if (requestId === requestIdRef.current) {
          inFlightRef.current = false;
          setIsFetching(false);
          setIsInitialLoading(false);
        }
      }
    },
    [pageSize],
  );

  // Load when the menu opens (and when search changes while open). Not on
  // mount: prefetching races identical dropdowns and wastes a request for
  // every closed dropdown on the page.
  useEffect(() => {
    if (!isOpen) return;
    void loadPage(1, true, debouncedSearch.trim());
  }, [isOpen, debouncedSearch, loadPage]);

  // The parent of a dependent dropdown changed: what we have is stale.
  const reloadKeyRef = useRef(reloadKey);
  useEffect(() => {
    if (Object.is(reloadKeyRef.current, reloadKey)) return;
    reloadKeyRef.current = reloadKey;
    setOptions([]);
    setHasNextPage(true);
    if (isOpen) void loadPage(1, true, debouncedSearch.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // Page didn't overflow the menu but more exist → no scrollbar to pull the
  // next page with, so fetch it now.
  useEffect(() => {
    if (!isOpen || !hasNextPage || isFetching || inFlightRef.current) return;
    const el = listRef.current;
    if (el && options.length > 0 && el.scrollHeight <= el.clientHeight + 4) {
      void loadPage(page + 1, false, debouncedSearch.trim());
    }
  }, [isOpen, hasNextPage, isFetching, options, page, debouncedSearch, loadPage]);

  useEffect(() => {
    if (isOpen && searchable) {
      const timeoutId = window.setTimeout(() => inputRef.current?.focus(), 50);
      return () => window.clearTimeout(timeoutId);
    }
  }, [isOpen, searchable, hasLoadedResults]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        onBlur?.();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onBlur]);

  const handleToggle = () => {
    if (disabled) return;
    if (isOpen) {
      setIsOpen(false);
      onBlur?.();
    } else {
      setIsInitialLoading(true);
      setIsOpen(true);
      onFocus?.();
    }
  };

  const emitSelection = (option: PaginatedSelectOption | null) => {
    if (!option) {
      emitRef.current?.(null);
      onOptionChange?.(null);
      return;
    }
    const nextValue = valueTypeRef.current === "number" ? Number(option.value) : String(option.value);
    emitRef.current?.(typeof nextValue === "number" && Number.isNaN(nextValue) ? null : nextValue);
    onOptionChange?.(option);
  };

  const handlePick = (option: PaginatedSelectOption) => {
    if (multiple) {
      const key = getOptionKey(option.value, valueType);
      if (!key) return;
      const already = multiKeySet.has(key);
      if (!already && maxSelection != null && multiSelected.length >= maxSelection) {
        onMaxSelection?.();
        return;
      }
      onOptionsChange?.(
        already
          ? multiSelected.filter((item) => getOptionKey(item.value, valueType) !== key)
          : [...multiSelected, option],
      );
      return; // keep the menu open for more picks
    }
    emitSelection(option);
    setIsOpen(false);
    onBlur?.();
  };

  const handleClear = (event: React.MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    if (multiple) onOptionsChange?.([]);
    else emitSelection(null);
    setSearchQuery("");
  };

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const target = event.currentTarget;
    const reachedBottom = target.scrollTop + target.clientHeight >= target.scrollHeight - 24;
    if (reachedBottom && hasNextPage && !inFlightRef.current) {
      void loadPage(page + 1, false, debouncedSearch.trim());
    }
  };

  const sizeClasses = { sm: "h-8 text-sm", md: "h-10 text-sm", lg: "h-12 text-base" };

  const resolvedSearchPlaceholder = searchPlaceholder ?? tForm("searchOptions") ?? "Search...";
  const resolvedLoadingMessage = loadingMessage ?? tLoading("default") ?? "Loading...";
  const resolvedLoadingMoreMessage = loadingMoreMessage ?? resolvedLoadingMessage;
  const showLoadingSpinner = portalDropdown ? isLoading && isOpen : isOpen && isInitialLoading;

  const dropdownContent =
    isOpen && (!portalDropdown || portalLayout) && (!portalDropdown || !isInitialLoading || hasLoadedResults) ? (
      <div
        ref={dropdownRef}
        data-paginated-select-menu=""
        className={cn(
          "z-[99999] overflow-hidden rounded-lg border border-[#e9ecef] bg-white text-black shadow-md",
          (portalLayout?.side ?? position) === "bottom" ? "origin-top" : "origin-bottom",
        )}
        style={
          portalDropdown
            ? { ...portalLayout?.style, maxHeight: portalLayout?.maxHeight }
            : {
                position: "absolute",
                top: position === "bottom" ? "100%" : "auto",
                bottom: position === "top" ? "100%" : "auto",
                left: 0,
                right: 0,
                marginTop: position === "bottom" ? 4 : 0,
                marginBottom: position === "top" ? 4 : 0,
                maxHeight: panelMaxPx,
              }
        }
        onMouseDown={(event) => event.stopPropagation()}
        onTouchStart={(event) => event.stopPropagation()}
      >
        {searchable && (
          <div className="flex items-center border-b border-[#e9ecef] px-3">
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={resolvedSearchPlaceholder}
              className="flex h-10 w-full bg-transparent py-3 text-sm outline-none placeholder:text-gray-400"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
        )}

        <div
          ref={listRef}
          className="overflow-y-auto p-1"
          style={{ maxHeight: Math.max(36, (portalLayout?.maxHeight ?? panelMaxPx) - (searchable ? 44 : 0)) }}
          onScroll={handleScroll}
        >
          {isInitialLoading && !hasLoadedResults ? (
            <div className="flex items-center justify-center gap-2 p-4 text-center">
              <Loader2 className="h-4 w-4 animate-spin text-gray-500" />
              <span className="text-sm text-gray-500">{resolvedLoadingMessage}</span>
            </div>
          ) : options.length === 0 && !isFetching ? (
            <div className="px-3 py-1.5 text-sm/6 text-black">
              {emptyMessage || tForm("noOptionsFound") || "No options found."}
            </div>
          ) : (
            <>
              {options.map((option) => {
                const isSelected = multiple
                  ? multiKeySet.has(getOptionKey(option.value, valueType))
                  : getOptionKey(option.value, valueType) === getOptionKey(value, valueType);
                return (
                  <div
                    key={getOptionKey(option.value, valueType)}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handlePick(option)}
                    className={cn(
                      "relative flex cursor-pointer select-none items-center gap-2 rounded-lg px-3 py-1.5 text-sm/6 hover:bg-gray-100",
                      isSelected && "bg-black/10",
                    )}
                  >
                    <Check className={cn("h-4 w-4 shrink-0", isSelected ? "opacity-100" : "opacity-0")} />
                    <span className="truncate">{option.label}</span>
                  </div>
                );
              })}

              {isFetching && (
                <div
                  className="flex items-center justify-center gap-2 px-3 py-2 text-sm text-gray-500"
                  role="status"
                  aria-label={resolvedLoadingMoreMessage}
                >
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  <span>{resolvedLoadingMoreMessage}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    ) : null;

  return (
    <div className={cn("w-full space-y-1 text-start", className)}>
      {label && (
        <label className="text-sm font-medium text-linkText leading-6 block">
          {label} {required && <span className="text-[#EC1212]">*</span>}
        </label>
      )}

      <div className="relative">
        <div className="relative">
          <button
            ref={triggerRef}
            id={id}
            type="button"
            role="combobox"
            data-testid={testId}
            aria-expanded={isOpen && (!portalDropdown || !isInitialLoading || hasLoadedResults)}
            aria-required={required}
            aria-invalid={!!errorMessage}
            aria-busy={portalDropdown && isLoading}
            disabled={disabled}
            onClick={handleToggle}
            className={cn(
              "flex w-full items-center justify-between gap-3 rounded-md border bg-white px-4 py-2 transition duration-300",
              "hover:border-[#ffba32] focus:border-[#ffba32] focus:outline-0 disabled:cursor-not-allowed disabled:opacity-60",
              errorMessage ? "border-red" : "border-[#E0E5F2]",
              sizeClasses[size],
              triggerClassName,
            )}
          >
            <span
              className={cn(
                "truncate text-start flex-1",
                triggerText ? "text-black" : "text-gray font-normal",
                clearable && hasValue && !disabled && "pe-6",
              )}
            >
              {triggerText || placeholder}
            </span>
            {showLoadingSpinner ? (
              <span role="status" aria-label={resolvedLoadingMessage}>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin opacity-60" aria-hidden />
              </span>
            ) : !disabled ? (
              <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", isOpen && "rotate-180")} />
            ) : null}
          </button>

          {clearable && hasValue && !disabled && (
            <button
              type="button"
              aria-label={tForm("clearSelection") ?? "Clear selection"}
              className="absolute ltr:right-9 rtl:left-9 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center text-black/60 hover:text-black z-[2]"
              onClick={handleClear}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {dropdownContent && portalDropdown && typeof document !== "undefined"
          ? createPortal(dropdownContent, document.body)
          : dropdownContent}
      </div>

      {errorMessage && <p className="text-red text-xs flex items-center gap-2 mt-1 font-medium">{errorMessage}</p>}
      {helperText && <p className="text-xs text-gray-500">{helperText}</p>}
    </div>
  );
}

/** Multi-select flavour — see the `multiple` prop. */
export function PaginatedMultiSelectBox(props: Omit<PaginatedSingleSelectBoxProps, "multiple">) {
  return <PaginatedSingleSelectBox {...props} multiple />;
}

export default PaginatedSingleSelectBox;
