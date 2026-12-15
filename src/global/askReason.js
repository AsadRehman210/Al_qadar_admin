import { toast } from "react-toastify";

/**
 * Asks for the reason behind a reversal / void / cancel. Returns the trimmed
 * reason, or null when the user cancelled or gave less than 3 characters.
 * The reason is saved with the reversing journal entry.
 */
export const askReason = (t, promptText) => {
  const answer = window.prompt(promptText || t("finance:reason_prompt"));
  if (answer === null) return null;
  const reason = answer.trim();
  if (reason.length < 3) {
    toast.error(t("finance:reason_required"));
    return null;
  }
  return reason;
};
