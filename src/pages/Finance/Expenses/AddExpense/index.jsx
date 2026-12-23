import { localTodayIso } from "global/today";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useDispatch } from "react-redux";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadBankAccounts, loadCoaAccounts } from "global/dropdownLoaders";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { createBusinessExpense } from "store/slices/financeSlice";

const { add_finance_expense } = alqadar_role_ids;

// A quick business-expense entry — posts Debit Expense / Credit Bank
// immediately on save, so there's no edit mode: it's already part of the
// permanent ledger the moment it's created (same rule Journal Entries
// follow). Distinct from the HR Employee Expenses module.
const AddExpense = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  // Bank + expense account pickers: paginated + server-searched.
  const bankLoader = useMemo(() => loadBankAccounts(), []);
  const [selBank, setSelBank] = useState(null);

  const expenseLoader = useMemo(() => loadCoaAccounts({ type: "Expense" }), []);
  const [selExpense, setSelExpense] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { date: localTodayIso(), category: "", description: "", amount: "", taxAmount: "" },
  });

  useEffect(() => {
    if (!checkRoleAuth(add_finance_expense)) {
      toast.error(t("finance:not_authorized"));
      navigate("/finance/expenses");
    }
  }, [navigate, t]);

  const onSubmit = async (data) => {
    if (!selBank?.id || !selExpense?.id) {
      toast.error(t("finance:err_bank_and_expense"));
      return;
    }
    setSubmitting(true);
    try {
      const result = await dispatch(
        createBusinessExpense({
          date: data.date,
          category: data.category,
          description: data.description,
          amount: parseFloat(data.amount) || 0,
          // Input VAT included in the amount (optional) — goes to VAT Receivable.
          taxAmount: parseFloat(data.taxAmount) || 0,
          bankAccountId: selBank.id,
          expenseAccountId: selExpense.id,
        }),
      );
      if (result.error) throw new Error(result.payload || t("finance:save_failed"));
      toast.success(t("finance:save_success"));
      navigate("/finance/expenses");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!checkRoleAuth(add_finance_expense)) return null;
  const isRTL = i18n.dir() === "rtl";

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/finance/expenses")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 dark:bg-white/10 dark:border-white/20 dark:text-white/90"
            iconClass="!text-lg"
          />
          <h1 className="text-3xl font-bold tracking-tight">{t("finance:add_expense")}</h1>
        </div>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-8 border-l-4 !border-l-[var(--color-teal-500)]"
        >
          <div className="grid md:grid-cols-2 gap-6">
            <FormInput label={t("finance:posted_date")} name="date" type="date" register={register} errors={errors} required max={localTodayIso()} />
            <FormInput label={t("finance:category")} name="category" pattern={/[a-zA-Z0-9\s.'-]/} minLength={2} maxLength={150} register={register} errors={errors} required />
            <div className="md:col-span-2">
              <FormInput label={t("description")} name="description" maxLength={500} register={register} errors={errors} />
            </div>
            <FormInput label={t("finance:amount")} name="amount" type="number" step="0.01" min={0.01} decimal decimalPlaces={3} maxLength={10} register={register} errors={errors} required />
            <FormInput label={t("finance:vat_included", "VAT included in amount (optional)")} name="taxAmount" type="number" step="0.01" min={0} decimal decimalPlaces={3} maxLength={10} register={register} errors={errors} />
            <ApiSelectDropdown label={t("finance:bank_title")} loadOptions={bankLoader} selected={selBank || {}} setSelected={(v) => setSelBank(v?.id ? v : null)} hideClear classes="!h-[46px] !rounded-lg" />
            <ApiSelectDropdown label={t("finance:expense_account")} loadOptions={expenseLoader} selected={selExpense || {}} setSelected={(v) => setSelExpense(v?.id ? v : null)} hideClear classes="!h-[46px] !rounded-lg" />
          </div>
          <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-slate-200 dark:border-white/20">
            <Button type="button" title={t("cancel")} onClick={() => navigate("/finance/expenses")} />
            <Button type="submit" title={t("save")} btn="primary" disabled={submitting} />
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddExpense;
