import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { showUserData } from "store/slices/uniqueSlice";
import Error from "images/icons/error.png";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import "./index.css";
import { t } from "i18next";
import { t as i18nT } from "i18next";

export default function PhoneNumberInput({
  country,
  name,
  register,
  required,
  errors,
  label,
  labelClass,
  setValue,
  disabled,
  readonly,
  defPhone,
  inputClass,
  trigger,
  isReset,
  // Controlled mode (no react-hook-form): `value` in, `onChange(phone)` out,
  // `error` shown under the field. Used when `register` is not passed.
  value,
  onChange,
  error,
  // A secondary/fallback number (e.g. emergency contact) shouldn't be
  // silently discarded just because libphonenumber doesn't recognize it as
  // a strictly valid number for the selected country — that's appropriate
  // for the primary phone (which is the record's real identity), not for
  // an optional backup contact where any reasonable digits are fine.
  skipValidation,
  placeholder,
}) {
  const [code, setCode] = useState("");
  // Default country = this tenant's country (session tenant.countryCode, set
  // from Settings > Company), unless the caller passes one. Saudi Arabia
  // when the tenant has no country yet.
  const tenantCountry = useSelector(showUserData)?.tenant?.countryCode;
  const defaultCountry = (country || tenantCountry || "sa").toLowerCase();
  const controlled = !register;
  const emit = (v) => {
    if (setValue && name) setValue(name, v, { shouldValidate: true });
    if (trigger && name) trigger(name);
    onChange?.(v);
  };
  const initialPhone = controlled ? value : defPhone;

  // Add this effect to sync with defPhone changes
  useEffect(() => {
    if (initialPhone) {
      const formattedPhone = initialPhone.startsWith("+")
        ? initialPhone
        : `+${initialPhone}`;
      setCode((cur) => (cur === formattedPhone ? cur : formattedPhone));
      if (!controlled && setValue) setValue(name, formattedPhone, { shouldValidate: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPhone, name, setValue, isReset]);

  useEffect(() => {
    if (isReset) {
      setCode("");
    }
  }, [isReset]);

  const changePhone = (phone, countryData) => {
    // Only the country's dial code left = nothing entered.
    const onlyDialCode = countryData?.dialCode && String(phone || "").replace(/\D/g, "") === String(countryData.dialCode);
    if (!phone || onlyDialCode) {
      // Keep the dial code on screen (so the chosen country stays) but store nothing.
      setCode(phone ? (phone.startsWith("+") ? phone : `+${phone}`) : "");
      emit("");
      return;
    }

    const formattedPhone = phone.startsWith("+") ? phone : `+${phone}`;

    // Keep what was typed: an incomplete/invalid number is reported as
    // "invalid" by the field's own validate rule (it used to be blanked, which
    // then showed a misleading "is required").
    setCode(formattedPhone);
    emit(formattedPhone);
  };

  const getErrorMessage = () => {
    if (!name) return null;
    const nameParts = name.split(/[[\].]+/).filter(Boolean);
    let error = errors;
    for (const part of nameParts) {
      error = error?.[part];
      if (!error) break;
    }
    return error?.message;
  };

  const errorMessage = error || getErrorMessage();

  return (
    <div>
      {label && (
        <label
          className={`text-sm text-linkText font-medium leading-6 mb-1 block ${
            labelClass || ""
          }`}
        >
          {label} {required && <span className="text-[#EC1212]">*</span>}
        </label>
      )}

      {/* Hidden input for RHF control */}
      {register && (
      <input
        type="hidden"
        {...register(name, {
          required: required
            ? (typeof required === "string" ? required : t("phone_number_required"))
            : false,
          validate: (v) => {
            // Only the dial code ("+966") counts as empty.
            const digits = String(v || "").replace(/\D/g, "");
            if (!v || digits.length <= 4) return true;
            if (skipValidation) return true;
            return Boolean(parsePhoneNumberFromString(String(v))?.isValid()) || t("phone_number_invalid", "Enter a valid phone number");
          },
        })}
        value={code || ""}
      />
      )}

      <div
        dir="ltr"
        className={`flex items-stretch h-10 rounded-md transition duration-300 ${inputClass} border ${
          errorMessage ? "border-red" : "border-[#E0E5F2]"
        } hover:border-primary focus:border-primary`}
      >
        <div className="grow">
          <PhoneInput
            country={defaultCountry}
            value={code}
            onChange={changePhone}
            inputProps={{
              name: "phone",
              disabled,
              readOnly: readonly,
              placeholder: placeholder || undefined,
            }}
            enableSearch
            placeholder={placeholder}
          />
        </div>
      </div>

      {errorMessage && (
        <p className="text-red text-xs flex items-center gap-2 mt-1 font-medium">
          <img src={Error} alt={i18nT("ui_error")} />
          {errorMessage}
        </p>
      )}
    </div>
  );
}
