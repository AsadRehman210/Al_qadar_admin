import { toast } from "react-toastify";

/**
 * Asks for the reason behind a reversal / void / cancel in an in-app dialog
 * (rendered once by <ReasonDialogHost/>). Resolves to the trimmed reason, or
 * null when the user cancelled. The reason is saved with the reversing
 * journal entry. Always `await` it.
 *
 * (Replaces the browser's window.prompt, which can be blocked and doesn't
 * exist in embedded browsers.)
 */
let openDialog = null;

export const registerReasonHost = (fn) => {
  openDialog = fn;
  return () => {
    if (openDialog === fn) openDialog = null;
  };
};

export const askReason = (t, promptText) =>
  new Promise((resolve) => {
    const text = promptText || t("finance:reason_prompt");
    if (openDialog) {
      openDialog({ text, resolve });
      return;
    }
    // No host mounted (should not happen) — fall back to the native prompt.
    const answer = window.prompt(text);
    if (answer === null) return resolve(null);
    const reason = answer.trim();
    if (reason.length < 3) {
      toast.error(t("finance:reason_required"));
      return resolve(null);
    }
    resolve(reason);
  });

/**
 * The same dialog without a reason box, for "are you sure?" questions (replaces
 * window.confirm). Resolves to true only when the user presses Confirm.
 */
export const askConfirm = (text) =>
  new Promise((resolve) => {
    if (openDialog) {
      openDialog({ text, confirmOnly: true, resolve: (answer) => resolve(answer === true) });
      return;
    }
    resolve(window.confirm(text));
  });
