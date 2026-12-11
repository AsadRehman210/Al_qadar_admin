import { formatDisplayDate } from "global/helper";
import { useTranslation } from "react-i18next";

const NotesLogsTab = ({ supplier }) => {
  const { t } = useTranslation();
  const notes = supplier?.notes || [];

  if (!supplier) return null;

  return (
    <div>
      <h4 className="font-semibold text-slate-900 dark:text-white mb-4">
        {t("suppliers:notes_logs")}
      </h4>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/20">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-100 dark:bg-white/10">
              <th className="px-4 py-3 text-start font-semibold text-slate-900 dark:text-white">
                {t("customers:note_date")}
              </th>
              <th className="px-4 py-3 text-start font-semibold text-slate-900 dark:text-white">
                {t("customers:note_text")}
              </th>
              <th className="px-4 py-3 text-start font-semibold text-slate-900 dark:text-white">
                {t("customers:created_by")}
              </th>
            </tr>
          </thead>
          <tbody>
            {notes.length > 0 ? (
              notes.map((note) => (
                <tr
                  key={note.id}
                  className="border-t border-slate-100 dark:border-white/5"
                >
                  <td className="px-4 py-3 text-slate-600 dark:text-white/90">
                    {formatDisplayDate(note.date)}
                  </td>
                  <td className="px-4 py-3 text-slate-900 dark:text-white">
                    {note.text}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-white/90">
                    {note.createdBy || "-"}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={3}
                  className="px-4 py-8 text-center text-slate-500 dark:text-white/60"
                >
                  {t("no_record_found")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default NotesLogsTab;
