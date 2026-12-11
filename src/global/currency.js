import { store } from "store";

/**
 * The signed-in tenant's currency code (Account.currency, locked server-side),
 * falling back to SAR. A plain getter, so it also works in helpers and
 * sub-components that aren't wired to Redux.
 */
export const tenantCurrency = () => store.getState()?.unique?.userData?.currency || "SAR";
