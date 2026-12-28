import EmptyResult from "components/EmptyResult";
import { FiInbox } from "react-icons/fi";
import { formatDisplayDate } from "global/helper";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "react-toastify";
import Popup from "components/Popup";
import { localTodayIso } from "global/today";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { IoAdd } from "react-icons/io5";
import Button from "components/Button";
import { checkRoleAuth, formatAmount } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import {
  fetchBankAccounts,
  setBankOpeningBalance,
  fetchLedgerByAccount,
  clearLedgerByAccount,
  showBankAccounts,
  showBankAccountsLoading,
  showLedgerAccountLines,
  showLedgerClosingBalance,
  showLedgerAccountLoading,
} from "store/slices/financeSlice";
import FinancePage from "../../FinancePage";
import { SkeletonCards, SkeletonDetail, SkeletonTable } from "components/Skeleton";
import AuditMeta from "components/AuditMeta";
import { tv } from "global/translateValue";

const { view_finance_bank, add_finance_bank, edit_finance_bank } = alqadar_role_ids;


// A thin wrapper around Ledger's per-account view (getByAccount) — a bank/
// cash account's transaction history IS its chartAccountId's ledger, there
// is no separate bank-transaction record to fetch.
const BankAccountDetail = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { accountId } = useParams();
  const accounts = useSelector(showBankAccounts);
  const accountsLoading = useSelector(showBankAccountsLoading);
  const lines = useSelector(showLedgerAccountLines);
  const closingBalance = useSelector(showLedgerClosingBalance);
  const loading = useSelector(showLedgerAccountLoading);

  const account = useMemo(() => accounts.find((a) => a.id === accountId), [accounts, accountId]);

  useEffect(() => {
    if (!accounts.length || !accounts.some((a) => a.id === accountId)) dispatch(fetchBankAccounts());
  }, [dispatch, accounts, accountId]);

  // ── Opening balance popup ──
  const obRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [obAmount, setObAmount] = useState("");
  const [obDate, setObDate] = useState(localTodayIso());
  const [obSaving, setObSaving] = useState(false);
  const canEditOpening = checkRoleAuth(edit_finance_bank);
  const openOpeningBalance = () => {
    setObAmount(account?.openingBalanceDate ? String(account.openingBalance ?? 0) : "");
    setObDate(account?.openingBalanceDate ? String(account.openingBalanceDate).slice(0, 10) : localTodayIso());
    obRef.current?.openModal();
  };
  // Arriving from the "set opening balance" banner opens the popup directly.
  useEffect(() => {
    if (account && canEditOpening && searchParams.get("openingBalance") === "1") {
      openOpeningBalance();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id]);
  const saveOpeningBalance = async (e) => {
    e.preventDefault();
    const amount = Number(obAmount);
    if (obAmount === "" || isNaN(amount) || amount < 0) {
      toast.error(t("finance:err_opening_amount"));
      return;
    }
    setObSaving(true);
    try {
      const result = await dispatch(setBankOpeningBalance({ id: accountId, data: { amount, date: obDate } }));
      if (result.error) throw new Error(result.payload || t("finance:save_failed"));
      toast.success(t("finance:update_success"));
      obRef.current?.closeModal();
      if (account?.chartAccountId) dispatch(fetchLedgerByAccount({ accountId: account.chartAccountId }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setObSaving(false);
    }
  };

  useEffect(() => {
    if (account?.chartAccountId) {
      dispatch(fetchLedgerByAccount({ accountId: account.chartAccountId }));
    }
    return () => {
      dispatch(clearLedgerByAccount());
    };
  }, [dispatch, account?.chartAccountId]);

  if (!account) {
    return (
      <FinancePage title={t("finance:bank_title")} description="">
        {accountsLoading ? (
          <SkeletonDetail fields={4} />
        ) : (
          <>
            <p className="text-mutedForeground">{t("finance:empty_list")}</p>
            <Button type="button" title={t("back")} onClick={() => navigate("/finance/bank-cash")} />
          </>
        )}
      </FinancePage>
    );
  }

  return (
    <FinancePage
      title={account.name}
      description={`${account.bankName || ""}${account.bankName && account.accountNumber ? " · " : ""}${account.accountNumber || ""}`}
      action={
        checkRoleAuth(add_finance_bank) ? (
          <Button
            className="!w-auto !rounded-lg !h-11 !px-5 !border-0 !text-white !bg-gradient-to-br !from-teal-500 !to-teal-600"
            onClick={() => navigate(`/finance/bank-cash/account/${accountId}/entry/add`)}
            title={t("finance:add_bank_entry")}
            icon={IoAdd}
            btn="primary"
            iconClass="h-4 w-4 text-white"
          />
        ) : null
      }
    >
      {checkRoleAuth(view_finance_bank) && (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            {loading ? (
              <div className="w-[260px]">
                <SkeletonCards count={1} columns="grid-cols-1" />
              </div>
            ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-white/15 px-5 py-4 bg-teal-50/80 dark:bg-teal-500/10">
              <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-white/60">
                {t("finance:current_balance")}
              </p>
              <p className={`text-2xl font-bold tabular-nums ${Number(closingBalance) < 0 ? "text-red-600 dark:text-red-400" : "text-[var(--color-teal-500)]"}`}>
                {formatAmount(closingBalance)} {account.currency}
              </p>
              {Number(closingBalance) < 0 && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1 max-w-sm">{t("finance:negative_balance_hint")}</p>
              )}
              <p className="text-sm text-mutedForeground mt-1">
                {tv(account.type)} · {t("finance:bank_ledger_hint")}
                {account.isSystem && (
                  <span className="ms-2 inline-flex items-center rounded-md bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300" title={t("finance:default_account_hint")}>
                    {t("finance:default_account")}
                  </span>
                )}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <span className="text-slate-500 dark:text-white/60">{t("finance:opening_balance")}:</span>
                <span className="font-semibold tabular-nums dark:text-white">
                  {account.openingBalanceDate
                    ? `${formatAmount(account.openingBalance)} ${account.currency} · ${formatDisplayDate(account.openingBalanceDate)}`
                    : t("finance:opening_balance_not_set")}
                </span>
                {canEditOpening && (
                  <button
                    type="button"
                    onClick={openOpeningBalance}
                    className="rounded-lg border border-teal-500 px-3 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-500/10"
                  >
                    {t("finance:set_opening_balance")}
                  </button>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <AuditMeta record={account} />
              </div>
            </div>
            )}
            <Button
              type="button"
              title={t("back")}
              onClick={() => navigate("/finance/bank-cash")}
              className="!rounded-md"
            />
          </div>

          {loading ? (
            <SkeletonTable rows={6} columns={5} />
          ) : lines.length === 0 ? (
            <EmptyResult compact icon={FiInbox} title={t("no_record_found")} />
          ) : (
            <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
              <table className="w-full border-collapse text-sm mb-0 min-w-[900px]">
                <thead>
                  <tr className="bg-[var(--color-teal-500)] border-none">
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pl-6 rounded-tl-md">
                      {t("finance:posted_date")}
                    </th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("description")}</th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:reference")}</th>
                    <th className="px-4 py-4 text-end font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:debit")}</th>
                    <th className="px-4 py-4 text-end font-semibold text-white/95 border-none whitespace-nowrap">{t("finance:credit")}</th>
                    <th className="px-4 py-4 text-end font-semibold text-white/95 border-none whitespace-nowrap pr-6 rounded-tr-md">
                      {t("finance:running_balance")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0"
                    >
                      <td className="px-4 py-4 align-middle pl-6 whitespace-nowrap">{row.date ? formatDisplayDate(row.date) : ""}</td>
                      <td className="px-4 py-4 align-middle">{row.source}</td>
                      <td className="px-4 py-4 align-middle font-mono text-xs">{row.ref || "—"}</td>
                      <td className="px-4 py-4 align-middle text-end tabular-nums">{row.debit ? formatAmount(row.debit) : "—"}</td>
                      <td className="px-4 py-4 align-middle text-end tabular-nums">{row.credit ? formatAmount(row.credit) : "—"}</td>
                      <td className="px-4 py-4 align-middle text-end tabular-nums font-semibold pr-6">{formatAmount(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <Popup ref={obRef} title={`${t("finance:set_opening_balance")} — ${account.name}`} className="!max-w-lg">
        <form onSubmit={saveOpeningBalance} className="space-y-4 text-slate-800">
          <p className="text-sm text-slate-600">{t("finance:opening_balance_help")}</p>
          <label className="block text-sm font-medium">
            {t("finance:opening_balance")} ({account.currency})
            <input
              type="number"
              step="0.01"
              min="0"
              max="9999999999"
              required
              value={obAmount}
              onChange={(e) => setObAmount(e.target.value)}
              className="mt-1 h-[46px] w-full rounded-lg border border-slate-300 px-3 focus:border-teal-500 focus:outline-none"
            />
          </label>
          <label className="block text-sm font-medium">
            {t("finance:opening_balance_date")}
            <input
              type="date"
              required
              max={localTodayIso()}
              value={obDate}
              onChange={(e) => setObDate(e.target.value)}
              className="mt-1 h-[46px] w-full rounded-lg border border-slate-300 px-3 focus:border-teal-500 focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" title={t("cancel")} onClick={() => obRef.current?.closeModal()} />
            <Button type="submit" title={t("save")} btn="primary" disabled={obSaving} />
          </div>
        </form>
      </Popup>
    </FinancePage>
  );
};

export default BankAccountDetail;
