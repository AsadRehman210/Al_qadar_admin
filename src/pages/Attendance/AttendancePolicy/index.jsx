import { localTodayIso } from "global/today";
import { formatDisplayDate } from "global/helper";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { FiArrowLeft, FiArrowRight, FiEdit2, FiEye, FiPlus, FiUsers } from "react-icons/fi";
import Button from "components/Button";
import { SkeletonDetail, SkeletonTable } from "components/Skeleton";
import {
  fetchAttendancePolicies,
  showAttendancePolicies,
  showAttendancePoliciesLoading,
} from "store/slices/attendancePolicySlice";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { labelOf } from "components/AuditMeta";
import GroupTabs from "./GroupTabs";
import GroupPanel from "./GroupPanel";
import useAttendanceGroups from "./useAttendanceGroups";

import { deductionModeOf, isInForce } from "../attendancePolicyStorage";

const { view_attendance_policy, add_attendance_policy, edit_attendance_policy } = alqadar_role_ids;

const AttendancePolicyOverview = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const isRTL = i18n.dir() === "rtl";

  const [params, setParams] = useSearchParams();
  const selected = params.get("group") || "default";
  const { groups, reload } = useAttendanceGroups();
  const group = groups.find((g) => g.id === selected);

  const allPolicies = useSelector(showAttendancePolicies);
  const listLoading = useSelector(showAttendancePoliciesLoading);
  const ofGroup = allPolicies.filter((p) => (p.groupId || "default") === selected);
  const current = ofGroup.find((p) => !p.endDate) || null;
  const previous = ofGroup.filter((p) => p.endDate);

  useEffect(() => {
    dispatch(fetchAttendancePolicies());
  }, [dispatch]);

  if (!checkRoleAuth(view_attendance_policy)) return null;

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0" />
      <div className="relative z-[1] space-y-6">
        <div className="flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/attendance")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 dark:bg-white/10 dark:border-white/20"
            iconClass="!text-lg"
          />
          <div className="flex-1 min-w-[200px]">
            <h1 className="text-2xl font-bold tracking-tight">{t("attendance:attendance_policy")}</h1>
            <p className="text-sm text-mutedForeground mt-1">{t("attendance:attendance_policy_desc")}</p>
          </div>
          {checkRoleAuth(add_attendance_policy) && (
          <Button
            type="button"
            title={t("attendance:create_new_policy")}
            icon={FiPlus}
            btn="primary"
            onClick={() => navigate(selected === "default" ? "/attendance-policy/add" : `/attendance-policy/add?group=${selected}`)}
            className="!w-auto !rounded-lg !h-10 !px-4 !text-white"
            iconClass="h-4 w-4 text-white"
          />
          )}
        </div>

        <GroupTabs groups={groups} selected={selected} onSelect={(id) => setParams({ group: id })} onCreated={reload} />

        {listLoading ? (
          <SkeletonDetail fields={4} />
        ) : current ? (
          <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-6 md:p-8 border-l-4 !border-l-teal-500">
            <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
              <div>
                <span className="inline-block text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 font-semibold mb-2">
                  {t(current.implementedDate && new Date(current.implementedDate).toISOString().slice(0, 10) > localTodayIso() ? "attendance:policy_upcoming" : "attendance:current_policy")}
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{current.name}</h2>
                <p className="text-sm text-slate-500 dark:text-white/60 mt-1">
                  {t(current.implementedDate && new Date(current.implementedDate).toISOString().slice(0, 10) > localTodayIso() ? "attendance:policy_starts_on" : "attendance:policy_active_since", { date: current.implementedDate ? formatDisplayDate(current.implementedDate) : "" })}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/attendance-policy/detail/${current.id}`)}
                  className="h-10 px-4 rounded-lg bg-slate-50 dark:bg-white/10 text-sm font-semibold text-slate-700 dark:text-white flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-white/20"
                >
                  <FiEye className="h-4 w-4" /> {t("view")}
                </button>
                {checkRoleAuth(edit_attendance_policy) && (
                <button
                  type="button"
                  onClick={() => navigate(`/attendance-policy/edit/${current.id}`)}
                  className="h-10 px-4 rounded-lg bg-teal-50 dark:bg-teal-500/10 text-sm font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-500/20"
                >
                  <FiEdit2 className="h-4 w-4" /> {t("edit")}
                </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5">
                <p className="text-xs font-medium text-slate-500 dark:text-white/50 uppercase">
                  {t("attendance:policy_grace_late")}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {current.rules.alwaysPresent ? "—" : `${current.rules.lateGraceMinutes} min`}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5">
                <p className="text-xs font-medium text-slate-500 dark:text-white/50 uppercase">
                  {t("attendance:policy_deduction_mode")}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {current.rules.alwaysPresent
                    ? "—"
                    : deductionModeOf(current.rules) === "fixed"
                      ? `${t("attendance:policy_deduction_fixed")}: ${current.rules.deductionPerMinute}`
                      : t(`attendance:policy_deduction_${deductionModeOf(current.rules)}`)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5">
                <p className="text-xs font-medium text-slate-500 dark:text-white/50 uppercase flex items-center gap-1.5">
                  <FiUsers className="h-3.5 w-3.5" /> {t("attendance:policy_manager_enable")}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {current.rules.managerApprovalEnabled ? t("yes") : t("no")}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5">
                <p className="text-xs font-medium text-slate-500 dark:text-white/50 uppercase">
                  {t("attendance:policy_salary_days_label")}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {current.salaryCalculationDays}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 rounded-2xl p-5 text-sm">
            {selected === "default"
              ? t("attendance:no_active_policy", "No active attendance policy yet. Create one so late/early rules and the salary-calculation days apply.")
              : t("attendance:group_uses_default_rules")}
          </div>
        )}

        <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            {t("attendance:previous_policies_title")}
          </h3>
          <p className="text-sm text-slate-500 dark:text-white/50 mb-5">
            {t("attendance:previous_policies_desc")}
          </p>

          {listLoading ? (
            <SkeletonTable rows={4} columns={3} />
          ) : previous.length === 0 ? (
            <p className="text-sm text-slate-400 dark:text-white/40 py-6 text-center">
              {t("attendance:no_previous_policies")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[500px]">
                <thead>
                  <tr className="bg-[var(--color-teal-500)]">
                    <th className="px-4 py-3 text-start font-semibold text-white/95 first:pl-6 first:rounded-tl-xl">
                      {t("name")}
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-white/95">
                      {t("attendance:implemented_date")}
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-white/95">
                      {t("attendance:end_date")}
                    </th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">
                      {t("created_by")}
                    </th>
                    <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">
                      {t("updated_by")}
                    </th>
                    <th className="px-4 py-3 text-start font-semibold text-white/95 last:pr-6 last:rounded-tr-xl">
                      {t("actions")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {previous.map((policy) => (
                    <tr key={policy.id} className="border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10">
                      <td className="px-4 py-3 pl-6 font-medium text-slate-900 dark:text-white">
                        {policy.name}
                        {policy.implementedDate && new Date(policy.implementedDate).toISOString().slice(0, 10) > localTodayIso() && (
                          <span className="ms-2 inline-block text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 font-semibold">
                            {t("attendance:policy_upcoming")}
                          </span>
                        )}
                        {isInForce(policy, localTodayIso()) && (
                          <span className="ms-2 inline-block text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 font-semibold">
                            {t("attendance:policy_in_force")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-white/70">{policy.implementedDate ? formatDisplayDate(policy.implementedDate) : "-"}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-white/70">{policy.endDate ? formatDisplayDate(policy.endDate) : "-"}</td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(policy, "created") || ""}>
                        {labelOf(policy, "created") || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(policy, "updated") || ""}>
                        {labelOf(policy, "updated") || "—"}
                      </td>
                      <td className="px-4 py-3 pr-6">
                        <button
                          type="button"
                          onClick={() => navigate(`/attendance-policy/detail/${policy.id}`)}
                          className="text-xs font-semibold text-teal-600 dark:text-teal-300 hover:underline flex items-center gap-1"
                        >
                          <FiEye className="h-3.5 w-3.5" /> {t("view")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {group && <GroupPanel key={group.id} group={group} onChanged={reload} />}
      </div>
    </div>
  );
};

export default AttendancePolicyOverview;
