import { useEffect, useRef, useState } from "react";
import usePager from "hooks/usePager";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { FiArrowLeft, FiArrowRight, FiEdit2, FiTrash2, FiArrowUp, FiArrowDown } from "react-icons/fi";
import { IoAdd } from "react-icons/io5";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import Button from "components/Button";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import ActionPopup from "components/ActionPopup";
import Table from "components/Table";
import TableState from "components/TableState";
import { onboardingTaskCategoryOptions } from "global/constant";
import {
  fetchOnboardingTemplates,
  showOnboardingTemplates,
  showOnboardingTemplatesLoading,
  createOnboardingTemplate,
  updateOnboardingTemplate,
  deleteOnboardingTemplate,
  reorderOnboardingTemplates,
} from "store/slices/onboardingSlice";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { labelOf } from "components/AuditMeta";

const { view_onboarding_template, add_onboarding_template, edit_onboarding_template, delete_onboarding_template } = alqadar_role_ids;

const TaskTemplateForm = ({ existing, onDone }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [selCategory, setSelCategory] = useState(
    onboardingTaskCategoryOptions.find((c) => c.id === existing?.category) || onboardingTaskCategoryOptions[0],
  );
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { label: existing?.label || "" },
  });

  const onSubmit = async (data) => {
    if (!selCategory?.id) {
      toast.error(t("hrhub:category_required"));
      return;
    }
    const payload = { label: data.label, category: selCategory.id, required: data.required === true || data.required === "on" };
    try {
      if (existing) await dispatch(updateOnboardingTemplate({ id: existing.id, data: payload })).unwrap();
      else await dispatch(createOnboardingTemplate(payload)).unwrap();
    } catch (err) {
      // Keep the form open so nothing typed is lost.
      toast.error(typeof err === "string" && err ? err : t("hrhub:task_save_failed", { defaultValue: "Could not save the task." }));
      return;
    }
    onDone?.();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-3 gap-4 p-6 border border-slate-200 dark:border-white/20 rounded-2xl bg-slate-50 dark:bg-white/5">
      <FormInput
        label={t("hrhub:task_label")}
        name="label"
        register={register}
        errors={errors}
        required
        className="md:col-span-2"
        pattern={/[a-zA-Z0-9\s.'-]/}
        minLength={2}
        maxLength={100}
      />
      <SelectDropdown label="hrhub:task_category" data={onboardingTaskCategoryOptions} selected={selCategory} setSelected={(v) => setSelCategory(v || onboardingTaskCategoryOptions[0])} required hideClear />
      <label className="flex items-center gap-2 cursor-pointer text-sm md:col-span-3">
        <input type="checkbox" {...register("required")} defaultChecked={existing?.required !== false} className="rounded accent-teal-500" />
        <span className="text-linkText">{t("hrhub:task_required")}</span>
      </label>
      <div className="md:col-span-3 flex gap-3 justify-end pt-2 border-t border-slate-200 dark:border-white/20">
        <Button type="button" title={t("cancel")} onClick={onDone} className="!rounded-lg !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white" />
        <Button type="submit" title={t("save")} btn="primary" className="!rounded-lg !bg-teal-500 !border-0" />
      </div>
    </form>
  );
};

const TaskTemplates = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const deleteRef = useRef();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const isRTL = i18n.dir() === "rtl";

  const list = useSelector(showOnboardingTemplates);
  const loading = useSelector(showOnboardingTemplatesLoading);

  useEffect(() => {
    dispatch(fetchOnboardingTemplates());
  }, [dispatch]);

  const paginate = usePager(10);

  if (!checkRoleAuth(view_onboarding_template)) return null;

  const move = (id, direction) => {
    const idx = list.findIndex((row) => row.id === id);
    const swapWith = direction === "up" ? idx - 1 : idx + 1;
    if (idx < 0 || swapWith < 0 || swapWith >= list.length) return;
    const orderedIds = list.map((row) => row.id);
    [orderedIds[idx], orderedIds[swapWith]] = [orderedIds[swapWith], orderedIds[idx]];
    dispatch(reorderOnboardingTemplates(orderedIds));
  };

  const categoryTitle = (categoryId) => {
    const opt = onboardingTaskCategoryOptions.find((c) => c.id === categoryId);
    return opt ? t(opt.title) : categoryId;
  };

  const paged = paginate(list);

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1] space-y-6">
        <div className="flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/onboarding")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md bg-white border border-slate-200 hover:bg-slate-50 hover:text-teal-700 dark:bg-white/10 dark:border-white/20 dark:hover:text-teal-300"
            iconClass="!text-lg"
          />
          <div className="flex-1 min-w-[200px]">
            <h1 className="text-3xl font-bold tracking-tight">{t("hrhub:manage_checklist")}</h1>
            <p className="text-mutedForeground">{t("hrhub:manage_checklist_desc")}</p>
          </div>
          {checkRoleAuth(add_onboarding_template) && (
            <Button
              type="button"
              title={t("hrhub:add_task")}
              icon={IoAdd}
              iconClass="h-4 w-4 text-white"
              btn="primary"
              onClick={() => { setEditing(null); setShowForm(true); }}
              className="!w-auto !rounded-md !h-10 !px-4 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600"
            />
          )}
        </div>

        {showForm && (editing ? checkRoleAuth(edit_onboarding_template) : checkRoleAuth(add_onboarding_template)) && (
          <TaskTemplateForm
            existing={editing}
            onDone={() => { setShowForm(false); setEditing(null); }}
          />
        )}

        <Table className="overflow-hidden">
          <div className="min-w-[900px]">
            <table className="w-full border-collapse text-sm mb-0">
              <thead>
                <tr className="bg-[var(--color-teal-500)] border-none">
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pl-6 rounded-tl-md">{t("hrhub:order")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("hrhub:task_label")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("hrhub:task_category")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("hrhub:task_required")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("status")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("created_by")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("updated_by")}</th>
                  <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pr-6 rounded-tr-md">{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                <TableState loading={loading} data={list} colSpan={8}>
                  {paged.rows.map((tpl, idx) => (
                    <tr
                      key={tpl.id}
                      className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0"
                    >
                      <td className="px-4 py-4 align-middle pl-6">
                        <div className="flex items-center gap-1">
                          {checkRoleAuth(edit_onboarding_template) && (
                            <>
                              <button type="button" disabled={paged.offset + idx === 0} onClick={() => move(tpl.id, "up")} className="disabled:opacity-20 text-slate-500 hover:text-teal-600 dark:hover:text-teal-300">
                                <FiArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" disabled={paged.offset + idx === list.length - 1} onClick={() => move(tpl.id, "down")} className="disabled:opacity-20 text-slate-500 hover:text-teal-600 dark:hover:text-teal-300">
                                <FiArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 align-middle font-semibold text-slate-900 dark:text-white">{tpl.label}</td>
                      <td className="px-4 py-4 align-middle">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-white/70">
                          {categoryTitle(tpl.category)}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${tpl.required ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-white/50"}`}>
                          {tpl.required ? t("hrhub:required") : t("hrhub:optional")}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-middle">
                        {checkRoleAuth(edit_onboarding_template) ? (
                          <button
                            type="button"
                            onClick={() => dispatch(updateOnboardingTemplate({ id: tpl.id, data: { active: !tpl.active } })).unwrap().catch((err) => toast.error(typeof err === "string" && err ? err : t("hrhub:task_save_failed", { defaultValue: "Could not save the task." })))}
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${tpl.active ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-white/50"}`}
                          >
                            {tpl.active ? t("active") : t("inactive")}
                          </button>
                        ) : (
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${tpl.active ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-white/50"}`}>
                            {tpl.active ? t("active") : t("inactive")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(tpl, "created") || ""}>
                        {labelOf(tpl, "created") || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(tpl, "updated") || ""}>
                        {labelOf(tpl, "updated") || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle pr-6">
                        <div className="flex items-center gap-2 text-slate-500 dark:text-white/80">
                          {checkRoleAuth(edit_onboarding_template) && (
                            <button type="button" onClick={() => { setEditing(tpl); setShowForm(true); }} className="hover:text-teal-600 dark:hover:text-teal-300" title={t("edit")}>
                              <FiEdit2 className="h-4 w-4" />
                            </button>
                          )}
                          {checkRoleAuth(delete_onboarding_template) && (
                            <button
                              type="button"
                              onClick={() => { setDeletingId(tpl.id); deleteRef.current?.openModal?.(tpl); }}
                              className="hover:text-red-600 dark:hover:text-red-400"
                              title={t("delete")}
                            >
                              <FiTrash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </TableState>
              </tbody>
            </table>
          </div>
        </Table>
        {paged.pager}
      </div>

      <ActionPopup
        ref={deleteRef}
        title={t("hrhub:delete_task")}
        description={t("hrhub:confirm_delete_task")}
        confirm={t("yes")}
        cancel={t("cancel")}
        onClick={() => {
          if (deletingId) dispatch(deleteOnboardingTemplate(deletingId));
          deleteRef.current?.closeModal?.();
        }}
      />
    </div>
  );
};

export default TaskTemplates;
