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
import { loadCoaAccounts, coaById, toSelected } from "global/dropdownLoaders";
import { SkeletonDetail } from "components/Skeleton";
import { checkRoleAuth } from "global/helper";
import {
  coaAccountTypeOptions,
  coaAccountSubTypeOptions,
  coaAccountStatusOptions,
} from "global/constant";
import { alqadar_role_ids } from "global/alqadarRoles";
import { createChartOfAccount, updateChartOfAccount } from "store/slices/financeSlice";

const { add_finance_coa, edit_finance_coa } = alqadar_role_ids;

const AddAccount = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  // Edit mode: fetch just this account by id (not the whole chart).
  const [existing, setExisting] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  useEffect(() => {
    if (!id) return undefined;
    let cancelled = false;
    setLoading(true);
    coaById(id)
      .then((opt) => { if (!cancelled) setExisting(opt?.account || null); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  const [selType, setSelType]     = useState(coaAccountTypeOptions[0]);
  const [selSubType, setSelSubType] = useState(null);
  const [selParent, setSelParent] = useState(null);
  const [selStatus, setSelStatus] = useState(coaAccountStatusOptions[0]);
  const [submitting, setSubmitting] = useState(false);

  const filteredSubTypes = useMemo(
    () => coaAccountSubTypeOptions.filter((s) => s.forTypes.includes(selType?.id)),
    [selType],
  );

  // Parent picker: top-level accounts only, paginated + server-searched.
  // Cleared = root account.
  const parentLoader = useMemo(
    () => loadCoaAccounts({ rootOnly: true, ...(id ? { excludeId: id } : {}) }),
    [id],
  );

  const { register, handleSubmit, formState: { errors }, reset } = useForm({ defaultValues: { code: "", name: "" } });

  useEffect(() => {
    if (existing) {
      reset({ code: existing.code, name: existing.name });
      setSelType(coaAccountTypeOptions.find((x) => x.id === existing.type) || coaAccountTypeOptions[0]);
      setSelSubType(coaAccountSubTypeOptions.find((x) => x.id === existing.subType) || null);
      if (existing.parentId) {
        coaById(existing.parentId).then((opt) => opt && setSelParent(toSelected(opt))).catch(() => {});
      } else {
        setSelParent(null);
      }
      setSelStatus(coaAccountStatusOptions.find((x) => x.id === existing.status) || coaAccountStatusOptions[0]);
    }
  }, [existing, reset]);

  useEffect(() => {
    if (id && !checkRoleAuth(edit_finance_coa)) {
      toast.error(t("finance:not_authorized"));
      navigate("/finance/coa");
    } else if (!id && !checkRoleAuth(add_finance_coa)) {
      toast.error(t("finance:not_authorized"));
      navigate("/finance/coa");
    }
  }, [id, navigate, t]);

  const onSubmit = async (data) => {
    if (!id && filteredSubTypes.length && !selSubType?.id) {
      toast.error(t("finance:sub_type_required", { defaultValue: "Sub-type is required" }));
      return;
    }
    setSubmitting(true);
    try {
      if (id) {
        // Code/type/parent are permanently fixed once an account exists —
        // every ledger posting references accounts by code, so only the
        // display name and active/inactive status are ever editable.
        const result = await dispatch(
          updateChartOfAccount({ id, data: { name: data.name, status: selStatus?.id } }),
        );
        if (result.error) throw new Error(result.payload || t("finance:save_failed"));
        toast.success(t("finance:update_success"));
      } else {
        const result = await dispatch(
          createChartOfAccount({
            code: data.code,
            name: data.name,
            type: selType?.id,
            subType: selSubType?.id || undefined,
            parentId: selParent?.id || undefined,
            status: selStatus?.id,
          }),
        );
        if (result.error) throw new Error(result.payload || t("finance:save_failed"));
        toast.success(t("finance:save_success"));
      }
      navigate("/finance/coa");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if ((id && !checkRoleAuth(edit_finance_coa)) || (!id && !checkRoleAuth(add_finance_coa))) return null;

  if (id && loading && !existing) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={6} />
      </div>
    );
  }

  const isRTL = i18n.language === "ar";

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/finance/coa")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90"
            iconClass="!text-lg"
          />
          <h1 className="text-3xl font-bold tracking-tight">
            {id ? t("finance:edit_account") : t("finance:add_account")}
          </h1>
        </div>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-8 border-l-4 !border-l-[var(--color-teal-500)]"
        >
          <div className="grid md:grid-cols-2 gap-6">
            <FormInput label={t("finance:account_code")} name="code" pattern={/[A-Za-z0-9\-_/]/} minLength={2} maxLength={50} register={register} errors={errors} required disabled={!!id} />
            <FormInput label={t("finance:account_name")} name="name" pattern={/[a-zA-Z0-9\s.'&,-]/} minLength={2} maxLength={100} register={register} errors={errors} required />

            {/* Account Type */}
            <SelectDropdown
              label={t("finance:account_type")}
              data={coaAccountTypeOptions}
              selected={selType}
              setSelected={(opt) => { setSelType(opt); setSelSubType(null); }}
              hideClear
              disabled={!!id}
              classes="!h-[46px] !rounded-lg"
            />

            {/* Sub-type */}
            <SelectDropdown
              label={t("finance:coa_sub_type")}
              data={filteredSubTypes}
              selected={selSubType}
              setSelected={setSelSubType}
              classes="!h-[46px] !rounded-lg"
              placeholder={t("finance:select_sub_type")}
              disabled={!!id}
              hideClear={filteredSubTypes.length > 0}
              required={filteredSubTypes.length > 0}
            />

            {/* Parent Account */}
            <ApiSelectDropdown
              label={t("finance:coa_parent")}
              loadOptions={parentLoader}
              selected={selParent || {}}
              setSelected={(v) => setSelParent(v?.id ? v : null)}
              placeholder={t("finance:none_root_account", "— None (root account) —")}
              hideClear={!!id}
              disabled={!!id}
              classes="!h-[46px] !rounded-lg"
            />

            {/* Status */}
            <SelectDropdown
              label={t("product:status")}
              data={coaAccountStatusOptions}
              selected={selStatus}
              setSelected={setSelStatus}
              hideClear
              classes="!h-[46px] !rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-slate-200 dark:border-white/20">
            <Button type="button" title={t("cancel")} onClick={() => navigate("/finance/coa")} />
            <Button type="submit" title={id ? t("update") : t("save")} btn="primary" disabled={submitting} />
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddAccount;
