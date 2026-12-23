import { RegisterOtp } from "assets";
import Button from "components/Button";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const SendOtp = ({
  timeLeft,
  sendOtp,
  title,
  description,
  titleClass,
  descClass,
  onSubmit,
  status,
}) => {
  const { t } = useTranslation();
  const inputRefs = useRef([]);
  const [isOtpComplete, setIsOtpComplete] = useState(false);
  // Convert seconds to MM:SS format
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const syncComplete = () =>
    setIsOtpComplete(inputRefs.current.every((input) => input && input.value.length === 1));

  // Typing keeps one digit per box; a pasted or auto-filled code spreads
  // across the following boxes.
  const fill = (text, index) => {
    const digits = String(text).replace(/\D/g, "").slice(0, 6 - index);
    digits.split("").forEach((d, i) => {
      inputRefs.current[index + i].value = d;
    });
    if (digits) inputRefs.current[Math.min(index + digits.length, 5)].focus();
  };

  const handleChange = (e, index) => {
    const value = e.target.value.replace(/\D/g, "");
    e.target.value = "";
    if (value) fill(value, index);
    syncComplete();
  };

  const handlePaste = (e, index) => {
    e.preventDefault();
    fill(e.clipboardData.getData("text"), index);
    syncComplete();
  };

  const handleKeyDown = (e, index) => {
    if (e.key === "Backspace" && !e.target.value && index > 0) {
      inputRefs.current[index - 1].focus();
    }
  };

  const handleOtp = () => {
    const otp = inputRefs.current.map((input) => input.value).join("");
    if (onSubmit) {
      onSubmit(otp);
    }
  };

  return (
    <>
      <h2
        className={`${
          titleClass || ""
        } self-start text-3xl font-medium tracking-tight text-[#2B3674] leading-[56px] mt-4`}
      >
        {title || ""}
      </h2>
      <p className={`${descClass || "text-black"} text-sm font-normal`}>
        {description || ""}
      </p>
      <div className="py-4 text-center">
        <img
          src={RegisterOtp}
          alt="RegisterOtp"
          className="size-[118px] m-auto"
        />
        <div dir="ltr" className="flex gap-2 items-center justify-center mt-6">
          {[0, 1, 2, 3, 4, 5].map((_, index) => (
            <input
              key={index}
              ref={(el) => (inputRefs.current[index] = el)}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={t("auth_digit", { n: index + 1, defaultValue: "Digit {{n}}" })}
              onFocus={(e) => e.target.select()}
              onPaste={(e) => handlePaste(e, index)}
              className="h-12 w-full min-w-0 max-w-[3rem] border border-white/20 bg-white/10 text-white rounded-xl text-center text-lg"
              onChange={(e) => handleChange(e, index)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            />
          ))}
        </div>
        {/* Pass timer state to child component */}
        <div className="mt-5 text-white text-3xl">
          {timeLeft ? formatTime(timeLeft) : "0:00"}
        </div>
        <p className="text-white/60 text-sm font-normal mt-4">
          {t("auth_no_code", { defaultValue: "Didn\u2019t receive code?" })}{" "}
          <button
            type="button"
            onClick={sendOtp}
            disabled={timeLeft > 0}
            className="text-white disabled:opacity-50 !font-bold inline-block disabled:cursor-not-allowed"
          >
            {t("auth_resend", { defaultValue: "Resend Code" })}
          </button>
        </p>
      </div>
      <Button
        type="button"
        title={t("auth_continue", { defaultValue: "Continue" })}
        loading={status}
        disabled={status || !isOtpComplete}
        onClick={handleOtp}
        btn="primary"
        className="w-full"
      />
    </>
  );
};

export default SendOtp;
