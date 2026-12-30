import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FiInbox, FiPlus, FiRotateCcw, FiSearch } from "react-icons/fi";
import { useListFilterState } from "hooks/listFilterStore";
import { emptyPage } from "global/emptyPages";
import { checkRoleAuth } from "global/helper";
import useOwnDataOnly from "hooks/useOwnDataOnly";
import InView from "./InView";

// A self-service login adds through its own request forms, not HR's.
const SELF_SERVICE_ADD = {
  "/leave-management": "/leave-management/apply",
  "/loans": "/loans/apply",
  "/requests": "/requests/apply",
  "/expenses": "/expenses/apply",
};

const PRIMARY =
  "inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-br from-teal-500 to-teal-600 px-4 py-2 text-sm font-semibold text-white";
const SECONDARY =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/20 px-4 py-2 text-sm font-semibold text-slate-600 dark:text-white/80 hover:border-teal-300 hover:text-teal-700";

/**
 * The "nothing to show" block of every table and card list. All props are
 * optional: without them the text, the Add button and the filtered state come
 * from the page itself.
 *
 *   title, description, icon   override the wording / icon
 *   action                     { label, to } or { label, onClick }, any node, or null for none
 *   filtered, onClearFilters   for lists that do not use useListFilters
 *   compact                    the small form, for tables inside a detail page
 */
const EmptyResult = ({ title, description, icon, action, filtered, onClearFilters, compact = false }) => {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const list = useListFilterState();
  const ownOnly = useOwnDataOnly();
  const isFiltered = filtered ?? Boolean(list?.isFiltered);
  const clear = onClearFilters ?? (filtered === undefined ? list?.reset : undefined);
  const page = emptyPage(pathname);

  let name = page?.nameKey ? t(page.nameKey) : "";
  if (i18n.language?.startsWith("en")) name = name.toLowerCase();

  const Icon = icon || (isFiltered ? FiSearch : FiInbox);
  const heading =
    title ||
    (isFiltered
      ? t("no_results_title")
      : name
        ? t("empty_title_named", { name, interpolation: { escapeValue: false } })
        : t("empty_title"));
  const text = description ?? t(isFiltered ? "no_results_text" : "empty_text");

  let button = action;
  if (action === undefined) {
    if (isFiltered) button = clear ? { label: t("clear_filters"), onClick: clear, icon: FiRotateCcw } : null;
    else {
      const addPath = ownOnly ? SELF_SERVICE_ADD[pathname] : page?.addPath;
      button = addPath && checkRoleAuth(page?.addPermission) ? { label: t("empty_add"), to: addPath, icon: FiPlus } : null;
    }
  }
  if (button?.label) {
    const ButtonIcon = button.icon;
    const style = isFiltered ? SECONDARY : PRIMARY;
    const content = (
      <>
        {ButtonIcon && <ButtonIcon className="h-4 w-4" />}
        {button.label}
      </>
    );
    button = button.to ? (
      <Link to={button.to} className={style}>{content}</Link>
    ) : (
      <button type="button" onClick={button.onClick} className={style}>{content}</button>
    );
  }

  // Small tables inside a detail page: just the given words, no page-level
  // Add button or filter state.
  if (compact) {
    const SmallIcon = icon || FiInbox;
    return (
      <InView>
      <div className="flex flex-col items-center justify-center whitespace-normal px-4 py-6 text-center">
        <span className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/10 dark:bg-teal-500/20 text-teal-600 dark:text-teal-300">
          <SmallIcon className="h-5 w-5" />
        </span>
        <p className="text-sm font-bold text-slate-900 dark:text-white">{title || t("empty_title")}</p>
        {description && <p className="mt-1 max-w-md text-xs font-normal text-slate-500 dark:text-white/60">{description}</p>}
        {action && <div className="mt-3">{action}</div>}
      </div>
      </InView>
    );
  }

  return (
    <InView>
    <div className="flex flex-col items-center justify-center whitespace-normal px-4 py-12 text-center">
      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-500/10 dark:bg-teal-500/20 text-teal-600 dark:text-teal-300">
        <Icon className="h-7 w-7" />
      </span>
      <p className="mb-1 text-base font-bold text-slate-900 dark:text-white">{heading}</p>
      <p className="max-w-md text-sm font-normal text-slate-500 dark:text-white/60">{text}</p>
      {button && <div className="mt-4">{button}</div>}
    </div>
    </InView>
  );
};

export default EmptyResult;
