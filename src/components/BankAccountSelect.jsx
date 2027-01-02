import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadBankAccounts } from "global/dropdownLoaders";

/**
 * Which bank account a non-cash payment / refund went through. Optional —
 * left empty, the server books it to the default bank account (1010).
 */
const BankAccountSelect = ({ value, onChange, classes = "!h-9 !rounded-md", placeholder }) => {
  const { t } = useTranslation();
  const loader = useMemo(() => loadBankAccounts(), []);
  return (
    <ApiSelectDropdown
      label={t("finance:bank_account")}
      labelClass="!text-xs"
      loadOptions={loader}
      selected={value || {}}
      setSelected={(v) => onChange(v?.id ? v : null)}
      placeholder={placeholder || t("finance:bank_account_hint")}
      classes={classes}
    />
  );
};

export default BankAccountSelect;
