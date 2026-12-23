import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import PhoneNumberInput from "components/PhoneNumberInput";
import CountryCitySelect from "components/CountryCitySelect";
import {
  customerSegmentOptions,
  customerTypeOptions,
  customerStatusOptions,
} from "global/constant";

const BasicInfoTab = ({ existing }) => {
  const {
    register,
    setValue,
    watch,
    trigger,
    formState: { errors },
  } = useFormContext();
  const { t } = useTranslation();

  const [selCustomerType, setSelCustomerType] = useState(() => customerTypeOptions[0]);
  const [selSegment, setSelSegment] = useState(() => customerSegmentOptions[0]);
  const [selStatus, setSelStatus] = useState(() => customerStatusOptions[0]);

  const customerTypeVal = watch("customerType");
  const segmentVal = watch("customerSegment");
  const statusVal = watch("status");

  useEffect(() => {
    if (customerTypeVal == null || customerTypeVal === "") return;
    const opt =
      customerTypeOptions.find((o) => o.id === customerTypeVal) ||
      customerTypeOptions[0];
    setSelCustomerType(opt);
  }, [customerTypeVal]);

  useEffect(() => {
    if (segmentVal == null || segmentVal === "") return;
    const opt =
      customerSegmentOptions.find((o) => o.id === segmentVal) || customerSegmentOptions[0];
    setSelSegment(opt);
  }, [segmentVal]);

  useEffect(() => {
    if (statusVal == null || statusVal === "") return;
    const opt =
      customerStatusOptions.find((o) => o.id === statusVal) || customerStatusOptions[0];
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <FormInput
          label={t("customers:name")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("customers:name")}
          type="text"
          name="name"
          register={register}
          required={t("customers:name_required")}
          errors={errors}
          pattern={/[a-zA-Z0-9\s.'&,-]/}
          minLength={2}
          maxLength={100}
        />
        <FormInput
          label={t("customers:email")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("customers:email")}
          type="text"
          name="email"
          register={register}
          errors={errors}
        />
        <PhoneNumberInput
          label={t("customers:phone")}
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
          label={t("customers:emergency_phone")}
          name="emergencyPhone"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          defPhone={existing?.emergencyPhone}
          labelClass="text-sm text-linkText font-medium"
          skipValidation
        />
        <SelectDropdown
          label={t("customers:customer_type")}
          data={customerTypeOptions}
          selected={selCustomerType}
          setSelected={setSelCustomerType}
          name="customerType"
          register={register}
          setValue={setValue}
          trigger={trigger}
          valueKey="id"
          errors={errors}
          required={t("customers:select_customer_type")}
        />
        <FormInput
          label={t("customers:company_name")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("customers:company_name")}
          type="text"
          name="companyName"
          register={register}
          errors={errors}
          pattern={/[a-zA-Z0-9\s.'&,-]/}
          minLength={2}
          maxLength={100}
        />
        <SelectDropdown
          label={t("customers:business_type")}
          data={customerSegmentOptions}
          selected={selSegment}
          setSelected={setSelSegment}
          name="customerSegment"
          register={register}
          setValue={setValue}
          trigger={trigger}
          valueKey="id"
          errors={errors}
          required={t("customers:select_business_type")}
        />
        <SelectDropdown
          label={t("customers:status")}
          data={customerStatusOptions}
          selected={selStatus}
          setSelected={setSelStatus}
          name="status"
          register={register}
          setValue={setValue}
          trigger={trigger}
          valueKey="id"
          errors={errors}
          required={t("customers:select_status")}
        />
        <FormInput
          label={t("customers:address")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("customers:address")}
          type="text"
          name="address"
          register={register}
          required={t("customers:address_required")}
          errors={errors}
          maxLength={100}
        />
        <CountryCitySelect
          boxLabel
          ns="customers"
          country={countryVal}
          city={cityVal}
          onChange={handleGeoChange}
        />
        <input type="hidden" {...register("country")} />
        <input type="hidden" {...register("city")} />
        <FormInput
          label={t("customers:tax_number")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("customers:tax_number")}
          type="text"
          name="taxNumber"
          register={register}
          errors={errors}
          pattern={/[A-Za-z0-9-]/}
          minLength={3}
          maxLength={50}
        />
        <FormInput
          label={t("customers:registration_number")}
          labelClass="text-sm text-linkText font-medium"
          placeholder={t("customers:registration_number")}
          type="text"
          name="registrationNumber"
          register={register}
          errors={errors}
          pattern={/[A-Za-z0-9-]/}
          minLength={3}
          maxLength={50}
        />
        <div>
          <FormInput
            label={t("customers:opening_balance")}
            labelClass="text-sm text-linkText font-medium"
            placeholder={t("customers:opening_balance")}
            type="number"
            name="openingBalance"
            register={register}
            errors={errors}
            min={0}
            decimal
            decimalPlaces={2}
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
              ? t("customers:opening_balance_locked_hint")
              : t("customers:opening_balance_hint")}
          </p>
          <FormInput
            label={t("customers:opening_balance_date")}
            labelClass="text-sm text-linkText font-medium"
            type="date"
            name="openingBalanceDate"
            register={register}
            errors={errors}
          />
          <p className="text-xs text-slate-500 dark:text-white/50 mt-1.5">{t("customers:opening_balance_date_hint")}</p>
        </div>
      </div>
    </div>
  );
};

export default BasicInfoTab;
