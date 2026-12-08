import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import FormTextarea from "components/FormTextarea";
import SelectDropdown from "components/SelectDropdown";
import { SkeletonDetail } from "components/Skeleton";
import { checkRoleAuth, toDateInput } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { assetDepreciationMethodOptions, paymentMethodOptions } from "global/constant";
import {
  fetchAssetCategories,
  fetchAssetById,
  createAsset,
  updateAsset,
  showAssetCategories,
  showCurrentAsset,
  showCurrentAssetLoading,
  clearCurrentAsset,
} from "store/slices/assetSlice";

const { add_asset, edit_asset } = alqadar_role_ids;

const AddAsset = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id } = useParams();
  const isRTL = i18n.language === "ar";
  const [submitting, setSubmitting] = useState(false);

  const categories = useSelector(showAssetCategories);
  const existing = useSelector(showCurrentAsset);
  const loading = useSelector(showCurrentAssetLoading);

  useEffect(() => {
    dispatch(fetchAssetCategories());
  }, [dispatch]);

  useEffect(() => {
    if (id) dispatch(fetchAssetById(id));
    return () => dispatch(clearCurrentAsset());
  }, [dispatch, id]);

  const categoryOpts = useMemo(
    () => categories.filter((c) => c.status === "Active").map((c) => ({ id: c.id, title: `${c.code} — ${c.name}` })),
    [categories],
  );

  const paymentStatusOpts = useMemo(
    () => [
      { id: "Pending", title: t("asset:pay_status_pending") },
      { id: "Partial", title: t("asset:pay_status_partial") },
      { id: "Cleared", title: t("asset:pay_status_fully_paid") },
    ],
    [t],
  );

  const payMethodOpts = useMemo(
    () =>
      paymentMethodOptions.map((o) => {
        const pk = `purchase:${o.title}`;
        const label = t(pk);
        return { id: o.id, title: label !== pk ? label : t(o.title) };
      }),
    [t],
  );

  const [selCategory, setSelCategory] = useState(null);
  const [selDeprMethod, setSelDeprMethod] = useState(assetDepreciationMethodOptions[0]);
  const [selPayStatus, setSelPayStatus] = useState(null);
  const [selPayMethod, setSelPayMethod] = useState(null);

  useEffect(() => {
    if (!selPayMethod && payMethodOpts.length) setSelPayMethod(payMethodOpts[0]);
  }, [selPayMethod, payMethodOpts]);

  useEffect(() => {
    if (!selPayMethod?.id) return;
    const match = payMethodOpts.find((o) => o.id === selPayMethod.id);
    if (match && match.title !== selPayMethod.title) setSelPayMethod(match);
  }, [payMethodOpts, selPayMethod]);

  useEffect(() => {
    if (!id && !selPayStatus && paymentStatusOpts.length) setSelPayStatus(paymentStatusOpts[0]);
  }, [id, paymentStatusOpts, selPayStatus]);

  const isOpeningCreate = !id;
  const isOpeningEdit = Boolean(id && existing?.acquisitionType === "opening");
  const needsPaidFields =
    isOpeningCreate && (selPayStatus?.id === "Partial" || selPayStatus?.id === "Cleared");

  const todayStr = new Date().toISOString().slice(0, 10);
  const { register, handleSubmit, reset, setValue, trigger, getValues, watch, formState: { errors } } = useForm({
    mode: "onChange",
    defaultValues: {
      name: "", categoryId: "", serialNumber: "", location: "",
      purchaseDate: "", warrantyUntil: "",
      purchaseCost: "", currentValue: "",
      usefulLifeYears: 5, salvageValue: 0,
      notes: "",
      paidAmount: "",
      paymentDate: todayStr,
      paymentReference: "",
    },
  });

  const applyCategoryDefaults = (categoryId) => {
    if (id || !categoryId) return;
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const method =
      assetDepreciationMethodOptions.find((o) => o.id === cat.defaultDepreciationMethod) ||
      assetDepreciationMethodOptions[0];
    setSelDeprMethod(method);
    setValue("usefulLifeYears", cat.defaultUsefulLifeYears ?? 5);
  };

  useEffect(() => {
    if (id && existing && existing.id === id) {
      reset({
        name: existing.name || "",
        categoryId: existing.categoryId || "",
        serialNumber: existing.serialNumber || "",
        location: existing.location || "",
        purchaseDate: toDateInput(existing.purchaseDate),
        warrantyUntil: toDateInput(existing.warrantyUntil),
        purchaseCost: existing.purchaseCost ?? "",
        currentValue: existing.currentValue ?? "",
        usefulLifeYears: existing.usefulLifeYears ?? 5,
        salvageValue: existing.salvageValue ?? 0,
        notes: existing.notes || "",
        paidAmount: "",
        paymentDate: todayStr,
        paymentReference: "",
      });
      setSelCategory(categoryOpts.find((o) => o.id === existing.categoryId) || null);
      setSelDeprMethod(
        assetDepreciationMethodOptions.find((o) => o.id === existing.depreciationMethod) ||
          assetDepreciationMethodOptions[0],
      );
    }
  }, [id, existing, reset, categoryOpts, todayStr]);

  useEffect(() => {
    if (id && !checkRoleAuth(edit_asset)) { toast.error(t("asset:not_authorized")); navigate("/assets"); }
    else if (!id && !checkRoleAuth(add_asset)) { toast.error(t("asset:not_authorized")); navigate("/assets"); }
  }, [id, navigate, t]);

  const purchaseCostWatch = watch("purchaseCost");
  const currentValueWatch = watch("currentValue");
  const payableHint = Number(purchaseCostWatch) > 0 ? Number(purchaseCostWatch) : Number(currentValueWatch) || 0;

  useEffect(() => {
    if (needsPaidFields && selPayStatus?.id === "Cleared") {
      setValue("paidAmount", payableHint ? String(payableHint) : "");
    }
  }, [needsPaidFields, selPayStatus?.id, payableHint, setValue]);

  const costLocked = Boolean(id && (existing?.acquisitionJournalEntryId || existing?.purchaseInvoiceId || existing?.assetPurchaseId));
  const purchaseDate = watch("purchaseDate");

  const onSubmit = async (data) => {
    if (!selCategory?.id) { toast.error(t("asset:category_required")); return; }
    if (!selDeprMethod?.id) { toast.error(t("asset:depr_method_required", { defaultValue: "Depreciation method is required" })); return; }
    if (!String(data.name || "").trim()) { toast.error(t("asset:name_required")); return; }
    if (isOpeningCreate && (data.currentValue === "" || Number(data.currentValue) <= 0)) {
      toast.error(t("asset:opening_book_value"));
      return;
    }

    const payable =
      Number(data.purchaseCost) > 0 ? Number(data.purchaseCost) : Number(data.currentValue) || 0;

    if (isOpeningCreate && needsPaidFields) {
      const paid = Number(data.paidAmount);
      if (selPayStatus.id === "Partial" && (!(paid > 0) || paid >= payable)) {
        toast.error(t("asset:partial_amount_hint"));
        return;
      }
      if (selPayStatus.id === "Cleared" && !(paid >= payable - 0.001)) {
        toast.error(t("asset:full_amount_hint"));
        return;
      }
    }

    const payload = {
      name: data.name,
      categoryId: selCategory.id,
      acquisitionType: id ? undefined : "opening",
      serialNumber: data.serialNumber || undefined,
      location: data.location || undefined,
      purchaseDate: data.purchaseDate || undefined,
      warrantyUntil: data.warrantyUntil || undefined,
      purchaseCost: costLocked || data.purchaseCost === "" ? undefined : parseFloat(data.purchaseCost),
      currentValue:
        isOpeningCreate && data.currentValue !== ""
          ? parseFloat(data.currentValue)
          : undefined,
      currency: "SAR",
      depreciationMethod: selDeprMethod?.id || "straight_line",
      usefulLifeYears: data.usefulLifeYears === "" ? undefined : parseInt(data.usefulLifeYears, 10),
      salvageValue: data.salvageValue === "" ? undefined : parseFloat(data.salvageValue),
      notes: data.notes || undefined,
    };

    if (isOpeningCreate) {
      payload.paymentStatus = selPayStatus?.id || "Pending";
      if (needsPaidFields) {
        payload.paidAmount = parseFloat(data.paidAmount);
        payload.paymentMethod = selPayMethod?.id;
        payload.paymentDate = data.paymentDate || data.purchaseDate || undefined;
        payload.paymentReference = data.paymentReference || undefined;
      }
    }

    setSubmitting(true);
    try {
      if (id) {
        await dispatch(updateAsset({ id, data: payload })).unwrap();
      } else {
        await dispatch(createAsset(payload)).unwrap();
      }
      toast.success(id ? t("asset:update_success") : t("asset:save_success"));
      navigate("/assets");
    } catch (message) {
      toast.error(message || t("asset:save_failed"));
    } finally {
      setSubmitting(false);
    }
  };

  if (id && !checkRoleAuth(edit_asset)) return null;
  if (!id && !checkRoleAuth(add_asset)) return null;

  if (id && loading && existing?.id !== id) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={8} />
        <SkeletonDetail fields={6} />
      </div>
    );
  }

  const sectionCls = "bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7 border-l-4 !border-l-[var(--color-teal-500)]";

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
          <Button type="button" onClick={() => navigate("/assets")} icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 dark:bg-white/10 dark:border-white/20" iconClass="!text-lg" />
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl font-bold">{id ? t("asset:edit_asset") : t("asset:add_asset")}</h1>
            <p className="text-mutedForeground">{id ? t("asset:assets_desc") : t("asset:add_asset_vs_purchase")}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className={sectionCls}>
            <h3 className="text-base font-bold text-slate-800 dark:text-white mb-5">{t("asset:basic_info")}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <FormInput label={t("asset:asset_name")} name="name" register={register} errors={errors} required
                pattern={/[a-zA-Z0-9\s.'-]/} minLength={2} maxLength={100} />
              <SelectDropdown
                label={t("asset:category")}
                data={categoryOpts}
                selected={selCategory}
                setSelected={(opt) => {
                  setSelCategory(opt || null);
                  setValue("categoryId", opt?.id ?? "");
                  applyCategoryDefaults(opt?.id);
                }}
                placeholder={t("asset:select_category")}
                hideClear
                classes="!h-[46px] !rounded-lg"
                name="categoryId"
                register={register}
                setValue={setValue}
                trigger={trigger}
                errors={errors}
                required
                valueKey="id"
              />
              <FormInput label={t("asset:serial_number")} name="serialNumber" register={register} errors={errors}
                pattern={/[A-Za-z0-9\-_/]/} minLength={2} maxLength={100} />
              <FormInput label={t("asset:location")} name="location" register={register} errors={errors}
                pattern={/[a-zA-Z0-9\s.'-]/} minLength={2} maxLength={100} />
              <FormInput label={t("asset:purchase_date")} name="purchaseDate" type="date" register={register} errors={errors}
                required max={todayStr} />
              <FormInput label={t("asset:warranty_until")} name="warrantyUntil" type="date" register={register} errors={errors}
                min={purchaseDate || undefined}
                validate={(v) => !v || !purchaseDate || v >= purchaseDate || t("asset:warranty_after_purchase", { defaultValue: "Must be on or after purchase date" })} />
              <FormTextarea
                wrapperClass="md:col-span-2"
                label={t("asset:notes")}
                name="notes"
                register={register}
                errors={errors}
                rows={3}
                maxLength={{ value: 500, message: t("asset:max_length_500", { defaultValue: "Maximum length is 500 characters" }) }}
              />
            </div>
          </div>

          <div className={sectionCls}>
            <h3 className="text-base font-bold text-slate-800 dark:text-white mb-5">{t("asset:valuation_depreciation")}</h3>
            {isOpeningCreate && (
              <p className="text-sm text-slate-500 dark:text-white/60 mb-4">{t("asset:acq_opening")}</p>
            )}
            {id && existing?.acquisitionType && existing.acquisitionType !== "opening" && (
              <p className="text-sm text-slate-500 dark:text-white/60 mb-4">
                {existing.acquisitionType === "from_purchase"
                  ? t("asset:from_asset_purchase", { defaultValue: "From asset purchase" })
                  : t("asset:acq_purchased")}
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(isOpeningCreate || id) && (
                <FormInput
                  label={isOpeningCreate ? t("asset:opening_book_value") : t("asset:book_value")}
                  name="currentValue"
                  type="number"
                  register={register}
                  errors={errors}
                  placeholder="0"
                  min={0.01}
                  decimal
                  decimalPlaces={3}
                  maxLength={10}
                  required={isOpeningCreate}
                  disabled={!isOpeningCreate}
                />
              )}
              <div>
                <FormInput
                  label={t("asset:purchase_cost")}
                  name="purchaseCost"
                  type="number"
                  register={register}
                  errors={errors}
                  placeholder="0"
                  min={0}
                  decimal
                  decimalPlaces={3}
                  maxLength={10}
                  disabled={costLocked || (id && isOpeningEdit)}
                />
                {isOpeningCreate && (
                  <p className="text-xs text-slate-400 dark:text-white/40 mt-1">{t("asset:original_cost_hint")}</p>
                )}
                {costLocked && (
                  <p className="text-xs text-slate-400 dark:text-white/40 mt-1">{t("asset:cost_locked_hint")}</p>
                )}
              </div>
              <SelectDropdown
                label={t("asset:depr_method")}
                data={assetDepreciationMethodOptions}
                selected={selDeprMethod}
                setSelected={setSelDeprMethod}
                hideClear
                classes="!h-[46px] !rounded-lg"
              />
              <FormInput label={t("asset:useful_life")} name="usefulLifeYears" type="number" register={register} errors={errors}
                placeholder="5" min={1} max={50} required />
              <FormInput label={t("asset:salvage_value")} name="salvageValue" type="number" register={register} errors={errors}
                placeholder="0" min={0} decimal decimalPlaces={3} maxLength={10}
                validate={(v) => {
                  if (v === "" || v == null) return true;
                  const cost = Number(getValues("purchaseCost") || getValues("currentValue"));
                  if (!Number.isNaN(cost) && Number(v) > cost) return t("asset:value_exceeds_cost", { defaultValue: "Cannot exceed purchase cost" });
                  return true;
                }} />
            </div>
            {isOpeningCreate && (
              <div className="mt-4 p-3 rounded-xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200 text-xs text-teal-700 dark:text-teal-300">
                {t("asset:opening_journal_hint")}
              </div>
            )}
          </div>

          {isOpeningCreate && (
            <div className={sectionCls.replace("!border-l-[var(--color-teal-500)]", "!border-l-amber-500")}>
              <h3 className="text-base font-bold text-slate-800 dark:text-white mb-1">{t("asset:payment_status")}</h3>
              <p className="text-sm text-mutedForeground mb-5">{t("asset:opening_payment_hint")}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <SelectDropdown
                  label={t("asset:payment_status")}
                  data={paymentStatusOpts}
                  selected={selPayStatus}
                  setSelected={setSelPayStatus}
                  hideClear
                  classes="!h-[46px] !rounded-lg"
                />
                {needsPaidFields && (
                  <>
                    <FormInput
                      label={t("asset:amount_paid")}
                      name="paidAmount"
                      type="number"
                      register={register}
                      errors={errors}
                      required
                      min={0.01}
                      decimal
                      decimalPlaces={3}
                      maxLength={10}
                      disabled={selPayStatus?.id === "Cleared"}
                    />
                    <FormInput
                      label={t("purchase:payment_date")}
                      name="paymentDate"
                      type="date"
                      register={register}
                      errors={errors}
                      required
                      max={todayStr}
                    />
                    <SelectDropdown
                      label={t("purchase:payment_method")}
                      data={payMethodOpts}
                      selected={selPayMethod}
                      setSelected={setSelPayMethod}
                      hideClear
                      classes="!h-[46px] !rounded-lg"
                    />
                    <FormInput
                      label={t("purchase:reference")}
                      name="paymentReference"
                      register={register}
                      errors={errors}
                      maxLength={100}
                    />
                  </>
                )}
              </div>
              {selPayStatus?.id === "Pending" && (
                <p className="mt-4 text-xs text-amber-700 dark:text-amber-200">{t("asset:opening_pay_pending_note")}</p>
              )}
              {selPayStatus?.id === "Partial" && (
                <p className="mt-4 text-xs text-blue-700 dark:text-blue-200">{t("asset:opening_pay_partial_note")}</p>
              )}
              {selPayStatus?.id === "Cleared" && (
                <p className="mt-4 text-xs text-emerald-700 dark:text-emerald-200">{t("asset:opening_pay_cleared_note")}</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3 justify-end pt-2">
            <Button type="button" title={t("cancel")} onClick={() => navigate("/assets")}
              className="!rounded-md !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white" />
            <Button type="submit" title={id ? t("update") : t("save")} btn="primary" disabled={submitting}
              className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0" />
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddAsset;
