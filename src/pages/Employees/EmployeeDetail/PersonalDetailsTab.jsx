import { useTranslation } from "react-i18next";
import { t as i18nT } from "i18next";
import { genderOptions, bloodGroupOptions, maritalStatusOptions } from "global/constant";
import { expiryStateOf } from "./expiry";

const EXPIRY_BADGE = {
  expired: { key: "orgHr:expired", className: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" },
  soon: { key: "orgHr:expiring_soon", className: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" },
};

const DetailCard = ({ title, badge, rows }) => {
  const { t } = useTranslation();
  return (
    <section className="rounded-3xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 px-6 py-4">
      <h3 className="flex items-center justify-between gap-3 text-base font-bold text-slate-900 dark:text-white mb-1">
        {title}
        {badge}
      </h3>
      <dl className="divide-y divide-slate-100 dark:divide-white/10">
        {rows.map(({ label, value, ltr, expiry }) => {
          const state = expiry === undefined ? null : expiryStateOf(expiry);
          return (
            <div key={label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-slate-500 dark:text-white/60">{label}</dt>
              <dd className="flex flex-wrap items-center justify-end gap-2 font-semibold text-slate-900 dark:text-white text-end min-w-0 break-words">
                <span dir={ltr ? "ltr" : "auto"}>{value || "-"}</span>
                {state && (
                  <span className={`whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-bold ${EXPIRY_BADGE[state].className}`}>
                    {t(EXPIRY_BADGE[state].key)}
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
};

const PersonalDetailsTab = ({ data }) => {
  const { t } = useTranslation();

  const optionLabel = (options, id) => {
    const title = options.find((o) => o.id === id)?.title;
    return title ? t(title) : id;
  };

  const isSaudiNational =
    data?.nationality_type === "Saudi" || /saudi/i.test(String(data?.nationality || ""));
  const showAuthorization = Boolean(data?.nationality || data?.work_permit_no);
  const showPermit = showAuthorization && (!isSaudiNational || Boolean(data?.work_permit_no));

  const personalRows = [
    { label: t("employees:gender"), value: optionLabel(genderOptions, data?.gender) },
    { label: t("employees:dob"), value: data?.dob },
    { label: t("employees:blood_group"), value: bloodGroupOptions.find((o) => o.id === data?.blood_group)?.title || data?.blood_group },
    { label: t("employees:marital_status"), value: optionLabel(maritalStatusOptions, data?.marital_status) },
    { label: t("employees:nationality"), value: data?.nationality },
  ];

  const identityRows = [
    { label: t("employees:national_id"), value: data?.national_id, ltr: true },
    { label: t("employees:national_id_expiry"), value: data?.national_id_expiry, expiry: data?.national_id_expiry_raw },
    ...(showPermit
      ? [
          { label: t("employees:work_permit_no"), value: data?.work_permit_no, ltr: true },
          { label: t("employees:work_permit_expiry"), value: data?.work_permit_expiry, expiry: data?.work_permit_expiry_raw },
        ]
      : []),
    { label: t("employees:emergency_contact"), value: data?.emergency_contact, ltr: true },
    { label: t("address"), value: data?.address },
  ];

  const badge = showAuthorization && (
    <span
      className={`whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${
        isSaudiNational ? "bg-emerald-100 text-emerald-700" : "bg-purple-100 text-purple-700"
      }`}
    >
      {isSaudiNational ? i18nT("ui_saudi") : i18nT("ui_expatriate")}
    </span>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <DetailCard title={t("employees:personal_details")} rows={personalRows} />
      <DetailCard title={t("employees:identity_contact")} badge={badge} rows={identityRows} />
    </div>
  );
};

export default PersonalDetailsTab;
