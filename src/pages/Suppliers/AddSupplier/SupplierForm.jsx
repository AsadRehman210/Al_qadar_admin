import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import PhoneNumberInput from "components/PhoneNumberInput";
import CountryCitySelect from "components/CountryCitySelect";
import {
  supplierTypeOptions,
  supplierStatusOptions,
} from "global/constant";

const sectionTitle =
  "md:col-span-2 lg:col-span-3 text-lg font-semibold text-slate-900 dark:text-white pt-2 border-b border-slate-200 dark:border-white/10 pb-2";

const SupplierForm = ({ existing }) => {
  const { register, setValue, watch, trigger, formState: { errors } } =
    useFormContext();
  const { t } = useTranslation();
  const supplierType = watch("supplierType");

  const [selSupplierType, setSelSupplierType] = useState(() => supplierTypeOptions[0]);
  const [selStatus, setSelStatus] = useState(() => supplierStatusOptions[0]);

  const supplierTypeVal = watch("supplierType");
  const statusVal = watch("status");

  useEffect(() => {
    if (supplierTypeVal == null || supplierTypeVal === "") return;
    const opt =
      supplierTypeOptions.find((o) => o.id === supplierTypeVal) ||
      supplierTypeOptions[0];
    setSelSupplierType(opt);
  }, [supplierTypeVal]);

  useEffect(() => {
    if (statusVal == null || statusVal === "") return;
    const opt =
      supplierStatusOptions.find((o) => o.id === statusVal) || supplierStatusOptions[0];
    setSelStatus(opt);
  }, [statusVal]);

  // Country -> City: shared paginated + searchable picker (components/
  // CountryCitySelect). The form keeps the plain names in "country"/"city".
  const countryVal = watch("country");
  const cityVal = watch("city");
  const handleGeoChange = ({ country, city }) => {
    setValue("country", country, { shouldDirty: true });
    setValue("city", city, { shouldDirty: true });
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <h3 className={sectionTitle}>{t("suppliers:section_basic")}</h3>

        <FormInput
          label={t("suppliers:name")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:name")}
          type="text"
          name="name"
          register={register}
          required={t("suppliers:name_required")}
          errors={errors}
          pattern={/[a-zA-Z0-9\s.'&,-]/}
          minLength={2}
          maxLength={100}
        />
        <FormInput
          label={t("suppliers:email")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:email")}
          type="text"
          name="email"
          register={register}
          errors={errors}
        />
        <PhoneNumberInput
          label={t("suppliers:phone")}
          name="phone"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          defPhone={existing?.phone}
          labelClass="text-sm text-linkText font-medium"
          required
        />
        <PhoneNumberInput
          label={t("suppliers:emergency_phone")}
          name="emergencyPhone"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          defPhone={existing?.emergencyPhone}
          labelClass="text-sm text-linkText font-medium"
          skipValidation
        />
        <FormInput
          label={t("suppliers:address")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:address")}
          type="text"
          name="address"
          register={register}
          errors={errors}
          maxLength={100}
        />
        <CountryCitySelect
          boxLabel
          ns="suppliers"
          country={countryVal}
          city={cityVal}
          onChange={handleGeoChange}
        />
        <input type="hidden" {...register("country")} />
        <input type="hidden" {...register("city")} />

        <SelectDropdown
          label={t("suppliers:supplier_type")}
          data={supplierTypeOptions}
          selected={selSupplierType}
          setSelected={setSelSupplierType}
          name="supplierType"
          register={register}
          setValue={setValue}
          trigger={trigger}
          valueKey="id"
          errors={errors}
          required={t("suppliers:select_supplier_type")}
        />
        <SelectDropdown
          label={t("suppliers:status")}
          data={supplierStatusOptions}
          selected={selStatus}
          setSelected={setSelStatus}
          name="status"
          register={register}
          setValue={setValue}
          trigger={trigger}
          valueKey="id"
          errors={errors}
          required={t("suppliers:select_status")}
        />
        <FormInput
          label={t("suppliers:tax_number")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:tax_number")}
          type="text"
          name="taxNumber"
          register={register}
          errors={errors}
          pattern={/[A-Za-z0-9-]/}
          minLength={3}
          maxLength={50}
        />
        <FormInput
          label={t("suppliers:registration_number")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:registration_number")}
          type="text"
          name="registrationNumber"
          register={register}
          errors={errors}
          pattern={/[A-Za-z0-9-]/}
          minLength={3}
          maxLength={50}
        />
        <FormInput
          label={t("suppliers:license_number")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:license_number")}
          type="text"
          name="licenseNumber"
          register={register}
          errors={errors}
          pattern={/[A-Za-z0-9-]/}
          minLength={3}
          maxLength={50}
        />
        <FormInput
          label={t("suppliers:license_expiry_date")}
          labelClass="text-sm text-linkText font-medium"
          type="date"
          name="licenseExpiryDate"
          register={register}
          errors={errors}
        />
        <div>
          <FormInput
            label={t("suppliers:opening_balance")}
            labelClass="text-sm text-linkText font-medium"
            placeholder={t("suppliers:opening_balance")}
            type="number"
            name="openingBalance"
            register={register}
            errors={errors}
            min={0}
            decimal
            decimalPlaces={3}
            maxLength={10}
            disabled={Boolean(existing?.openingBalanceLocked)}
            inputClass={
              existing?.openingBalanceLocked
                ? "disabled:bg-slate-100 dark:disabled:bg-white/5 disabled:text-slate-500"
                : undefined
            }
          />
          <p className="text-xs text-slate-500 dark:text-white/50 mt-1.5">
            {existing?.openingBalanceLocked
              ? t("suppliers:opening_balance_locked_hint")
              : t("suppliers:opening_balance_hint")}
          </p>
          <FormInput
            label={t("suppliers:opening_balance_date")}
            labelClass="text-sm text-linkText font-medium"
            type="date"
            name="openingBalanceDate"
            register={register}
            errors={errors}
          />
          <p className="text-xs text-slate-500 dark:text-white/50 mt-1.5">{t("suppliers:opening_balance_date_hint")}</p>
        </div>

        {supplierType === "Company" && (
          <>
            <h3 className={sectionTitle}>
              {t("suppliers:contact_person_section")}
            </h3>
            <FormInput
              label={t("suppliers:contact_person_name")}
              labelClass="text-sm text-linkText font-medium"
              placeholder={t("suppliers:contact_person_name")}
              type="text"
              name="contactPersonName"
              register={register}
              errors={errors}
              pattern={/[a-zA-Z0-9\s.'&,-]/}
              minLength={2}
              maxLength={100}
            />
            <PhoneNumberInput
              label={t("suppliers:contact_person_phone")}
              name="contactPersonPhone"
              register={register}
              setValue={setValue}
              trigger={trigger}
              errors={errors}
              defPhone={existing?.contactPersonPhone}
              labelClass="text-sm text-linkText font-medium"
              skipValidation
            />
            <FormInput
              label={t("suppliers:contact_person_email")}
              labelClass="text-sm text-linkText font-medium"
              placeholder={t("suppliers:contact_person_email")}
              type="text"
              name="contactPersonEmail"
              register={register}
              errors={errors}
              pattern={/[a-zA-Z0-9.@_+-]/}
              maxLength={100}
            />
            <FormInput
              label={t("suppliers:designation")}
              labelClass="text-sm text-linkText font-medium"
              placeholder={t("suppliers:designation")}
              type="text"
              name="contactPersonDesignation"
              register={register}
              errors={errors}
            />
          </>
        )}

        <h3 className={sectionTitle}>{t("suppliers:bank_details")}</h3>
        <FormInput
          label={t("suppliers:bank_name")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:bank_name")}
          type="text"
          name="bankName"
          register={register}
          errors={errors}
          pattern={/[a-zA-Z0-9\s.'&,-]/}
          minLength={2}
          maxLength={100}
        />
        <FormInput
          label={t("suppliers:account_title")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:account_title")}
          type="text"
          name="accountTitle"
          register={register}
          errors={errors}
          pattern={/[a-zA-Z0-9\s.'&,-]/}
          minLength={2}
          maxLength={100}
        />
        <FormInput
          label={t("suppliers:account_number")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:account_number")}
          type="text"
          name="accountNumber"
          register={register}
          errors={errors}
          pattern={/[A-Za-z0-9-]/}
          minLength={5}
          maxLength={34}
        />
        <FormInput
          label={t("suppliers:iban")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:iban")}
          type="text"
          name="iban"
          register={register}
          errors={errors}
        />
        <FormInput
          label={t("suppliers:branch_code")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:branch_code")}
          type="text"
          name="branchCode"
          register={register}
          errors={errors}
          pattern={/[A-Za-z0-9-]/}
          maxLength={20}
        />
        <FormInput
          label={t("suppliers:swift")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("suppliers:swift")}
          type="text"
          name="swift"
          register={register}
          errors={errors}
          pattern={/[A-Za-z0-9]/}
          minLength={8}
          maxLength={11}
        />
      </div>
    </div>
  );
};

export default SupplierForm;
