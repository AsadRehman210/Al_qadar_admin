import { localTodayIso } from "global/today";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { useDispatch } from "react-redux";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadBankAccounts, bankAccountById } from "global/dropdownLoaders";
import { formatAmount } from "global/helper";
import { SkeletonDetail } from "components/Skeleton";
import { checkRoleAuth } from "global/helper";
import { bankTxTypeOptions } from "global/constant";
import { alqadar_role_ids } from "global/alqadarRoles";
import { postBankEntry } from "store/slices/financeSlice";

const { add_finance_bank } = alqadar_role_ids;

// A bank entry is NOT a free-form journal: the user never picks a ledger
// account. Every type has a fixed other side set by the server (transfer goes
// to another bank/cash account; the rest to a fixed account, shown as a hint).
// Revenue/expense with documents go through Income and Business Expense.
// Posted through the same createJournalEntry engine, so once posted it's part
// of the permanent ledger, not an editable record of its own.
const AddBankEntry = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { accountId } = useParams();
  // The one bank account this entry is for — fetched by id, not picked out
  // of a bulk list.
  const [account, setAccount] = useState(null);
  const [accountsLoading, setAccountsLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setAccountsLoading(true);
    bankAccountById(accountId)
      .then((opt) => { if (!cancelled) setAccount(opt?.bankAccount || null); })
      .catch(() => { if (!cancelled) setAccount(null); })
      .finally(() => { if (!cancelled) setAccountsLoading(false); });
    return () => { cancelled = true; };
  }, [accountId]);

  const [selType, setSelType] = useState(null);

  const isTransfer = selType?.id === "transfer";
  // Transfer target: any other active bank/cash account of this tenant.
  const targetLoader = useMemo(() => {
    const base = loadBankAccounts({ status: "Active" });
    return async (args) => {
      const res = await base(args);
      return { ...res, options: res.options.filter((o) => o.value !== accountId) };
    };
  }, [accountId]);
  const [selTarget, setSelTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: {
      date: localTodayIso(),
      amount: "",
      description: "",
      reference: "",
    },
  });

  useEffect(() => {
    if (!checkRoleAuth(add_finance_bank)) {
      toast.error(t("finance:not_authorized"));
      navigate(`/finance/bank-cash/account/${accountId}`);
    }
  }, [navigate, t, accountId]);

  const onSubmit = async (data) => {
    if (!selType?.id) {
      toast.error(t("finance:err_select_entry_type", "Please select an entry type."));
      return;
    }
    if (isTransfer && !selTarget?.id) {
      toast.error(t("finance:err_select_contra"));
      return;
    }
    setSubmitting(true);
    try {
      const result = await dispatch(
        postBankEntry({
          id: accountId,
          data: {
            date: data.date,
            type: selType?.id,
            amount: Number(data.amount),
            ...(isTransfer ? { targetBankAccountId: selTarget.id } : {}),
            description: data.description,
            reference: data.reference,
          },
        }),
      );
      if (result.error) throw new Error(result.payload || t("finance:save_failed"));
      toast.success(t("finance:save_success"));
      navigate(`/finance/bank-cash/account/${accountId}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!account) {
    return accountsLoading ? (
      <div className="space-y-6">
        <SkeletonDetail fields={6} />
      </div>
    ) : (
      <div className="p-8 dark:text-white">
        <p>{t("finance:empty_list")}</p>
        <Button type="button" title={t("back")} onClick={() => navigate("/finance/bank-cash")} />
      </div>
    );
  }

  if (!checkRoleAuth(add_finance_bank)) return null;

  const isRTL = i18n.dir() === "rtl";

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate(`/finance/bank-cash/account/${accountId}`)}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 dark:bg-white/10 dark:border-white/20 dark:text-white/90"
            iconClass="!text-lg"
          />
          <h1 className="text-3xl font-bold tracking-tight">{t("finance:add_bank_entry")}</h1>
        </div>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-8 border-l-4 !border-l-[var(--color-teal-500)]"
        >
          <p className="text-sm text-mutedForeground mb-1">
            {account.name} · {account.currency} · {t("finance:available_balance")}:{" "}
            <span className={`font-semibold tabular-nums ${Number(account.currentBalance) < 0 ? "text-red-600 dark:text-red-400" : ""}`}>
              {formatAmount(account.currentBalance)}
            </span>
          </p>
          <p className="text-xs text-mutedForeground mb-6">{t("finance:no_overdraft_hint")}</p>
          <div className="grid md:grid-cols-2 gap-6">
            <SelectDropdown
              label={t("finance:tx_type")}
              data={bankTxTypeOptions}
              selected={selType || {}}
              setSelected={setSelType}
              hideClear
              classes="!h-[46px] !rounded-lg"
            />
            <FormInput label={t("finance:posted_date")} name="date" type="date" register={register} errors={errors} required max={localTodayIso()} />
            <FormInput label={t("finance:amount")} name="amount" type="number" step="any" min={0.01} decimal decimalPlaces={3} maxLength={10} register={register} errors={errors} required />
            {isTransfer ? (
              <ApiSelectDropdown
                key="transfer-target"
                label={t("finance:transfer_to")}
                loadOptions={targetLoader}
                reloadKey={accountId}
                selected={selTarget || {}}
                setSelected={(v) => setSelTarget(v?.id ? v : null)}
                hideClear
                placeholder={t("finance:select_transfer_target")}
                classes="!h-[46px] !rounded-lg"
              />
            ) : (
              selType?.id ? <p className="self-end pb-3 text-sm text-mutedForeground">{t(`finance:txhint_${selType.id}`)}</p> : null
            )}
            <div className="md:col-span-2">
              <FormInput label={t("description")} name="description" maxLength={500} register={register} errors={errors} required={!isTransfer} />
            </div>
            <FormInput label={t("finance:reference")} name="reference" pattern={/[A-Za-z0-9\-/]/} minLength={2} maxLength={100} register={register} errors={errors} />
          </div>
          <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-slate-200 dark:border-white/20">
            <Button type="button" title={t("cancel")} onClick={() => navigate(`/finance/bank-cash/account/${accountId}`)} />
            <Button type="submit" title={t("save")} btn="primary" disabled={submitting} />
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddBankEntry;
