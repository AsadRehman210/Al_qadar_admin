import EmptyResult from "components/EmptyResult";
import { FiInbox } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import { getStatusClass, PANEL_CLASS } from "./expenseDetailUtils";
import { formatDateTime } from "global/helper";
import { tv } from "global/translateValue";

const ApprovalHistoryTab = ({ expense }) => {
  const { t } = useTranslation();

  return (
    <div className={PANEL_CLASS}>
      <h4 className="font-semibold text-slate-900 dark:text-white mb-4">
        {t("expenses:approval_history")}
      </h4>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/20">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-100 dark:bg-white/10">
              <th className="px-4 py-3 text-start font-semibold">{t("expenses:status")}</th>
              <th className="px-4 py-3 text-start font-semibold">{t("expenses:date")}</th>
              <th className="px-4 py-3 text-start font-semibold">{t("expenses:approved_by")}</th>
            </tr>
          </thead>
          <tbody>
            {expense.approvalHistory?.map((row, idx) => (
              <tr key={idx} className="border-t border-slate-100 dark:border-white/5">
                <td className="px-4 py-3">
                  <span className={getStatusClass(row.status)}>{tv(row.status)}</span>
                </td>
                <td className="px-4 py-3">{formatDateTime(row.date)}</td>
                <td className="px-4 py-3">{row.by || "-"}</td>
              </tr>
            ))}
            {(!expense.approvalHistory || expense.approvalHistory.length === 0) && (
              <tr>
                <td colSpan={3}><EmptyResult compact icon={FiInbox} title={t("no_record_found")} /></td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ApprovalHistoryTab;
