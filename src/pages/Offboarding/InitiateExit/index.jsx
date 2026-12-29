import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import moment from "moment";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import Button from "components/Button";
import FormInput from "components/FormInput";
import FormTextarea from "components/FormTextarea";
import SelectDropdown from "components/SelectDropdown";
import PaginatedSelectBox from "components/PaginatedSelectBox";
import Datepicker from "components/Datepicker";
import ActionPopup from "components/ActionPopup";
import Calender from "images/icons/calender.png";
import { exitTypeOptions } from "global/constant";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { initiateExit, fetchActiveExitForEmployee } from "store/slices/offboardingSlice";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { toast } from "react-toastify";

const { add_offboarding } = alqadar_role_ids;

const InitiateExit = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const isRTL = i18n.dir() === "rtl";
  const confirmRef = useRef();
  const pendingFormRef = useRef(null);

  const preselectId = searchParams.get("employeeId");

  const [selEmployee, setSelEmployee] = useState(null);
  const [selExitType, setSelExitType] = useState(exitTypeOptions[0]);
  const [selResignationDate, setSelResignationDate] = useState("");
  const [selLastWorkingDay, setSelLastWorkingDay] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadEmployeeOptions = useCallback(async ({ page, size, search }) => {
    // Filtered on the server: filtering a page here could leave it empty, and
    // an empty list never asks for the next page.
    const query = buildQuery({ page, limit: size, search, status: "active,probation" });
    const res = await erpGet(`${erpUrls.employees}?${query}`);
    if (!res?.success) return { options: [], hasNextPage: false };
    const options = (res.result || [])
      .map((e) => ({
        value: e.id,
        label: `${e.first_name || ""} ${e.last_name || ""} (${e.employeeCode || ""})`.trim(),
      }));
    return {
      options,
      hasNextPage: page < (res.total_pages || 0),
    };
  }, []);

  useEffect(() => {
    if (!preselectId) return;
    let cancelled = false;
    (async () => {
      const res = await erpGet(`${erpUrls.employees}/${preselectId}`);
      if (!cancelled && res?.success && res.result) {
        const e = res.result;
        setSelEmployee({
          value: e.id,
          label: `${e.first_name || ""} ${e.last_name || ""} (${e.employeeCode || ""})`.trim(),
        });
      }
    })();
    return () => { cancelled = true; };
  }, [preselectId]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm({
    mode: "onChange",
    defaultValues: { noticePeriodDays: 30, reason: "", notes: "" },
  });

  const noticePeriodDays = watch("noticePeriodDays");

  useEffect(() => {
    if (selResignationDate && noticePeriodDays) {
      const suggested = moment(selResignationDate, "DD-MM-YYYY").add(Number(noticePeriodDays) || 0, "day").format("DD-MM-YYYY");
      setSelLastWorkingDay(suggested);
    }
  }, [selResignationDate, noticePeriodDays]);

  const onSubmit = (data) => {
    if (!selEmployee?.value) {
      toast.error(t("offboarding:select_employee_error"));
      return;
    }
    if (selResignationDate && selLastWorkingDay
      && moment(selLastWorkingDay, "DD-MM-YYYY").isBefore(moment(selResignationDate, "DD-MM-YYYY"))) {
      toast.error(t("offboarding:last_working_after_resignation"));
      return;
    }
    pendingFormRef.current = data;
    queueMicrotask(() => confirmRef.current?.openModal?.(data));
  };

  const onConfirmInitiate = async () => {
    const data = pendingFormRef.current;
    if (!data || !selEmployee?.value) return;
    setSubmitting(true);
    try {
      const active = await dispatch(fetchActiveExitForEmployee(selEmployee.value)).unwrap();
      if (active) {
        toast.error(t("offboarding:already_in_progress"));
        return;
      }
      const toIso = (d) => (d ? moment(d, "DD-MM-YYYY").format("YYYY-MM-DD") : undefined);
      const exit = await dispatch(initiateExit({
        employeeId: selEmployee.value,
        exitType: selExitType?.id,
        reason: data.reason,
        noticePeriodDays: Number(data.noticePeriodDays) || 0,
        resignationDate: toIso(selResignationDate),
        lastWorkingDay: toIso(selLastWorkingDay || data.lastWorkingDay),
      })).unwrap();
      toast.success(t("offboarding:exit_initiated"));
      navigate(`/offboarding/detail/${exit.id}`);
    } catch (err) {
      toast.error(err || t("offboarding:already_in_progress"));
    } finally {
      setSubmitting(false);
      confirmRef.current?.closeModal?.();
      pendingFormRef.current = null;
    }
  };

  if (!checkRoleAuth(add_offboarding)) return null;

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 flex flex-wrap items-center gap-4 dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/offboarding")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90"
            iconClass="!text-lg"
          />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t("offboarding:initiate_exit")}</h1>
            <p className="text-slate-500 dark:text-white/50 text-sm mt-1">{t("offboarding:initiate_exit_desc")}</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white dark:bg-white/10 rounded-3xl border border-slate-200 dark:border-white/20 p-8 border-l-4 !border-l-[var(--color-teal-500)] space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <PaginatedSelectBox
              label={t("offboarding:employee")}
              required
              loadOptions={loadEmployeeOptions}
              value={selEmployee?.value || null}
              selectedOption={selEmployee}
              onOptionChange={setSelEmployee}
              placeholder={t("offboarding:select_employee")}
              searchable
            />
            <SelectDropdown
              label={t("offboarding:exit_type")}
              data={exitTypeOptions}
              selected={selExitType}
              setSelected={setSelExitType}
              hideClear
              classes="!h-[46px] !rounded-md"
            />
            <FormInput
              label={t("offboarding:notice_period_days")}
              name="noticePeriodDays"
              register={register}
              errors={errors}
              type="number"
              min={0}
              max={365}
              required
            />
            <Datepicker
              label={t("offboarding:resignation_date")}
              name="resignationDate"
              errors={errors}
              position="right"
              Icon={Calender}
              register={register}
              trigger={trigger}
              setValue={setValue}
              selected={selResignationDate}
              setSelected={setSelResignationDate}
              defaultValue={false}
            />
            <Datepicker
              label={t("offboarding:last_working_day")}
              required
              name="lastWorkingDay"
              errors={errors}
              position="right"
              Icon={Calender}
              register={register}
              trigger={trigger}
              setValue={setValue}
              selected={selLastWorkingDay}
              setSelected={setSelLastWorkingDay}
              defaultValue={false}
            />
            <div className="md:col-span-2">
              <FormTextarea
                label={t("offboarding:reason")}
                name="reason"
                register={register}
                errors={errors}
                required
                rows={3}
                minLength={{ value: 5, message: "Minimum length is 5 characters" }}
                maxLength={{ value: 500, message: "Maximum length is 500 characters" }}
              />
            </div>
            <div className="md:col-span-2">
              <FormTextarea
                label={t("offboarding:notes")}
                name="notes"
                register={register}
                errors={errors}
                rows={2}
                maxLength={500}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-end">
            <Button
              type="button"
              title={t("cancel")}
              onClick={() => navigate("/offboarding")}
              className="!rounded-md !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white"
            />
            <Button
              type="submit"
              title={t("offboarding:initiate_exit")}
              btn="primary"
              loading={submitting}
              className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0"
            />
          </div>
        </form>
      </div>

      <ActionPopup
        ref={confirmRef}
        title={t("offboarding:confirm_initiate_title")}
        description={t("offboarding:confirm_initiate_desc")}
        confirm={t("yes")}
        cancel={t("cancel")}
        loading={submitting}
        onClick={onConfirmInitiate}
      />
    </div>
  );
};

export default InitiateExit;
