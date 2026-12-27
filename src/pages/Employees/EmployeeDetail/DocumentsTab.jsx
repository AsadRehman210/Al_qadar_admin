import { useTranslation } from "react-i18next";
import { FileText, FileX } from "lucide-react";
import { Card, OUTLINE_LINK } from "./ui";

// The download attribute is ignored for files on another origin, so fetch the
// file first; if the server does not allow that, open it instead.
const downloadFile = async (doc) => {
  try {
    const response = await fetch(doc.url);
    if (!response.ok) throw new Error(String(response.status));
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = doc.name || "document";
    link.click();
    URL.revokeObjectURL(url);
  } catch {
    window.open(doc.url, "_blank", "noopener,noreferrer");
  }
};

const DocumentCard = ({ label, doc }) => {
  const { t } = useTranslation();
  const Icon = doc ? FileText : FileX;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/15 p-4">
      <div className="flex items-center gap-3">
        <Icon className={`h-9 w-9 shrink-0 ${doc ? "text-teal-500" : "text-slate-300 dark:text-white/20"}`} />
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900 dark:text-white">{label}</p>
          <p className="text-[0.8125rem] text-slate-500 dark:text-white/60 break-all">
            {doc ? doc.name : t("employees:not_uploaded")}
          </p>
        </div>
      </div>
      {doc && (
        <div className="flex flex-wrap gap-2 mt-3">
          <a href={doc.url} target="_blank" rel="noreferrer" className={OUTLINE_LINK}>
            {t("employees:view_file")}
          </a>
          <button type="button" onClick={() => downloadFile(doc)} className={`${OUTLINE_LINK} cursor-pointer`}>
            {t("employees:download")}
          </button>
        </div>
      )}
    </div>
  );
};

const DocumentsTab = ({ data }) => {
  const { t } = useTranslation();
  const certificates = Array.isArray(data?.certificate_documents) ? data.certificate_documents : [];

  return (
    <Card title={t("employees:documents")}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
        <DocumentCard label={t("employees:resume")} doc={data?.resume} />
        <DocumentCard label={t("employees:id_proof")} doc={data?.id_proof} />
        {certificates.length > 0 ? (
          certificates.map((doc, i) => (
            <DocumentCard key={i} label={`${t("employees:certificates")} #${i + 1}`} doc={doc} />
          ))
        ) : (
          <DocumentCard label={t("employees:certificates")} doc={null} />
        )}
      </div>
    </Card>
  );
};

export default DocumentsTab;
