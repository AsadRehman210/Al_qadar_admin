import { forwardRef, useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import MonthList from "./MonthList";
import { monthText } from "global/translateValue";

/**
 * Native <input type="date"> that *shows* its value as DD/MM/YYYY.
 *
 * The browser renders a date input in the OS/browser locale (mm/dd/yyyy on
 * an en-US Chrome) and offers no way to change that. So the native text is
 * made transparent (see `.ddmm-date` in index.css — via text-fill-color, so the
 * input's own `color` stays readable here) and the value is painted
 * on top as DD/MM/YYYY; clicking opens the native calendar. The value itself
 * stays the standard "YYYY-MM-DD", so forms, react-hook-form and the API are
 * untouched.
 */
const toDdMmYyyy = (v) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};

// A month field works the same way, with its own popup so that the month names
// follow the app's language instead of the browser's.
const monthLabel = (v) => (/^\d{4}-\d{2}$/.test(v || "") ? monthText(new Date(Number(v.slice(0, 4)), Number(v.slice(5)) - 1, 1)) : "");

const openPicker = (el) => {
  try {
    el.showPicker?.();
  } catch {
    /* showPicker can throw without a user gesture — the native icon still works */
  }
};

// Clear the value the way a user edit would: set it through the prototype
// setter (so React's value tracker still sees a change) and fire `input`,
// which React turns into onChange — react-hook-form then picks it up.
const writeValue = (el, value) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};
const clearValue = (el) => {
  if (el.value) writeValue(el, "");
};

const DateField = forwardRef(function DateField(
  { className = "", wrapperClassName = "", onChange, onInput, onClick, onKeyDown, placeholder, disabled, type = "date", ...props },
  ref,
) {
  const isMonth = type === "month";
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const [raw, setRaw] = useState("");
  const [box, setBox] = useState({});
  const elRef = useRef(null);

  const sync = useCallback(() => {
    const el = elRef.current;
    if (!el) return;
    setRaw(el.value);
    const cs = window.getComputedStyle(el);
    setBox({
      paddingInlineStart: cs.paddingInlineStart || cs.paddingLeft,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      color: cs.color,
    });
  }, []);

  const attach = useCallback(
    (el) => {
      elRef.current = el;
      if (el && !el.__ddmmPatched) {
        // Programmatic sets (react-hook-form reset/setValue, React controlled
        // updates) fire no event — hook the instance's value setter so the
        // overlay follows them too. Chains to whatever descriptor is already
        // there (React's own value tracker) so nothing else changes.
        const desc =
          Object.getOwnPropertyDescriptor(el, "value") ||
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
        Object.defineProperty(el, "value", {
          configurable: true,
          get() {
            return desc.get.call(this);
          },
          set(v) {
            desc.set.call(this, v);
            queueMicrotask(sync);
          },
        });
        el.__ddmmPatched = true;
        queueMicrotask(sync);
      }
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref, sync],
  );

  // Worked out while drawing, so a change of language redraws the month name.
  const text = isMonth ? monthLabel(raw) : toDdMmYyyy(raw);
  const show = (el) => (isMonth ? !disabled && !props.readOnly && setOpen(true) : openPicker(el));

  // Dates are always DD/MM/YYYY, so the field stays left-to-right in Arabic
  // too — otherwise the native calendar icon sits on top of the overlay text.
  return (
    <div dir="ltr" className={`relative ${wrapperClassName}`}>
      <input
        ref={attach}
        type={type}
        disabled={disabled}
        className={`ddmm-date ${className}`}
        onInput={(e) => {
          sync();
          onInput?.(e);
        }}
        onChange={(e) => {
          sync();
          onChange?.(e);
        }}
        onClick={(e) => {
          if (isMonth) e.preventDefault();
          show(e.currentTarget);
          onClick?.(e);
        }}
        onKeyDown={(e) => {
          // The native segments are hidden and in the browser's own order
          // (mm/dd on en-US), so typing into them would be confusing — the
          // keyboard opens the calendar instead, and Backspace/Delete clears.
          if (e.key === "Tab" || e.key === "Escape" || e.ctrlKey || e.metaKey || e.altKey) {
            onKeyDown?.(e);
            return;
          }
          e.preventDefault();
          if (e.key === "Backspace" || e.key === "Delete") {
            if (!props.readOnly && !disabled) clearValue(e.currentTarget);
          } else if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
            show(e.currentTarget);
          }
          onKeyDown?.(e);
        }}
        {...props}
      />
      <span
        aria-hidden="true"
        style={box}
        className={`pointer-events-none absolute inset-y-0 start-0 flex items-center select-none ${
          text ? "" : "opacity-50"
        } ${disabled ? "opacity-60" : ""}`}
      >
        <span dir={i18n.dir()}>{text || placeholder || (isMonth ? "----" : "dd/mm/yyyy")}</span>
      </span>
      {open && (
        <MonthList
          value={raw}
          min={props.min}
          max={props.max}
          onClose={close}
          onPick={(month) => {
            writeValue(elRef.current, month);
            close();
          }}
        />
      )}
    </div>
  );
});

export default DateField;
