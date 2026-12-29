import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { FiPaperclip, FiUpload, FiX } from "react-icons/fi";
import { MAX_FILE_BYTES, openFile } from "global/files";

/**
 * One document slot. `value` is a File waiting to be uploaded, a stored
 * { name, url }, or empty.
 */
const DocumentPicker = ({ label, value, onChange }) => {
  const { t } = useTranslation();
  const input = useRef(null);

  const pick = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/\.(pdf|png|jpe?g)$/i.test(file.name)) return toast.error(t("file_type_hint"));
    if (file.size > MAX_FILE_BYTES) return toast.error(t("file_size_hint"));
    onChange(file);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/15 p-4">
      <p className="text-sm font-bold text-slate-900 dark:text-white">{label}</p>
      {value?.name ? (
        <div className="mt-2 flex items-center gap-2 text-[0.8125rem] text-slate-600 dark:text-white/70">
          <FiPaperclip className="shrink-0" aria-hidden />
          {value.url ? (
            <button type="button" className="break-all text-start underline cursor-pointer" onClick={() => openFile(value)}>
              {value.name}
            </button>
          ) : (
            <span className="break-all">{value.name}</span>
          )}
          <button type="button" aria-label={t("remove_file")} title={t("remove_file")} className="ms-auto shrink-0 cursor-pointer text-rose-600" onClick={() => onChange(null)}>
            <FiX aria-hidden />
          </button>
        </div>
      ) : null}
      <button type="button" onClick={() => input.current?.click()} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-white/20 px-3 py-1.5 text-sm cursor-pointer dark:text-white">
        <FiUpload aria-hidden /> {t("choose_file")}
      </button>
      <input ref={input} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg" onChange={pick} />
    </div>
  );
};

export default DocumentPicker;
