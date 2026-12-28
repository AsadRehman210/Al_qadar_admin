import EmptyResult from "components/EmptyResult";
import { FiInbox } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import { skillProficiencyOptions, skillTypeOptions } from "global/constant";
import dayjs from "dayjs";
import { Card, Table, Badge, TD, TR } from "./ui";

// Dates come back from the API as full ISO timestamps (e.g.
// "2026-08-02T00:00:00.000Z") — display just the date, not the time/TZ.
const fmtDate = (d) => (d ? dayjs(d).format("DD/MM/YYYY") : "");

const QualificationTab = ({ data }) => {
  const { t } = useTranslation();
  const optionLabel = (options, id) => {
    const title = options.find((o) => o.id === id)?.title;
    return title ? t(title) : id;
  };

  const educationList = Array.isArray(data?.education)
    ? data.education.filter((e) => e?.degree_name || e?.institute_university)
    : data?.education
      ? [{ degree_name: data.education, institute_university: "", field_major: "", percentage_cgpa: "" }]
      : [];

  const certificateList = Array.isArray(data?.certificates)
    ? data.certificates.filter((c) => c?.certificate_name || c?.issuing_organization)
    : data?.certifications
      ? data.certifications.split(",").map((c) => ({ certificate_name: c.trim(), issuing_organization: "" }))
      : [];

  const skillList = Array.isArray(data?.skills)
    ? data.skills.filter((s) => s?.skill_name)
    : data?.skills
      ? data.skills.split(",").map((s) => ({ skill_name: s.trim(), proficiency_level: "", skill_type: "" }))
      : [];

  const today = dayjs().startOf("day");
  const expiryBadge = (cert) => {
    if (cert.no_expiry) return <Badge>{t("employees:no_expiry")}</Badge>;
    if (!cert.expiry_date) return "-";
    const expired = dayjs(String(cert.expiry_date).slice(0, 10)).isBefore(today);
    return (
      <Badge tone={expired ? "red" : "green"}>
        {t(expired ? "employees:expired_on" : "employees:valid_till", { date: fmtDate(cert.expiry_date) })}
      </Badge>
    );
  };

  return (
    <div className="space-y-4">
      <Card title={t("employees:education")}>
        {educationList.length === 0 ? (
          <EmptyResult compact icon={FiInbox} title={t("employees:no_education_added")} />
        ) : (
          <Table
            columns={[
              t("employees:degree_name"),
              t("employees:field_major"),
              t("employees:board_university"),
              t("employees:country_city"),
              t("employees:end_date_passing_year"),
              t("employees:percentage_cgpa"),
            ]}
          >
            {educationList.map((edu, index) => (
              <tr key={index} className={TR}>
                <td className={`${TD} font-semibold`}>{edu.degree_name || "-"}</td>
                <td className={TD}>{edu.field_major || "-"}</td>
                <td className={TD}>{[edu.institute_university, edu.board_university].filter(Boolean).join(" • ") || "-"}</td>
                <td className={TD}>{edu.country_city || "-"}</td>
                <td className={TD}>{fmtDate(edu.end_date) || "-"}</td>
                <td className={TD}>{edu.percentage_cgpa || "-"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title={t("employees:certifications")}>
        {certificateList.length === 0 ? (
          <EmptyResult compact icon={FiInbox} title={t("employees:no_certifications_added")} />
        ) : (
          <Table
            columns={[
              t("employees:certificate_name"),
              t("employees:issuing_organization"),
              t("employees:certificate_id"),
              t("employees:issue_date"),
              t("employees:expiry_date"),
            ]}
          >
            {certificateList.map((cert, index) => (
              <tr key={index} className={TR}>
                <td className={`${TD} font-semibold`}>{cert.certificate_name || "-"}</td>
                <td className={TD}>{cert.issuing_organization || "-"}</td>
                <td className={TD}>{cert.certificate_id || "-"}</td>
                <td className={TD}>{fmtDate(cert.issue_date) || "-"}</td>
                <td className={TD}>{expiryBadge(cert)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title={t("employees:skills")}>
        {skillList.length === 0 ? (
          <EmptyResult compact icon={FiInbox} title={t("employees:no_skills_added")} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {skillList.map((skill, index) => (
              <div key={index} className="rounded-xl border border-slate-200 dark:border-white/15 px-3.5 py-2.5">
                <p className="font-semibold text-slate-900 dark:text-white">{skill.skill_name}</p>
                <p className="text-xs text-slate-500 dark:text-white/60 mt-0.5">
                  {[
                    optionLabel(skillProficiencyOptions, skill.proficiency_level),
                    optionLabel(skillTypeOptions, skill.skill_type),
                    skill.years_experience || skill.years_experience === 0
                      ? `${t("employees:years_experience")}: ${skill.years_experience}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export default QualificationTab;
