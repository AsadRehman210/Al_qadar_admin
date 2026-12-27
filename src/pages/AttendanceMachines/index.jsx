import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { FiPlus } from "react-icons/fi";
import Button from "components/Button";
import Checkboxes from "components/Checkboxes";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { SkeletonCards } from "components/Skeleton";
import { erpGet, erpPost, erpPut, erpDelete } from "api/erpClient";
import { erpUrls, ERP_BASE_URL } from "global/config";
import { makeLoader } from "global/dropdownLoaders";
import { checkRoleAuth, formatDisplayDate } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";

const { view_attendance_device, add_attendance_device, edit_attendance_device, delete_attendance_device } = alqadar_role_ids;

/** Who a machine is set up for: the Super Admin picks Admin and Merchant, an Admin picks a Merchant, a Merchant only looks. */
const PORTAL = "admin";

const URL_BASE = "/attendance-device";
const EMPTY = { name: "", brand: "", deviceModel: "", connection: "", serialNumber: "", codeField: "code", timeField: "time", allowedIp: "", isActive: true };
const card = "bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-6";
const muted = "text-sm text-slate-500 dark:text-white/60";
const link = "text-sm font-semibold underline text-teal-700 dark:text-teal-300";

const accountOption = (a) => ({ value: a.id || a._id, label: a.companyName || a.name });

/** The server's address as a machine has to be told it. */
const server = () => new URL(ERP_BASE_URL, window.location.origin);

const SetupSteps = ({ device }) => {
  const { t } = useTranslation();
  const url = server();
  return (
    <div className={`${muted} rounded-xl bg-slate-50 dark:bg-white/5 p-3 space-y-1 break-words`}>
      {device.connection === "zkteco" ? (
        <p>{t("device_steps_zkteco", { host: url.hostname, port: url.port || (url.protocol === "https:" ? "443" : "80") })}</p>
      ) : (
        <>
          <p>{t("device_steps_http")}</p>
          <code dir="ltr" className="block text-xs">POST {url.origin}/device/punches · X-Device-Key: …</code>
          <code dir="ltr" className="block text-xs">{`{"records":[{"${device.codeField}":"15","${device.timeField}":"2026-01-31 09:00"}]}`}</code>
        </>
      )}
    </div>
  );
};

const DeviceForm = ({ initial, onClose, onSaved }) => {
  const { t } = useTranslation();
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [admin, setAdmin] = useState(null);
  const [merchant, setMerchant] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const adminLoader = useMemo(() => makeLoader(erpUrls.admins, accountOption), []);
  const adminId = admin?.id;
  const merchantLoader = useMemo(() => makeLoader(erpUrls.merchants, accountOption, () => (adminId ? { adminId } : {})), [adminId]);
  const connections = [
    { id: "zkteco", title: "device_connection_zkteco" },
    { id: "http", title: "device_connection_http" },
  ];

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    const body = { ...form, adminId: admin?.id, merchantId: merchant?.id };
    const response = initial?.id ? await erpPut(`${URL_BASE}/${initial.id}`, body) : await erpPost(URL_BASE, body);
    setSaving(false);
    if (!response?.success) return toast.error(response?.message || t("something_went_wrong"));
    return onSaved(response.result);
  };

  const input = (key, label, extra = {}) => <FormInput label={t(label)} value={form[key] || ""} onValueChange={set(key)} {...extra} />;

  return (
    <form onSubmit={save} className={`${card} grid grid-cols-1 md:grid-cols-2 gap-4`}>
      {!initial?.id && PORTAL === "super_admin" && (
        <ApiSelectDropdown
          label={t("device_admin")}
          loadOptions={adminLoader}
          selected={admin || {}}
          setSelected={(v) => {
            setAdmin(v?.id ? v : null);
            setMerchant(null);
          }}
        />
      )}
      {!initial?.id && (
        <ApiSelectDropdown
          label={t(PORTAL === "super_admin" ? "device_merchant_optional" : "device_merchant")}
          loadOptions={merchantLoader}
          reloadKey={adminId}
          disabled={PORTAL === "super_admin" && !adminId}
          selected={merchant || {}}
          setSelected={(v) => setMerchant(v?.id ? v : null)}
        />
      )}
      {input("name", "device_name", { maxLength: 100 })}
      {input("brand", "device_brand", { maxLength: 60 })}
      {input("deviceModel", "device_model", { maxLength: 60 })}
      <SelectDropdown
        label={t("device_connection")}
        data={connections}
        selected={connections.find((c) => c.id === form.connection) || {}}
        setSelected={(v) => set("connection")(v?.id || "")}
      />
      {form.connection === "zkteco" && input("serialNumber", "device_serial", { maxLength: 60 })}
      {form.connection === "http" && input("codeField", "device_code_field", { maxLength: 60 })}
      {form.connection === "http" && input("timeField", "device_time_field", { maxLength: 60 })}
      {input("allowedIp", "device_allowed_ip", { maxLength: 45 })}
      <div className="md:col-span-2">
        <Checkboxes enabled={form.isActive} onChange={set("isActive")} label={t("device_active")} labelClass="text-sm text-slate-800 dark:text-white" />
      </div>
      <div className="md:col-span-2 flex justify-end gap-3">
        <Button type="button" title={t("cancel")} btn="secondary" onClick={onClose} className="!w-auto" />
        <Button type="submit" title={t("save")} btn="primary" disabled={saving} loading={saving} className="!w-auto !text-white" />
      </div>
    </form>
  );
};

const AttendanceMachines = () => {
  const { t } = useTranslation();
  const [devices, setDevices] = useState(null);
  const [editing, setEditing] = useState(null);
  const [newKey, setNewKey] = useState("");
  const [open, setOpen] = useState({});
  const [unmatched, setUnmatched] = useState({});
  const [confirmDelete, setConfirmDelete] = useState("");

  const load = useCallback(async () => {
    const response = await erpGet(URL_BASE);
    setDevices(response?.success ? response.result || [] : []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!checkRoleAuth(view_attendance_device)) return null;

  const failed = (response) => {
    if (response?.success) return false;
    toast.error(response?.message || t("something_went_wrong"));
    return true;
  };

  const saved = (result) => {
    setEditing(null);
    setNewKey(result?.key || "");
    toast.success(t("device_saved"));
    load();
  };

  const showUnmatched = async (device) => {
    const response = await erpGet(`${URL_BASE}/${device.id}/unmatched`);
    if (!failed(response)) setUnmatched((prev) => ({ ...prev, [device.id]: response.result || [] }));
  };

  const retry = async (device) => {
    const response = await erpPost(`${URL_BASE}/${device.id}/retry`, {});
    if (failed(response)) return;
    toast.success(t("device_retried", { accepted: response.result.accepted, unmatched: response.result.unmatched }));
    setUnmatched((prev) => ({ ...prev, [device.id]: undefined }));
    load();
  };

  const remove = async (device) => {
    if (confirmDelete !== device.id) return setConfirmDelete(device.id);
    const response = await erpDelete(`${URL_BASE}/${device.id}`);
    if (!failed(response)) load();
    return setConfirmDelete("");
  };

  const renew = async (device) => {
    const response = await erpPost(`${URL_BASE}/${device.id}/key`, {});
    if (!failed(response)) setNewKey(response.result.key);
  };

  const when = (value) => (value ? `${formatDisplayDate(value)} ${new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : t("device_never"));
  const mayAdd = PORTAL !== "merchant" && checkRoleAuth(add_attendance_device);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 dark:text-white">
        <div className="flex-1 min-w-[220px]">
          <h1 className="text-3xl font-bold tracking-tight">{t("device_title")}</h1>
          <p className="text-mutedForeground">{t(PORTAL === "merchant" ? "device_desc_view" : "device_desc")}</p>
        </div>
        {mayAdd && !editing && <Button type="button" title={t("device_add")} icon={FiPlus} btn="primary" onClick={() => setEditing({})} className="!w-auto !text-white" />}
      </div>

      {newKey && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200 space-y-2">
          <p>{t("device_key_once")}</p>
          <code dir="ltr" className="block break-all select-all font-semibold">{newKey}</code>
          <button type="button" className={link} onClick={() => setNewKey("")}>{t("device_key_copied")}</button>
        </div>
      )}

      {editing && <DeviceForm key={editing.id || "new"} initial={editing} onClose={() => setEditing(null)} onSaved={saved} />}

      {!devices ? (
        <SkeletonCards count={2} columns="grid-cols-1 lg:grid-cols-2" />
      ) : devices.length === 0 ? (
        <div className={`${card} text-center ${muted}`}>{t("device_none")}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {devices.map((device) => (
            <div key={device.id} className={`${card} space-y-3`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{device.name}</p>
                  <p className={muted}>{[device.ownerName, device.brand, device.deviceModel, device.serialNumber].filter(Boolean).join(" · ")}</p>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full ${device.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
                  {t(device.isActive ? "device_on" : "device_off")}
                </span>
              </div>
              <p className={muted}>
                {t(`device_connection_${device.connection}`)}
                <br />
                {t("device_last_seen")}: {when(device.lastSeenAt)} · {t("device_last_punch")}: {when(device.lastPunchAt)}
              </p>

              <div className="flex flex-wrap gap-4">
                <button type="button" className={link} onClick={() => setOpen((prev) => ({ ...prev, [device.id]: !prev[device.id] }))}>{t("device_how")}</button>
                {device.unmatched > 0 && (
                  <button type="button" className="text-sm font-semibold underline text-amber-700 dark:text-amber-300" onClick={() => showUnmatched(device)}>
                    {t("device_unmatched", { count: device.unmatched })}
                  </button>
                )}
                {device.canEdit && checkRoleAuth(edit_attendance_device) && (
                  <button type="button" className={link} onClick={() => setEditing(device)}>{t("edit")}</button>
                )}
                {device.canEdit && device.connection === "http" && checkRoleAuth(edit_attendance_device) && (
                  <button type="button" className={link} onClick={() => renew(device)}>{t("device_new_key")}</button>
                )}
                {device.canEdit && checkRoleAuth(delete_attendance_device) && (
                  <button type="button" className="text-sm font-semibold underline text-red-600" onClick={() => remove(device)}>
                    {t(confirmDelete === device.id ? "device_delete_confirm" : "delete")}
                  </button>
                )}
              </div>

              {open[device.id] && <SetupSteps device={device} />}
              {unmatched[device.id] && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 p-3 space-y-2">
                  <p className={muted}>{t("device_unmatched_help")}</p>
                  {unmatched[device.id].map((row) => (
                    <p key={row.code} className="text-sm text-slate-800 dark:text-white">
                      <b>{row.code}</b> — {t("device_punches", { count: row.punches })} ({formatDisplayDate(row.first)} → {formatDisplayDate(row.last)})
                    </p>
                  ))}
                  <Button type="button" title={t("device_retry")} btn="secondary" onClick={() => retry(device)} className="!w-auto" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AttendanceMachines;
