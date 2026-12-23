import { Helmet } from "react-helmet";
import Button from "components/Button";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  showStatus,
  loginErp,
  setStatus,
  showBranding,
} from "store/slices/authSlice";
import { clearUserData } from "store/slices/uniqueSlice";
import { toast } from "react-toastify";
import { useForm } from "react-hook-form";
import FormInput from "components/FormInput";
import { LogoFull } from "assets";
import ImageWithFallback from "components/ImageWithFallback";
import "./Login.css";

const Login = () => {
  const { t } = useTranslation();
  const [loginError, setLoginError] = useState("");
  const status = useSelector(showStatus);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const showBrandingData = useSelector(showBranding);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isValid },
  } = useForm({
    mode: "onChange",
  });
  const handleLogin = async (field) => {
    setLoginError("");
    // Sent exactly as typed: a password may start or end with a space.
    const password = field.password ?? "";
    dispatch(clearUserData());
    try {
      await dispatch(loginErp({ email: field.email, password })).unwrap();
      toast.success(t("auth_login_success", { defaultValue: "Login successful." }));
      navigate("/dashboard");
      dispatch(setStatus(false));
    } catch (err) {
      const msg = typeof err === "string" ? err : err?.message || t("auth_login_failed", { defaultValue: "Login failed" });
      setLoginError(msg);
      toast.error(msg);
      dispatch(setStatus(false));
    }
  };

  return (
    <>
      <Helmet>
        <title>Al-Qadar | Login</title>
      </Helmet>
      <div className="login-page">
        <div className="login-bg">
          <div className="login-shape login-shape-1" />
          <div className="login-shape login-shape-2" />
          <div className="login-shape login-shape-3" />
          <div className="login-grid" />
        </div>

        <div className="login-content">
          <div className="login-card">
            <div className="login-card-glow" />
            <div className="login-header">
              <div className="login-logo">
                {showBrandingData?.primary_logo ? (
                  <ImageWithFallback
                    src={showBrandingData.primary_logo}
                    className="login-logo-img"
                    fallbackSrc={LogoFull}
                    alt={showBrandingData?.organizationData?.name}
                  />
                ) : (
                  <>
                    <span className="login-logo-icon">AQ</span>
                    <span className="login-logo-text">Al-Qadar</span>
                  </>
                )}
              </div>
              <p className="login-subtitle">{t("auth_sign_in_subtitle", { defaultValue: "Sign in to your account" })}</p>
            </div>

            <form onSubmit={handleSubmit(handleLogin)} className="login-form">
              {loginError && <div className="login-error">{loginError}</div>}
              <FormInput
                label={t("auth_email", { defaultValue: "Email" })}
                placeholder="name@company.com"
                type="email"
                name="email"
                errors={errors}
                register={register}
                required={t("auth_enter_email", { defaultValue: "Enter your email" })}
                labelClass="!text-white"
                inputClass="!bg-white/10 !border-white/20 !text-white placeholder:!text-white/50 focus:!border-teal-400"
              />
              <FormInput
                label={t("auth_password", { defaultValue: "Password" })}
                placeholder={t("auth_enter_password", { defaultValue: "Enter your password" })}
                type="password"
                name="password"
                errors={errors}
                register={register}
                required={t("auth_enter_password", { defaultValue: "Enter your password" })}
                skipPasswordStrength
                getValues={getValues}
                labelClass="!text-white"
                inputClass="!bg-white/10 !border-white/20 !text-white placeholder:!text-white/50 focus:!border-teal-400"
              />
              <div className="login-options">
                <div className="flex flex-row flex-wrap items-center justify-end gap-3 w-full">
                  <Link
                    to="/forget-password"
                    className="login-forgot-link shrink-0"
                  >
                    {t("forgot_password?", { defaultValue: "Forgot password?" })}
                  </Link>
                </div>
              </div>
              <Button
                type="submit"
                title={t("auth_sign_in", { defaultValue: "Sign In" })}
                btn="primary"
                loading={status}
                disabled={status || !isValid}
                className="!w-full !h-[52px] border-none"
              />
            </form>

            <p className="login-footer">
              {t("auth_no_account", { defaultValue: "Don't have an account? Please contact your administrator." })}
            </p>
          </div>

          <div className="login-welcome">
            <h1>{t("auth_welcome", { defaultValue: "Welcome back" })}</h1>
            <p>
              {t("auth_welcome_text", { defaultValue: "Manage your workforce, attendance, payroll and more from one place." })}
            </p>
            <ul className="login-features">
              <li>{t("auth_feature_employees", { defaultValue: "Employee management" })}</li>
              <li>{t("auth_feature_leave", { defaultValue: "Leave & attendance" })}</li>
              <li>{t("auth_feature_payroll", { defaultValue: "Payroll & reports" })}</li>
            </ul>
          </div>
        </div>
      </div>
    </>
  );
};

export default Login;
