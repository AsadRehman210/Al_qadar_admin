/* Building blocks shared by the employee detail tabs. */

const cx = (...parts) => parts.filter(Boolean).join(" ");

const SURFACE = "rounded-2xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10";

export const Card = ({ title, action, className, children }) => (
  <section className={cx(SURFACE, "px-5 py-4", className)}>
    {(title || action) && (
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    )}
    {children}
  </section>
);

export const Stats = ({ items }) => (
  <div className="grid grid-cols-2 gap-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
    {items.map(({ label, value, hint }) => (
      <div key={label} className={cx(SURFACE, "px-4 py-3 min-w-0")}>
        <p className="text-xs text-slate-500 dark:text-white/60">{label}</p>
        <p className="text-xl font-bold text-slate-900 dark:text-white mt-1 break-words">{value}</p>
        {hint && <p className="text-xs text-slate-500 dark:text-white/50 mt-0.5">{hint}</p>}
      </div>
    ))}
  </div>
);

export const DetailList = ({ rows }) => (
  <dl className="divide-y divide-slate-100 dark:divide-white/10">
    {rows.map(({ label, value, ltr }) => (
      <div key={label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
        <dt className="text-slate-500 dark:text-white/60">{label}</dt>
        <dd className="font-semibold text-slate-900 dark:text-white text-end min-w-0 break-words">
          {typeof value === "object" && value !== null ? value : <span dir={ltr ? "ltr" : "auto"}>{value || "-"}</span>}
        </dd>
      </div>
    ))}
  </dl>
);

const TONES = {
  green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  red: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
  gray: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-white/70",
};

/** `tone` picks one of the colours above; `className` takes over for shared status maps. */
export const Badge = ({ tone = "gray", className, children }) => (
  <span className={cx("inline-flex whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold", className || TONES[tone])}>
    {children}
  </span>
);

export const Progress = ({ percent }) => (
  <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 my-2 overflow-hidden">
    <div
      className="h-full rounded-full bg-[var(--color-teal-500)]"
      style={{ width: `${Math.min(100, Math.max(0, percent || 0))}%` }}
    />
  </div>
);

export const TH = "px-2.5 py-2 text-start text-xs font-semibold whitespace-nowrap text-slate-500 dark:text-white/60";
export const TD = "px-2.5 py-3 align-middle text-slate-700 dark:text-white/90";
export const TR = "border-b border-slate-100 dark:border-white/10 last:border-b-0";

/** `columns` are labels, or { label, end: true } for amounts. */
export const Table = ({ columns, children }) => (
  <div className="overflow-x-auto">
    <table className="w-full border-collapse text-sm mb-0">
      <thead>
        <tr className="border-b border-slate-200 dark:border-white/15">
          {columns.map((column, index) => {
            const { label, end } = typeof column === "object" ? column : { label: column };
            return (
              <th key={label || index} className={cx(TH, end && "!text-end")}>
                {label}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

export const LINK = "text-sm font-semibold whitespace-nowrap text-teal-600 dark:text-teal-300 hover:underline cursor-pointer";
export const OUTLINE_LINK =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 px-3 py-1.5 text-[0.8125rem] font-semibold whitespace-nowrap text-slate-700 dark:text-white hover:border-teal-500/50";
export const PRIMARY_LINK =
  "inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-teal-500)] px-3 py-1.5 text-[0.8125rem] font-semibold whitespace-nowrap !text-white hover:opacity-90";

export const EmptyState = ({ icon: Icon, title, hint }) => (
  <div className={cx(SURFACE, "px-6 py-10 text-center")}>
    {Icon && <Icon className="h-9 w-9 mx-auto mb-3 text-slate-300 dark:text-white/30" />}
    <p className="font-semibold text-slate-700 dark:text-white/80">{title}</p>
    {hint && <p className="text-sm text-slate-500 dark:text-white/50 mt-1">{hint}</p>}
  </div>
);
