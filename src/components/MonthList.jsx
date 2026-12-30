import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { monthText } from "global/translateValue";

/** The month picker's popup, in the app's language. Values are "YYYY-MM". */
export default function MonthList({ value, min, max, onPick, onClose }) {
  const ref = useRef(null);
  const [year, setYear] = useState(() => Number((value || max || new Date().toISOString()).slice(0, 4)));

  // A field near the edge of the screen would push its list off it: slide it back in.
  useLayoutEffect(() => {
    const { left, right } = ref.current.getBoundingClientRect();
    const edge = document.documentElement.clientWidth - 8;
    const shift = right > edge ? edge - right : left < 8 ? 8 - left : 0;
    if (shift) ref.current.style.transform = `translateX(${shift}px)`;
  }, []);

  useEffect(() => {
    const outside = (e) => !ref.current?.parentElement.contains(e.target) && onClose();
    const escape = (e) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [onClose]);

  const step = "h-8 w-8 rounded-md hover:bg-slate-100 dark:hover:bg-white/10";
  return (
    <div ref={ref} data-month-list className="absolute z-30 top-full start-0 mt-1 w-64 rounded-lg border border-slate-200 dark:border-white/20 bg-white dark:bg-slate-800 p-2 shadow-lg text-sm text-slate-800 dark:text-white">
      <div className="flex items-center justify-between mb-2 font-semibold">
        <button type="button" className={step} onClick={() => setYear(year - 1)}>‹</button>
        <span>{year}</span>
        <button type="button" className={step} onClick={() => setYear(year + 1)}>›</button>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${year}-${String(i + 1).padStart(2, "0")}`;
          return (
            <button
              key={month}
              type="button"
              data-month={month}
              disabled={(min && month < min) || (max && month > max)}
              onClick={() => onPick(month)}
              className={`h-9 rounded-md disabled:opacity-30 disabled:cursor-not-allowed ${month === value ? "bg-teal-500 text-white" : "hover:bg-teal-50 dark:hover:bg-teal-500/10"}`}
            >
              {monthText(new Date(year, i, 1), { month: "short" })}
            </button>
          );
        })}
      </div>
    </div>
  );
}
