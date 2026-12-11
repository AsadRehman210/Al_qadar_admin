import { useTranslation } from "react-i18next";
import { FiRotateCcw } from "react-icons/fi";

/** "Reset" for list pages: clears every filter back to the module's defaults. Hidden until something is filtered. */
const ResetFiltersButton = ({ show, onClick, className = "" }) => {
  const { t } = useTranslation();
  if (!show) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      title={t("reset_filters", "Reset filters")}
      aria-label={t("reset_filters", "Reset filters")}
      className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-600 hover:text-teal-700 hover:border-teal-300 dark:bg-white/10 dark:border-white/20 dark:text-white/80 dark:hover:text-teal-300 transition-colors shrink-0 ${className}`}
    >
      <FiRotateCcw className="h-4 w-4" />
      {t("reset", "Reset")}
    </button>
  );
};

export default ResetFiltersButton;
