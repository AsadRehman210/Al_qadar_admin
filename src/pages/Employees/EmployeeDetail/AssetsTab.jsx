import EmptyResult from "components/EmptyResult";
import usePager from "hooks/usePager";
import { FiUsers, FiBox } from "react-icons/fi";
import { formatDisplayDate } from "global/helper";
import { localTodayIso } from "global/today";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { FiPackage } from "react-icons/fi";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { makeLoader } from "global/dropdownLoaders";
import { erpUrls } from "global/config";
import FormInput from "components/FormInput";
import Button from "components/Button";
import {
  fetchAssetsByQuery,
  assignAsset,
  returnAsset,
} from "store/slices/assetSlice";
import { SkeletonCards, SkeletonList } from "components/Skeleton";
import { tv } from "global/translateValue";
import { Card, Table, Badge, TD, TR, LINK } from "./ui";

const today = () => localTodayIso();

const statusClass = (s) => {
  const m = {
    "In use": "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
    "In storage": "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
    Maintenance: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
    Disposed: "bg-slate-200 text-slate-700 dark:bg-white/15 dark:text-white/70",
  };
  return m[s] || m["In use"];
};

/**
 * Employee-side view into the Assets module — same assign/return actions
 * as Assets → AssetDetail, just entered from the employee's own page so HR
 * doesn't have to go find the right asset first.
 */
const AssetsTab = ({ data }) => {
  const pageAssigned = usePager(10, data?.id);
  const pagePast = usePager(10, data?.id);
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [showAssign, setShowAssign] = useState(false);
  const [assetPick, setAssetPick] = useState(null);
  const [assignDate, setAssignDate] = useState(today());
  const [assignNotes, setAssignNotes] = useState("");
  const [returningId, setReturningId] = useState(null);
  const [returnDate, setReturnDate] = useState(today());
  const [returnReason, setReturnReason] = useState("");

  const employeeId = data?.id;
  const [assignedAssets, setAssignedAssets] = useState([]);
  // Unassigned assets picker: paginated + server-searched; `pickerKey`
  // bumps after every reload so it drops options that were just assigned.
  const unassignedLoader = useMemo(
    () => makeLoader(erpUrls.assets, (a) => ({ value: a.id, label: `${a.name} (${a.assetTag})` }), { unassignedOnly: true }),
    [],
  );
  const [pickerKey, setPickerKey] = useState(0);
  const [historyAssets, setHistoryAssets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadEmployeeAssets = async () => {
    if (!employeeId) return;
    setIsLoading(true);
    try {
      const [assigned, history] = await Promise.all([
        dispatch(fetchAssetsByQuery({ assignedToId: employeeId })).unwrap(),
        dispatch(fetchAssetsByQuery({ historyEmployeeId: employeeId })).unwrap(),
      ]);
      setAssignedAssets(assigned || []);
      setHistoryAssets(history || []);
    } catch {
      setAssignedAssets([]);
      setHistoryAssets([]);
    } finally {
      setPickerKey((k) => k + 1);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEmployeeAssets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId, dispatch]);

  // Past assignments — an asset can vanish from `assignedAssets` once
  // returned, but the employee's history with it shouldn't disappear too.
  const pastAssignments = useMemo(
    () =>
      historyAssets.flatMap((asset) =>
        (asset.assignmentHistory || [])
          .filter((h) => h.employeeId === employeeId && h.returnDate)
          .map((h) => ({ asset, entry: h })),
      ),
    [historyAssets, employeeId],
  );

  const handleAssign = async () => {
    if (!assetPick) return;
    try {
      await dispatch(assignAsset({ id: assetPick.id, data: { employeeId, assignedDate: assignDate, notes: assignNotes } })).unwrap();
      toast.success(t("employees:asset_assigned"));
      setShowAssign(false);
      setAssetPick(null);
      setAssignNotes("");
      await loadEmployeeAssets();
    } catch (message) {
      toast.error(message || t("employees:action_failed"));
    }
  };

  const openReturn = (assetId) => {
    setReturningId(assetId);
    setReturnDate(today());
    setReturnReason("");
  };

  const handleConfirmReturn = async (assetId) => {
    try {
      await dispatch(returnAsset({ id: assetId, data: { returnDate, notes: returnReason } })).unwrap();
      toast.success(t("employees:asset_returned"));
      setReturningId(null);
      await loadEmployeeAssets();
    } catch (message) {
      toast.error(message || t("employees:action_failed"));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonCards count={1} columns="grid-cols-1" />
        <SkeletonList rows={4} />
      </div>
    );
  }

  const assigned = pageAssigned(assignedAssets);
  const past = pagePast(pastAssignments);

  return (
    <div className="space-y-4">
      {showAssign && (
        <div className="p-5 rounded-2xl border-2 border-teal-200 dark:border-teal-500/30 bg-white dark:bg-white/5 space-y-3">
          <h4 className="font-semibold text-slate-800 dark:text-white">{t("employees:assign_asset")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ApiSelectDropdown
              label={t("employees:select_asset")}
              required
              loadOptions={unassignedLoader}
              reloadKey={pickerKey}
              selected={assetPick || {}}
              setSelected={(v) => setAssetPick(v?.id ? v : null)}
              emptyMessage={t("employees:no_unassigned_assets")}
              labelClass="!text-xs"
            />
            <FormInput
              label={t("employees:assignment_date")}
              type="date"
              value={assignDate}
              onValueChange={setAssignDate}
              inputClass="!h-10"
              labelClass="!text-xs"
            />
            <FormInput
              label={t("employees:notes")}
              value={assignNotes}
              onValueChange={setAssignNotes}
              inputClass="!h-9"
              labelClass="!text-xs"
              wrapperClass="sm:col-span-2"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              title={t("employees:confirm_assign")}
              onClick={handleAssign}
              disabled={!assetPick}
              className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600 disabled:opacity-40"
            />
            <Button
              type="button"
              title={t("cancel")}
              onClick={() => setShowAssign(false)}
              className="!w-auto !rounded-lg !h-9 !px-4 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white"
            />
          </div>
        </div>
      )}

      <Card
        title={`${t("employees:assigned_assets")} (${assignedAssets.length})`}
        action={
          <Button
            type="button"
            title={t("employees:assign_asset")}
            icon={FiPackage}
            iconClass="h-4 w-4"
            btn="primary"
            onClick={() => setShowAssign((v) => !v)}
            className="!w-auto !h-9 !px-3"
          />
        }
      >
        {assignedAssets.length === 0 ? (
          <EmptyResult compact icon={FiBox} title={t("employees:no_assets_assigned")} />
        ) : (
          <Table
            columns={[
              t("employees:asset"),
              t("employees:asset_tag"),
              t("employees:category"),
              t("employees:assigned_since"),
              t("employees:notes"),
              t("employees:status"),
              "",
            ]}
          >
            {assigned.rows.map((asset) => {
              const latest = (asset.assignmentHistory || [])[0];
              return (
                <Fragment key={asset.id}>
                  <tr className={TR}>
                    <td className={`${TD} font-semibold`}>{asset.name}</td>
                    <td className={`${TD} whitespace-nowrap`} dir="ltr">{asset.assetTag}</td>
                    <td className={TD}>{asset.categoryName || "—"}</td>
                    <td className={TD}>{formatDisplayDate(asset.assignedDate, "—")}</td>
                    <td className={TD}>{latest?.notes || "—"}</td>
                    <td className={TD}>
                      <Badge className={statusClass(asset.status)}>{tv(asset.status)}</Badge>
                    </td>
                    <td className={`${TD} text-end whitespace-nowrap`}>
                      <button type="button" onClick={() => openReturn(asset.id)} className={`${LINK} !text-amber-600 dark:!text-amber-300 me-4`}>
                        {t("employees:return_asset")}
                      </button>
                      <Link to={`/assets/detail/${asset.id}`} className={LINK}>
                        {t("employees:view_asset")}
                      </Link>
                    </td>
                  </tr>
                  {returningId === asset.id && (
                    <tr className={TR}>
                      <td colSpan={7} className={TD}>
                  <div className="max-w-md p-3 rounded-xl bg-amber-50/60 dark:bg-amber-500/5 border border-amber-200 dark:border-amber-500/20 space-y-2">
                    <FormInput
                      label={t("employees:return_date")}
                      type="date"
                      value={returnDate}
                      onValueChange={setReturnDate}
                      inputClass="!h-9"
                      labelClass="!text-xs"
                    />
                    <FormInput
                      label={t("employees:return_reason")}
                      value={returnReason}
                      onValueChange={setReturnReason}
                      inputClass="!h-9"
                      labelClass="!text-xs"
                    />
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleConfirmReturn(asset.id)}
                        className="flex-1 h-8 rounded-lg bg-amber-500 text-xs font-semibold text-white hover:bg-amber-600"
                      >
                        {t("employees:confirm_return")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReturningId(null)}
                        className="flex-1 h-8 rounded-lg bg-slate-100 dark:bg-white/10 text-xs font-semibold text-slate-600 dark:text-white"
                      >
                        {t("cancel")}
                      </button>
                    </div>
                  </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </Table>
        )}
        {assigned.pager}
      </Card>

      {/* Past Assignments — assets this employee held before but has since
          returned. Kept visible instead of disappearing on return. */}
      <Card title={`${t("employees:past_assignments")} (${pastAssignments.length})`}>
        {pastAssignments.length === 0 ? (
          <EmptyResult compact icon={FiUsers} title={t("employees:no_past_assignments")} />
        ) : (
          <Table
            columns={[
              t("employees:asset"),
              t("employees:assignment_date"),
              t("employees:return_date"),
              t("employees:notes"),
              "",
            ]}
          >
            {past.rows.map(({ asset, entry }) => (
              <tr key={entry.id} className={TR}>
                <td className={`${TD} font-semibold`}>{asset.name}</td>
                <td className={TD}>{formatDisplayDate(entry.assignedDate, "—")}</td>
                <td className={TD}>{formatDisplayDate(entry.returnDate, "—")}</td>
                <td className={TD}>{entry.notes || "—"}</td>
                <td className={`${TD} text-end`}>
                  <Link to={`/assets/detail/${asset.id}`} className={LINK}>
                    {t("employees:view_asset")}
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        )}
        {past.pager}
      </Card>
    </div>
  );
};

export default AssetsTab;
