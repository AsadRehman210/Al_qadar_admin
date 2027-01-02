import { useEffect, useRef, useState } from "react";
import { Dialog, DialogPanel } from "@headlessui/react";
import { useTranslation } from "react-i18next";
import { registerReasonHost } from "global/askReason";

const MIN_LENGTH = 3;

// One dialog for every "why are you voiding / reversing / cancelling this?"
// question. Opened through askReason(); the promise resolves when the user
// confirms (trimmed reason) or cancels (null).
const ReasonDialogHost = () => {
  const { t } = useTranslation();
  const [request, setRequest] = useState(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(
    () =>
      registerReasonHost((req) => {
        setValue("");
        setError("");
        setRequest(req);
      }),
    [],
  );

  useEffect(() => {
    if (request) setTimeout(() => inputRef.current?.focus(), 0);
  }, [request]);

  const close = (result) => {
    request?.resolve(result);
    setRequest(null);
  };

  const confirm = () => {
    if (request.confirmOnly) return close(true);
    const reason = value.trim();
    if (reason.length < MIN_LENGTH) {
      setError(t("finance:reason_required", "Please give a reason (at least 3 characters)."));
      return;
    }
    close(reason);
  };

  if (!request) return null;

  // A headlessui Dialog, so that it stacks on top of an open popup instead of
  // closing it (a plain overlay counts as a click outside that popup).
  return (
    <Dialog open onClose={() => close(null)} className="relative z-[1000000000]">
      <div className="fixed inset-0 flex items-center justify-center bg-black/40 p-4">
      <DialogPanel className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-800">
        <p className="mb-3 text-sm font-medium text-slate-800 dark:text-white">{request.text}</p>
        {!request.confirmOnly && <textarea
          ref={inputRef}
          value={value}
          maxLength={300}
          rows={3}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) confirm();
          }}
          className="w-full rounded-lg border border-slate-300 p-3 text-sm text-black focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-white/20 dark:bg-slate-900 dark:text-white"
          placeholder={t("finance:reason_placeholder", "Type the reason here")}
        />}
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => close(null)}
            className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
          >
            {t("cancel", "Cancel")}
          </button>
          <button
            ref={request.confirmOnly ? inputRef : undefined}
            type="button"
            onClick={confirm}
            className="h-10 rounded-lg bg-teal-500 px-4 text-sm font-medium text-white hover:bg-teal-600"
          >
            {t("confirm", "Confirm")}
          </button>
        </div>
      </DialogPanel>
      </div>
    </Dialog>
  );
};

export default ReasonDialogHost;
