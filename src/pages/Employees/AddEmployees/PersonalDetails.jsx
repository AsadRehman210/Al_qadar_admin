import { useCallback, useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import moment from "moment";
import FormInput from "components/FormInput";
import PhoneNumberInput from "components/PhoneNumberInput";
import SelectDropdown from "components/SelectDropdown";
import PaginatedSelectBox from "components/PaginatedSelectBox";
import Datepicker from "components/Datepicker";
import UploadSingleFile from "components/UploadSingleFile";
import Button from "components/Button";
import Calender from "images/icons/calender.png";
import {
  genderOptions,
  bloodGroupOptions,
  maritalStatusOptions,
} from "global/constant";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";

const isSaudiOption = (opt) =>
  String(opt?.value || "").toUpperCase() === "SA" ||
  /saudi/i.test(String(opt?.label || ""));

const PersonalDetails = ({ setSelectedIndex, setValidValues, existing }) => {
  const { t } = useTranslation();
  const req = (field) => t("employees:field_required", { field, defaultValue: `${field} is required` });

  const [selGender, setSelGender] = useState(
    () => genderOptions.find((g) => g.id === existing?.gender) ?? null,
  );
  const [selBlood, setSelBlood] = useState(
    () => bloodGroupOptions.find((b) => b.id === existing?.blood_group) ?? null,
  );
  const [selMarital, setSelMarital] = useState(
    () => maritalStatusOptions.find((m) => m.id === existing?.marital_status) ?? null,
  );
  const [selDob, setSelDob] = useState(() =>
    existing?.dob ? moment(existing.dob).format("DD-MM-YYYY") : "",
  );
  const [nationalityId, setNationalityId] = useState(null);
  const [nationalityLabel, setNationalityLabel] = useState(null);
  const [selNationalIdExpiry, setSelNationalIdExpiry] = useState(() =>
    existing?.national_id_expiry ? moment(existing.national_id_expiry).format("DD-MM-YYYY") : "",
  );
  const [selWorkPermitExpiry, setSelWorkPermitExpiry] = useState(() =>
    existing?.work_permit_expiry ? moment(existing.work_permit_expiry).format("DD-MM-YYYY") : "",
  );
  const {
    register,
    formState: { errors },
    setValue,
    trigger,
    getFieldState,
    watch,
    getValues,
  } = useFormContext();
  const workPermitNo = watch("work_permit_no");
  const minExpiry = moment().add(1, "day").format("DD-MM-YYYY");

  const maxDob = moment().subtract(18, "years").format("DD-MM-YYYY");
  const minDob = moment().subtract(70, "years").format("DD-MM-YYYY");

  const labels = {
    first_name: t("employees:first_name"),
    last_name: t("employees:last_name"),
    gender: t("employees:gender"),
    dob: t("employees:dob"),
    email: t("email"),
    phone: t("employees:phone"),
    address: t("address"),
    emergency_contact: t("employees:emergency_contact"),
    blood_group: t("employees:blood_group"),
    marital_status: t("employees:marital_status"),
    nationality: t("employees:nationality"),
    national_id: t("employees:national_id"),
    national_id_expiry: t("employees:national_id_expiry"),
    work_permit_no: t("employees:work_permit_no"),
    work_permit_expiry: t("employees:work_permit_expiry"),
  };

  const selNationality = nationalityId
    ? { value: nationalityId, label: nationalityLabel }
    : null;
  const isSaudi = isSaudiOption(selNationality);
  const showWorkPermit = !!selNationality && !isSaudi;

  const loadNationalityOptions = useCallback(async ({ page, size, search }) => {
    const query = buildQuery({ page, limit: size, search });
    const res = await erpGet(`${erpUrls.countries}?${query}`);
    if (!res?.success) return { options: [], hasNextPage: false };
    return {
      options: (res.result || []).map((c) => ({ value: c.id, label: c.name })),
      hasNextPage: page < (res.total_pages || 0),
    };
  }, []);

  const handleNationalityChange = (opt) => {
    setNationalityId(opt?.value ?? null);
    setNationalityLabel(opt?.label ?? null);
    setValue("nationality", opt?.label || "", { shouldValidate: true });
    trigger("nationality");
  };

  // Edit mode: resolve stored nationality name back to {value,label} via search.
  useEffect(() => {
    if (!existing?.nationality) return;
    let cancelled = false;
    const query = buildQuery({ search: existing.nationality, limit: 5 });
    erpGet(`${erpUrls.countries}?${query}`).then((res) => {
      if (cancelled || !res?.success) return;
      const match =
        (res.result || []).find((c) => c.name === existing.nationality) ||
        (res.result || []).find(
          (c) => c.name?.toLowerCase() === String(existing.nationality).toLowerCase(),
        );
      if (match) {
        setNationalityId(match.id);
        setNationalityLabel(match.name);
        setValue("nationality", match.name);
      } else {
        setNationalityId(existing.nationality);
        setNationalityLabel(existing.nationality);
        setValue("nationality", existing.nationality);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [existing?.nationality, setValue]);

  // Generic national ID for all countries (letters + digits, 5–30 chars).
  const validateNationalId = (value) => {
    const id = String(value || "").trim();
    if (!id) return req(labels.national_id);
    if (!/^[A-Za-z0-9]{5,30}$/.test(id)) {
      return t(
        "employees:national_id_invalid",
        "Enter a valid National ID (5–30 letters or numbers)",
      );
    }
    return true;
  };

  const STEP_FIELDS = [
    "first_name",
    "last_name",
    "gender",
    "dob",
    "email",
    "phone",
    "address",
    "emergency_contact",
    "nationality",
    "national_id",
  ];

  const onNext = async (e) => {
    e.preventDefault();
    const valid = await trigger(STEP_FIELDS);
    const phoneDigits = String(getValues("phone") || "").replace(/\D/g, "");
    const emergencyDigits = String(getValues("emergency_contact") || "").replace(/\D/g, "");
    if (phoneDigits && emergencyDigits && phoneDigits === emergencyDigits) {
      toast.error(t("employees:emergency_must_differ", "Emergency contact must be different from phone"));
      return;
    }
    if (workPermitNo && !selWorkPermitExpiry) {
      toast.error(req(labels.work_permit_expiry));
      return;
    }
    if (valid) {
      setValidValues(1);
      setSelectedIndex(1);
    } else {
      const invalidFields = STEP_FIELDS.filter((f) => getFieldState(f).invalid);
      toast.error(
        invalidFields.length
          ? `${t("employees:fill_required_fields")} ${invalidFields.map((f) => labels[f] || f).join(", ")}`
          : t("employees:fill_required_fields"),
      );
    }
  };

  return (
    <form onSubmit={onNext} className="w-full">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="col-span-full">
          <UploadSingleFile
            name="image"
            register={register}
            setValue={setValue}
            trigger={trigger}
            defaultValue={null}
          />
        </div>
        <FormInput
          label={labels.first_name}
          name="first_name"
          register={register}
          errors={errors}
          required={req(labels.first_name)}
          placeholder={t("employees:enter_first_name", "Enter first name")}
          pattern={/[a-zA-Z\s.'-]/}
          minLength={2}
          maxLength={100}
        />
        <FormInput
          label={labels.last_name}
          name="last_name"
          register={register}
          errors={errors}
          required={req(labels.last_name)}
          placeholder={t("employees:enter_last_name", "Enter last name")}
          pattern={/[a-zA-Z\s.'-]/}
          minLength={2}
          maxLength={100}
        />
        <SelectDropdown
          label={labels.gender}
          data={genderOptions}
          selected={selGender}
          setSelected={setSelGender}
          name="gender"
          valueKey="id"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          required={req(labels.gender)}
          placeholder={t("employees:select_gender", "Select gender")}
        />
        <div className="relative">
          <Datepicker
            label={labels.dob}
            name="dob"
            errors={errors}
            position="right"
            Icon={Calender}
            register={register}
            required={req(labels.dob)}
            max={maxDob}
            min={minDob}
            currentDate={maxDob}
            trigger={trigger}
            setValue={setValue}
            selected={selDob}
            setSelected={setSelDob}
            defaultValue={false}
            isDefaultSelection={false}
            placeholder={t("employees:select_dob", "Select date of birth")}
          />
        </div>
        <FormInput
          label={labels.email}
          name="email"
          register={register}
          errors={errors}
          required={req(labels.email)}
          placeholder={t("employees:enter_email", "Enter email")}
        />
        <PhoneNumberInput
          label={labels.phone}
          name="phone"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          defPhone={existing?.phone}
          required={req(labels.phone)}
          placeholder={t("employees:enter_phone", "Enter phone number")}
        />
        <FormInput
          label={labels.address}
          name="address"
          register={register}
          errors={errors}
          wrapperClass="col-span-full"
          required={req(labels.address)}
          placeholder={t("employees:enter_address", "Enter address")}
          pattern={/[\p{L}\p{N}\s.,'#/()&:;-]/u}
          minLength={5}
          maxLength={255}
        />
        <PhoneNumberInput
          label={labels.emergency_contact}
          name="emergency_contact"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          defPhone={existing?.emergency_contact}
          required={req(labels.emergency_contact)}
          placeholder={t("employees:enter_emergency_contact", "Enter emergency contact")}
        />
        <SelectDropdown
          label={labels.blood_group}
          data={bloodGroupOptions}
          selected={selBlood}
          setSelected={setSelBlood}
          name="blood_group"
          valueKey="id"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          placeholder={t("employees:select_blood_group", "Select blood group")}
        />
        <SelectDropdown
          label={labels.marital_status}
          data={maritalStatusOptions}
          selected={selMarital}
          setSelected={setSelMarital}
          name="marital_status"
          valueKey="id"
          register={register}
          setValue={setValue}
          trigger={trigger}
          errors={errors}
          placeholder={t("employees:select_marital_status", "Select marital status")}
        />
        <div>
          <PaginatedSelectBox
            label={labels.nationality}
            required
            loadOptions={loadNationalityOptions}
            value={nationalityId}
            selectedOption={selNationality}
            onOptionChange={handleNationalityChange}
            placeholder={t("select_nationality")}
            emptyMessage={t("no_nationality_found")}
            searchable
            clearable
            searchPlaceholder={t("search")}
            errorMessage={errors?.nationality?.message}
          />
          <input
            type="hidden"
            {...register("nationality", {
              required: req(labels.nationality),
            })}
          />
        </div>
        <FormInput
          label={labels.national_id}
          name="national_id"
          register={register}
          errors={errors}
          required={req(labels.national_id)}
          placeholder={t("employees:enter_national_id", "Enter national ID")}
          pattern={/[A-Za-z0-9]/}
          minLength={5}
          maxLength={30}
          validate={validateNationalId}
          helperText={t(
            "employees:national_id_hint",
            "National ID / passport / equivalent ID for any country (5–30 characters)",
          )}
        />
        <div className="relative">
          <Datepicker
            label={labels.national_id_expiry}
            name="national_id_expiry"
            errors={errors}
            position="right"
            Icon={Calender}
            register={register}
            trigger={trigger}
            setValue={setValue}
            selected={selNationalIdExpiry}
            setSelected={setSelNationalIdExpiry}
            defaultValue={false}
            min={minExpiry}
            minErrorMessage={t("employees:expiry_after_today", "Expiry date must be after today")}
            placeholder={t("employees:select_national_id_expiry", "Select national ID expiry")}
          />
        </div>
        {showWorkPermit && (
          <>
            <FormInput
              label={labels.work_permit_no}
              name="work_permit_no"
              register={register}
              errors={errors}
              defaultValue=""
              placeholder={t("employees:enter_work_permit_no", "Enter work permit / visa number")}
              pattern={/[A-Za-z0-9\-_]/}
              minLength={2}
              maxLength={100}
            />
            <div className="relative">
              <Datepicker
                label={labels.work_permit_expiry}
                name="work_permit_expiry"
                errors={errors}
                position="right"
                Icon={Calender}
                register={register}
                trigger={trigger}
                setValue={setValue}
                selected={selWorkPermitExpiry}
                setSelected={setSelWorkPermitExpiry}
                defaultValue={false}
                required={workPermitNo ? req(labels.work_permit_expiry) : false}
                min={minExpiry}
                minErrorMessage={t("employees:expiry_after_today", "Expiry date must be after today")}
                placeholder={t("employees:select_work_permit_expiry", "Select work permit expiry")}
              />
            </div>
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-3 justify-end mt-7 pt-6 border-t border-slate-200 dark:border-white/20">
        <Button
          type="submit"
          title={t("next")}
          btn="primary"
          className="!rounded-md !h-11 !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0"
        />
      </div>
    </form>
  );
};

export default PersonalDetails;
