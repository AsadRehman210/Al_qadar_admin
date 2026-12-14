import { formatDisplayDate } from "global/helper";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { TabGroup, TabList, Tab, TabPanels, TabPanel } from "@headlessui/react";
import { FiArrowLeft, FiArrowRight, FiEdit2, FiBarChart2, FiStar, FiMessageSquare, FiCheck, FiAlertCircle } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormTextarea from "components/FormTextarea";
import FormInput from "components/FormInput";
import ActionPopup from "components/ActionPopup";
import { SkeletonDetail } from "components/Skeleton";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { appraisalStatusOptions, appraisalCycleOptions } from "global/constant";
import {
  fetchAppraisalById,
  submitAppraisal,
  startAppraisalReview,
  finalizeAppraisal,
  updateAppraisal,
  showCurrentAppraisal,
  showCurrentAppraisalLoading,
  clearCurrentAppraisal,
} from "store/slices/performanceSlice";
import { statusColor, ratingLabelKey, ratingColor, weightedScore } from "../performanceHelpers";
import AuditMeta from "components/AuditMeta";

const { view_performance, edit_performance } = alqadar_role_ids;

const FLOW_STEPS = [
  { key: "Draft", labelKey: "performance:step_draft" },
  { key: "Submitted", labelKey: "performance:step_submitted" },
  { key: "Under Review", labelKey: "performance:step_under_review" },
  { key: "Finalized", labelKey: "performance:step_finalized" },
];

const EDITABLE_STATUSES = ["Draft"];

const StatusFlow = ({ status, t }) => {
  const activeIdx = FLOW_STEPS.findIndex((s) => s.key === status);
  return (
    <div className="flex items-center gap-0 flex-wrap">
      {FLOW_STEPS.map((step, idx) => (
        <div key={step.key} className="flex items-center">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${idx <= activeIdx ? "bg-teal-500 text-white" : "bg-slate-100 dark:bg-white/10 text-slate-400"}`}>
            {idx < activeIdx ? <FiCheck className="h-3 w-3" /> : <span>{idx + 1}.</span>} {t(step.labelKey)}
          </div>
          {idx < FLOW_STEPS.length - 1 && <div className={`h-0.5 w-6 mx-1 ${idx < activeIdx ? "bg-teal-400" : "bg-slate-200 dark:bg-white/10"}`} />}
        </div>
      ))}
    </div>
  );
};

const Stars = ({ rating, max = 5, t }) => {
  const labelKey = ratingLabelKey(rating);
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: max }).map((_, i) => (
        <FiStar key={i} size={15} className={i < (rating || 0) ? "text-amber-400 fill-amber-400" : "text-slate-200 dark:text-white/20"} />
      ))}
      {labelKey && <span className={`text-sm font-bold ml-1 ${ratingColor(rating)}`}>{rating}/5 — {t(labelKey)}</span>}
    </div>
  );
};

const statusTitle = (status) =>
  appraisalStatusOptions.find((o) => o.id === status)?.title || status;

const AppraisalDetail = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isRTL = i18n.language === "ar";
  const confirmRef = useRef();
  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const appraisal = useSelector(showCurrentAppraisal);
  const loading = useSelector(showCurrentAppraisalLoading);

  const [hrComment, setHrComment] = useState("");
  // Reviewer's KPI scores (1–5) while Under Review; the overall rating is
  // their weighted average, calculated by the server.
  const [scores, setScores] = useState({});
  const [savingScores, setSavingScores] = useState(false);
  // Controlled so a refetch (which swaps in the skeleton) doesn't reset the
  // user back to the Overview tab after saving scores.
  const [tabIndex, setTabIndex] = useState(0);
  const [incrementPercent, setIncrementPercent] = useState("");
  const [incrementFrom, setIncrementFrom] = useState("");

  useEffect(() => {
    dispatch(fetchAppraisalById(id));
    return () => dispatch(clearCurrentAppraisal());
  }, [dispatch, id]);

  useEffect(() => {
    if (!appraisal) return;
    setHrComment(appraisal.hrComment || "");
    setScores(Object.fromEntries((appraisal.kpis || []).map((k) => [k.id, k.achievedScore ?? ""])));
  }, [appraisal]);

  const ws = useMemo(() => weightedScore(appraisal?.kpis), [appraisal?.kpis]);
  const allScored = (appraisal?.kpis || []).length > 0 && (appraisal?.kpis || []).every((k) => k.achievedScore != null);
  const scoresDirty = (appraisal?.kpis || []).some((k) => String(scores[k.id] ?? "") !== String(k.achievedScore ?? ""));

  const saveScores = async () => {
    setSavingScores(true);
    try {
      await dispatch(updateAppraisal({
        id,
        data: {
          kpis: (appraisal.kpis || []).map((k) => ({
            id: k.id,
            achievedScore: scores[k.id] === "" ? null : Number(scores[k.id]),
            comments: k.comments,
          })),
        },
      })).unwrap();
      toast.success(t("performance:scores_saved", "Scores saved"));
      await dispatch(fetchAppraisalById(id));
    } catch (err) {
      toast.error(err || t("performance:action_failed"));
    } finally {
      setSavingScores(false);
    }
  };

  const confirmCopy = useMemo(() => {
    switch (pendingAction?.type) {
      case "submit":
        return {
          title: t("performance:confirm_submit_title"),
          description: t("performance:confirm_submit_desc"),
          confirmClass: "!bg-blue-600 hover:!bg-blue-700",
        };
      case "start-review":
        return {
          title: t("performance:confirm_start_review_title"),
          description: t("performance:confirm_start_review_desc"),
          confirmClass: "!bg-amber-500 hover:!bg-amber-600",
        };
      case "finalize":
        return {
          title: t("performance:confirm_finalize_title"),
          description: t("performance:confirm_finalize_desc"),
          confirmClass: "!bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)]",
        };
      default:
        return { title: "", description: "", confirmClass: "" };
    }
  }, [pendingAction, t]);

  const openConfirm = (action) => {
    setPendingAction(action);
    queueMicrotask(() => confirmRef.current?.openModal?.(action));
  };

  const onConfirmAction = async () => {
    if (!pendingAction || !id) return;
    setActionLoading(true);
    try {
      if (pendingAction.type === "submit") {
        await dispatch(submitAppraisal(id)).unwrap();
        toast.success(t("performance:appraisal_submitted_toast"));
      } else if (pendingAction.type === "start-review") {
        await dispatch(startAppraisalReview(id)).unwrap();
        toast.success(t("performance:review_started_toast"));
      } else if (pendingAction.type === "finalize") {
        await dispatch(finalizeAppraisal({
          id,
          hrComment,
          incrementPercent: incrementPercent === "" ? null : Number(incrementPercent),
          incrementEffectiveFrom: incrementPercent === "" ? null : incrementFrom || null,
        })).unwrap();
        toast.success(t("performance:appraisal_finalized_toast"));
      }
      await dispatch(fetchAppraisalById(id));
    } catch (err) {
      toast.error(err || t("performance:action_failed"));
    } finally {
      setActionLoading(false);
      setPendingAction(null);
      confirmRef.current?.closeModal?.();
    }
  };

  if (!checkRoleAuth(view_performance)) return null;

  if (loading && (!appraisal || appraisal.id !== id)) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={4} />
        <SkeletonDetail fields={8} />
      </div>
    );
  }

  if (!appraisal || appraisal.id !== id) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
        <FiAlertCircle size={48} className="text-red-400" />
        <p className="text-lg text-slate-500">{t("performance:not_found")}</p>
        <Button type="button" title={t("back")} onClick={() => navigate("/performance")} btn="primary" />
      </div>
    );
  }

  const canManage = checkRoleAuth(edit_performance);

  const tabCls = ({ selected }) =>
    `flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all outline-none ${selected ? "bg-[var(--color-teal-500)] text-white shadow-sm" : "text-slate-600 dark:text-white/60 hover:bg-slate-100 dark:hover:bg-white/10"}`;

  const cycleLabel = t(appraisalCycleOptions.find((c) => c.id === appraisal.cycle)?.title || appraisal.cycle);

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-6 flex flex-wrap items-start gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/performance")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90 mt-1"
            iconClass="!text-lg"
          />
          <div className="flex-1 min-w-[200px]">
            <div className="flex flex-wrap items-center gap-3 mb-1">
              <h1 className="text-3xl font-bold tracking-tight">{appraisal.employeeName}</h1>
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColor(appraisal.status)}`}>
                {t(statusTitle(appraisal.status))}
              </span>
            </div>
            <p className="text-slate-500 dark:text-white/50 text-sm">
              {appraisal.appraisalNo} · {cycleLabel} {appraisal.year} · {appraisal.department || "—"}
            </p>
          </div>
          <div className="flex gap-2">
            {canManage && appraisal.status === "Draft" && (
              <Button
                type="button"
                title={t("performance:submit_for_review")}
                icon={FiCheck}
                onClick={() => openConfirm({ type: "submit" })}
                className="!rounded-md !bg-blue-600 hover:!bg-blue-700 !border-0 !text-white"
              />
            )}
            {/* Next step is also reachable from the header (it otherwise only
                lives inside the Feedback tab, so the flow looked stuck). */}
            {canManage && appraisal.status === "Submitted" && (
              <Button
                type="button"
                title={t("performance:start_review")}
                icon={FiCheck}
                onClick={() => openConfirm({ type: "start-review" })}
                className="!rounded-md !bg-amber-500 hover:!bg-amber-600 !border-0 !text-white"
              />
            )}
            {canManage && EDITABLE_STATUSES.includes(appraisal.status) && (
              <Button
                type="button"
                title={t("edit")}
                icon={FiEdit2}
                onClick={() => navigate(`/performance/edit/${id}`)}
                btn="primary"
                className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0"
              />
            )}
          </div>
        </div>

        <div className="mb-6 bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-2xl px-5 py-4 overflow-x-auto">
          <StatusFlow status={appraisal.status} t={t} />
        </div>

        <TabGroup selectedIndex={tabIndex} onChange={setTabIndex}>
          <TabList className="flex flex-wrap gap-1 p-1.5 bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 mb-6">
            <Tab className={tabCls}><FiBarChart2 size={14} />{t("performance:overview_tab")}</Tab>
            <Tab className={tabCls}><FiStar size={14} />{t("performance:kpis_tab")}</Tab>
            <Tab className={tabCls}><FiMessageSquare size={14} />{t("performance:feedback_tab")}</Tab>
          </TabList>

          <TabPanels>
            <TabPanel>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {[
                  { label: t("performance:field_cycle"), value: `${cycleLabel} ${appraisal.year}` },
                  { label: t("performance:field_period"), value: appraisal.period || "—" },
                  { label: t("performance:field_reviewer"), value: appraisal.reviewerName || "—" },
                  { label: t("performance:field_submitted"), value: formatDisplayDate(appraisal.submittedAt, "—") },
                  { label: t("performance:field_review_started"), value: formatDisplayDate(appraisal.reviewStartedAt, "—") },
                  { label: t("performance:field_finalized"), value: formatDisplayDate(appraisal.finalizedAt, "—") },
                  { label: t("performance:field_kpi_score"), value: ws ? `${ws} / 5` : t("performance:pending") },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-4">
                    <p className="text-xs text-slate-400 mb-1">{label}</p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{value}</p>
                  </div>
                ))}
                <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-4 md:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <AuditMeta record={appraisal} />
                </div>
              </div>
              {appraisal.overallRating && (
                <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-4">{t("performance:overall_rating")}</h3>
                  <Stars rating={appraisal.overallRating} t={t} />
                </div>
              )}
            </TabPanel>

            <TabPanel>
              <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900 dark:text-white">{t("performance:kpis_goals")}</h3>
                  {ws && <span className="text-sm font-bold text-teal-600">{t("performance:weighted_score")}: {ws} / 5</span>}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs font-medium text-slate-500 dark:text-white/40 border-b border-slate-100 dark:border-white/10">
                        <th className="px-6 py-3">{t("performance:category_label")}</th>
                        <th className="px-4 py-3">{t("performance:col_goal")}</th>
                        <th className="px-4 py-3">{t("performance:col_weight")}</th>
                        <th className="px-4 py-3">{t("performance:col_target")}</th>
                        <th className="px-4 py-3">{t("performance:col_achieved")}</th>
                        <th className="px-4 py-3">{t("performance:col_progress")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(appraisal.kpis || []).map((kpi) => {
                        const rawPct = kpi.achievedScore ? Math.round((kpi.achievedScore / kpi.targetScore) * 100) : 0;
                        const barPct = Math.min(100, rawPct);
                        const catKey = kpi.category
                          ? `performance:kpi_${String(kpi.category).toLowerCase().replace(/\s+/g, "_")}`
                          : null;
                        return (
                          <tr key={kpi.id} className="border-b border-slate-50 dark:border-white/5">
                            <td className="px-6 py-4">
                              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                                {catKey ? t(catKey, { defaultValue: kpi.category }) : "—"}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-slate-700 dark:text-white/80">{kpi.goal}</td>
                            <td className="px-4 py-4 text-slate-500">{kpi.weight}%</td>
                            <td className="px-4 py-4"><Stars rating={kpi.targetScore} t={t} /></td>
                            <td className="px-4 py-4">
                              {canManage && appraisal.status === "Under Review" ? (
                                <select
                                  value={scores[kpi.id] ?? ""}
                                  onChange={(e) => setScores((s) => ({ ...s, [kpi.id]: e.target.value }))}
                                  className="h-9 rounded-lg border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 px-2 text-sm"
                                >
                                  <option value="">—</option>
                                  {[1, 2, 3, 4, 5].map((s) => <option key={s} value={s}>{s}</option>)}
                                </select>
                              ) : kpi.achievedScore ? <Stars rating={kpi.achievedScore} t={t} /> : <span className="text-slate-300 text-xs">{t("performance:pending")}</span>}
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-2">
                                <div className="w-24 h-2 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full ${barPct >= 80 ? "bg-emerald-500" : barPct >= 60 ? "bg-amber-400" : "bg-red-400"}`} style={{ width: `${barPct}%` }} />
                                </div>
                                <span className="text-xs text-slate-500">{rawPct}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {canManage && appraisal.status === "Under Review" && (
                  <div className="px-6 py-4 border-t border-slate-100 dark:border-white/10 flex justify-end">
                    <Button
                      type="button"
                      title={t("performance:save_scores", "Save scores")}
                      loading={savingScores}
                      disabled={savingScores || !scoresDirty}
                      onClick={saveScores}
                      className="!w-auto !rounded-lg !h-10 !px-5 !border-0 !text-white !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] disabled:!opacity-60"
                    />
                  </div>
                )}
              </div>
            </TabPanel>

            <TabPanel>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="space-y-4">
                  <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-3">{t("performance:self_assessment")}</h3>
                    <p className="text-sm text-slate-600 dark:text-white/70 leading-relaxed">{appraisal.selfComment || t("performance:no_self_assessment")}</p>
                  </div>
                  <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-3">{t("performance:manager_comment")}</h3>
                    <p className="text-sm text-slate-600 dark:text-white/70 leading-relaxed">{appraisal.managerComment || t("performance:no_manager_comment")}</p>
                  </div>
                  {canManage && appraisal.status === "Submitted" && (
                    <div className="bg-amber-50 dark:bg-amber-500/10 border-2 border-amber-200 dark:border-amber-500/30 rounded-2xl p-5">
                      <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-3">
                        {t("performance:step_submitted")} → {t("performance:step_under_review")}
                      </p>
                      <Button
                        type="button"
                        title={t("performance:start_review")}
                        icon={FiCheck}
                        onClick={() => openConfirm({ type: "start-review" })}
                        className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-amber-500 hover:!bg-amber-600"
                      />
                    </div>
                  )}
                </div>
                <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-4">{t("performance:hr_final_review")}</h3>
                  {appraisal.status === "Finalized" ? (
                    <div>
                      <Stars rating={appraisal.overallRating} t={t} />
                      <p className="text-xs text-slate-500 mt-1">{t("performance:overall_rating_label")}: {appraisal.overallRating} / 5</p>
                      <p className="text-sm text-slate-600 dark:text-white/70 mt-3 leading-relaxed">{appraisal.hrComment || "—"}</p>
                      {appraisal.salaryRevision && (
                        <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">
                          {t("performance:increment_applied", "Increment applied")}: {appraisal.salaryRevision.percent}% ·{" "}
                          {Number(appraisal.salaryRevision.oldBasic).toLocaleString()} → {Number(appraisal.salaryRevision.newBasic).toLocaleString()}
                          {appraisal.salaryRevision.effectiveFrom ? ` (${formatDisplayDate(appraisal.salaryRevision.effectiveFrom)})` : ""}
                        </p>
                      )}
                    </div>
                  ) : canManage && appraisal.status === "Under Review" ? (
                    <div className="space-y-4">
                      <p className="text-xs text-slate-500 dark:text-white/50 -mt-1">{t("performance:rating_scale_legend")}</p>
                      <div>
                        <label className="text-xs font-medium text-slate-600 dark:text-white/60 mb-2 block">{t("performance:overall_rating_label")}</label>
                        {allScored && ws ? (
                          <div className="flex items-center gap-2">
                            <span className="text-2xl font-bold text-slate-800 dark:text-white">{ws}</span>
                            <span className="text-sm text-slate-400">/ 5</span>
                            <span className={`text-sm font-medium ml-2 ${ratingColor(Number(ws))}`}>{t(ratingLabelKey(Number(ws)))}</span>
                          </div>
                        ) : (
                          <p className="text-sm text-amber-600">{t("performance:score_all_kpis", "Score every KPI (KPIs tab) — the overall rating is their weighted average.")}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <FormInput
                          label={t("performance:increment_percent", "Salary increment % (optional)")}
                          type="number"
                          decimal
                          decimalPlaces={2}
                          min={0}
                          value={incrementPercent}
                          onValueChange={setIncrementPercent}
                          inputClass="!h-10 !rounded-lg"
                        />
                        <FormInput
                          label={t("performance:increment_from", "Effective from")}
                          type="date"
                          value={incrementFrom}
                          onValueChange={setIncrementFrom}
                          disabled={incrementPercent === ""}
                          inputClass="!h-10 !rounded-lg"
                        />
                      </div>
                      <FormTextarea
                        label={t("performance:hr_comment_label")}
                        labelClass="!text-xs font-medium text-slate-600 dark:text-white/60"
                        value={hrComment}
                        onValueChange={setHrComment}
                        rows={4}
                        placeholder={t("performance:hr_comment_placeholder")}
                      />
                      <Button
                        type="button"
                        title={t("performance:finalize_appraisal")}
                        icon={FiCheck}
                        disabled={!allScored || scoresDirty}
                        onClick={() => {
                          if (incrementPercent !== "" && !incrementFrom) {
                            toast.error(t("performance:increment_from_required", "Choose the date the increment takes effect"));
                            return;
                          }
                          openConfirm({ type: "finalize" });
                        }}
                        className="!w-auto !rounded-md !h-10 !px-5 !border-0 !text-white !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)]"
                      />
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">
                      {appraisal.status === "Submitted"
                        ? t("performance:finalize_after_review")
                        : t("performance:pending")}
                    </p>
                  )}
                </div>
              </div>
            </TabPanel>
          </TabPanels>
        </TabGroup>
      </div>

      <ActionPopup
        ref={confirmRef}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirm={t("yes")}
        cancel={t("cancel")}
        loading={actionLoading}
        confirmClass={confirmCopy.confirmClass}
        onClick={onConfirmAction}
      />
    </div>
  );
};

export default AppraisalDetail;
