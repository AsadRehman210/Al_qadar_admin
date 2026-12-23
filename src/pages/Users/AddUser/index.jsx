import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import Button from "components/Button";
import PhoneNumberInput from "components/PhoneNumberInput";
import { SkeletonDetail } from "components/Skeleton";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadEmployees, loadActiveRoles, fetchEmployeeOption, toSelected } from "global/dropdownLoaders";
import { erpGet } from "api/erpClient";
import { erpUrls } from "global/config";
import {
  createUser,
  updateUser,
  fetchUserById,
  clearCurrentUser,
  showCurrentErpUser,
  showCurrentErpUserLoading,
  showErpUserSaving,
} from "store/slices/userSlice";
import { userRoleStatusOptions } from "global/constant";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";

const { add_user, edit_user } = alqadar_role_ids;

const AddUser = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const editData = useSelector(showCurrentErpUser);
  const loadingEdit = useSelector(showCurrentErpUserLoading);
  const saving = useSelector(showErpUserSaving);
  // Both pickers are paginated + server-searched.
  const roleLoader = useMemo(() => loadActiveRoles(), []);
  // Linking a user to an Employee record makes self-service (Apply Leave /
  // Loan / Expense / Request) file for that employee, and lets them act as
  // manager for the employees who report to it. Terminated/resigned are out.
  const employeeLoader = useMemo(
    () => loadEmployees({ status: "active,probation,retired,absconding" }),
    [],
  );
  const [linkedEmployee, setLinkedEmployee] = useState(null);

  const [role, setRole] = useState(null);
  const [selStatus, setSelStatus] = useState(null);

  const {
    register,
    handleSubmit,
    setValue,
    trigger,
    watch,
    setError,
    formState: { errors },
  } = useForm({ mode: "onChange" });

  useEffect(() => {
    if (id) dispatch(fetchUserById(id));
    return () => dispatch(clearCurrentUser());
  }, [id, dispatch]);

  useEffect(() => {
    if (id && editData?.id) {
      setValue("first_name", editData.first_name || "");
      setValue("last_name", editData.last_name || "");
      setValue("email", editData.email || "");
      setValue("phone", editData.phone || "");
      setSelStatus(userRoleStatusOptions.find((o) => o.id === editData.status) || userRoleStatusOptions[0]);
    }
  }, [id, editData, setValue]);

  // Edit: show the saved role / linked employee by id (one lookup each).
  useEffect(() => {
    if (!id || !editData?.roleId) return;
    // The user record already carries its role's name (populated roleId).
    if (editData.roleName) {
      setRole({ id: editData.roleId, title: editData.roleName });
      return;
    }
    let alive = true;
    erpGet(`${erpUrls.roles}/${editData.roleId}`)
      .then((res) => {
        if (alive && res?.success && res.result) setRole({ id: res.result.id, title: res.result.role_name });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id, editData?.roleId, editData?.roleName]);

  useEffect(() => {
    if (!id || !editData?.employeeId) return;
    let alive = true;
    fetchEmployeeOption(String(editData.employeeId)).then((opt) => alive && opt && setLinkedEmployee(toSelected(opt)));
    return () => {
      alive = false;
    };
  }, [id, editData?.employeeId]);

  const onSubmit = async (field) => {
    if (!role?.id) {
      toast.error(t("select_role"));
      return;
    }
    if (field.password && field.password !== field.confirm_password) {
      setError("confirm_password", { type: "manual", message: t("password_does_not_match") });
      return;
    }
    if (!id && !field.password) {
      setError("password", { type: "manual", message: t("enter_password") });
      return;
    }

    if (!selStatus?.id) {
      toast.error(t("select_status"));
      return;
    }

    const payload = {
      first_name: field.first_name.trim(),
      last_name: field.last_name?.trim() || "",
      email: field.email.trim(),
      phone: field.phone || "",
      roleId: role.id,
      status: selStatus.id,
      employeeId: linkedEmployee?.id || null,
    };
    if (field.password) payload.password = field.password;

    try {
      if (id) await dispatch(updateUser({ id, data: payload })).unwrap();
      else await dispatch(createUser(payload)).unwrap();
      toast.success(id ? t("updated_successfully") : t("added_successfully"));
      navigate("/users");
    } catch (e) {
      toast.error(e || t("something_went_wrong"));
    }
  };

  if ((id && !checkRoleAuth(edit_user)) || (!id && !checkRoleAuth(add_user))) return null;

  if (id && loadingEdit) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={8} />
      </div>
    );
  }

  const passwordValue = watch("password");

  return (
    <div className="relative">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight dark:text-white">
          {id ? t("edit_user") : t("add_user")}
        </h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7">
          <div className="grid md:grid-cols-2 gap-6">
            <FormInput
              label={t("first_name")}
              labelClass="text-linkText"
              placeholder={t("enter_first_name")}
              type="text"
              name="first_name"
              errors={errors}
              register={register}
              required={t("enter_first_name")}
              pattern={/^[a-zA-Z\s\-/]*$/}
            />
            <FormInput
              label={t("last_name")}
              labelClass="text-linkText"
              placeholder={t("enter_last_name")}
              type="text"
              name="last_name"
              errors={errors}
              register={register}
              pattern={/^[a-zA-Z\s\-/]*$/}
            />
            <FormInput
              label={t("email")}
              labelClass="text-linkText"
              placeholder={t("enter_email")}
              type="text"
              name="email"
              errors={errors}
              register={register}
              required={t("enter_email")}
            />
            <PhoneNumberInput
              name="phone"
              label={t("mobile_number")}
              errors={errors}
              register={register}
              setValue={setValue}
              trigger={trigger}
              labelClass="text-linkText"
              defPhone={editData?.phone}
            />
            <ApiSelectDropdown
              label="role"
              labelClass="text-linkText"
              loadOptions={roleLoader}
              selected={role || {}}
              setSelected={setRole}
              classes="!h-[46px] !rounded-lg"
              placeholder={t("select_here")}
              name="roleId"
              errors={errors}
              register={register}
              required={t("select_role")}
              setValue={setValue}
              trigger={trigger}
              valueKey="id"
            />
            <SelectDropdown
              label="status"
              labelClass="text-linkText"
              data={userRoleStatusOptions}
              selected={selStatus || {}}
              setSelected={setSelStatus}
              placeholder={t("select_here")}
              classes="!h-[46px] !rounded-lg"
            />
            <ApiSelectDropdown
              label={t("linked_employee", "Linked Employee (optional)")}
              labelClass="text-linkText"
              loadOptions={employeeLoader}
              selected={linkedEmployee || {}}
              setSelected={(v) => setLinkedEmployee(v?.id ? v : null)}
              classes="!h-[46px] !rounded-lg"
              placeholder={t("select_here")}
            />
            <FormInput
              label={t("password")}
              labelClass="text-linkText"
              placeholder={t("enter_password")}
              type="password"
              name="password"
              errors={errors}
              register={register}
              required={!id ? t("enter_password") : ""}
            />
            <FormInput
              label={t("confirm_password")}
              labelClass="text-linkText"
              placeholder={t("enter_confirm_password")}
              type="password"
              name="confirm_password"
              errors={errors}
              register={register}
              required={!id || passwordValue ? t("enter_confirm_password") : ""}
            />
          </div>
        </div>

        <div className="flex gap-4 justify-end">
          <Button type="button" title={t("cancel")} onClick={() => navigate("/users")} />
          <Button
            type="submit"
            title={id ? t("update_user") : t("add_user")}
            btn="primary"
            loading={saving}
            disabled={saving}
            className="!bg-gradient-to-br !from-teal-500 !to-teal-600 !text-white !border-0"
          />
        </div>
      </form>
    </div>
  );
};

export default AddUser;
