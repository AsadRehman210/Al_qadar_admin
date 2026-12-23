import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import Popup from "components/Popup";
import Button from "components/Button";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadWarehouses, makeLoader } from "global/dropdownLoaders";
import { erpGet, erpPost, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";

/**
 * Physical stock count for one warehouse. Lists what the system holds there;
 * the user types what was actually counted. Only rows with a counted qty are
 * sent — the server books the differences (stock, batches and a gain/loss
 * journal at average cost).
 */
const StockCountModal = forwardRef(function StockCountModal({ onDone }, ref) {
  const { t } = useTranslation();
  const popupRef = useRef(null);
  const [warehouse, setWarehouse] = useState(null);
  const [rows, setRows] = useState([]);
  const [counted, setCounted] = useState({});
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const warehouseLoader = useMemo(() => loadWarehouses({ status: "Active" }), []);
  // Items the system does not list in this warehouse (found on the shelf but
  // never received here) can still be counted — they start from 0.
  const variantLoader = useMemo(
    () =>
      makeLoader(erpUrls.variants, (v) => ({
        value: v.id,
        label: `${[v.productName, v.variantName].filter(Boolean).join(" · ") || v.sku || v.id}${v.sku ? ` (${v.sku})` : ""}`,
        variant: v,
      })),
    [],
  );
  const addItem = (opt) => {
    if (!opt?.value) return;
    setRows((prev) =>
      prev.some((r) => String(r.variantId) === String(opt.value))
        ? prev
        : [
            ...prev,
            {
              variantId: opt.value,
              name: opt.label,
              sku: opt.variant?.sku || "",
              systemQty: 0,
            },
          ],
    );
  };

  const reset = () => {
    setWarehouse(null);
    setRows([]);
    setCounted({});
    setNotes("");
  };

  useImperativeHandle(ref, () => ({
    openModal: () => {
      reset();
      popupRef.current?.openModal?.();
    },
  }));

  const loadRows = async (wh) => {
    setWarehouse(wh?.id ? wh : null);
    setRows([]);
    setCounted({});
    if (!wh?.id) return;
    setLoading(true);
    try {
      const res = await erpGet(`${erpUrls.stock}?${buildQuery({ page: 1, limit: 0, warehouseId: wh.id })}`);
      const list = res?.success ? res.result || [] : [];
      setRows(
        list.map((r) => {
          const inWh = (r.byWarehouse || []).find((w) => String(w.warehouseId) === String(wh.id));
          return {
            variantId: r.variantId,
            name: [r.productName, r.variantName].filter(Boolean).join(" · ") || r.sku || "—",
            sku: r.sku || "",
            systemQty: Number(inWh?.qty ?? 0),
          };
        }),
      );
    } finally {
      setLoading(false);
    }
  };

  const lines = rows
    .filter((r) => counted[r.variantId] !== undefined && counted[r.variantId] !== "")
    .map((r) => ({ variantId: r.variantId, countedQty: Number(counted[r.variantId]) }));

  const submit = async () => {
    if (!warehouse?.id) return toast.error(t("product:count_pick_warehouse"));
    if (!lines.length) return toast.error(t("product:count_no_lines"));
    if (lines.some((l) => !Number.isFinite(l.countedQty) || l.countedQty < 0)) {
      return toast.error(t("product:count_bad_qty"));
    }
    if (notes.trim().length < 3) return toast.error(t("product:count_reason_required"));
    setSaving(true);
    try {
      const res = await erpPost(`${erpUrls.stock}/count`, { warehouseId: warehouse.id, notes: notes.trim(), lines });
      if (!res?.success) {
        toast.error(res?.error_message || res?.message || t("product:count_failed"));
        return;
      }
      const { totalLoss = 0, totalGain = 0 } = res.result || {};
      toast.success(t("product:count_saved", { loss: Number(totalLoss).toLocaleString(), gain: Number(totalGain).toLocaleString() }));
      popupRef.current?.closeModal?.();
      onDone?.();
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-24 h-9 dark:bg-white/10 rounded-md border border-slate-200 dark:border-white/20 px-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500";

  return (
    <Popup ref={popupRef} title={t("product:count_title")}>
      <div className="space-y-4">
        <p className="text-sm text-slate-500 dark:text-white/60">{t("product:count_hint")}</p>
        <ApiSelectDropdown
          label={t("product:warehouse")}
          loadOptions={warehouseLoader}
          selected={warehouse || {}}
          setSelected={loadRows}
          placeholder={t("product:count_pick_warehouse")}
          classes="!h-10 !rounded-lg"
        />
        {warehouse?.id && (
          <div className="max-h-[45vh] overflow-auto rounded-xl border border-slate-200 dark:border-white/20">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 text-start text-xs font-semibold text-slate-600 dark:text-white/70">{t("product:quarantine_product")}</th>
                  <th className="px-3 py-2 text-start text-xs font-semibold text-slate-600 dark:text-white/70">{t("product:sku")}</th>
                  <th className="px-3 py-2 text-end text-xs font-semibold text-slate-600 dark:text-white/70">{t("product:count_system_qty")}</th>
                  <th className="px-3 py-2 text-end text-xs font-semibold text-slate-600 dark:text-white/70">{t("product:count_counted_qty")}</th>
                  <th className="px-3 py-2 text-end text-xs font-semibold text-slate-600 dark:text-white/70">{t("product:count_difference")}</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500 dark:text-white/60">{t("loading", { defaultValue: "Loading…" })}</td>
                  </tr>
                )}
                {!loading && !rows.length && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500 dark:text-white/60">{t("product:count_empty")}</td>
                  </tr>
                )}
                {rows.map((r) => {
                  const c = counted[r.variantId];
                  const diff = c === undefined || c === "" ? null : Number(c) - r.systemQty;
                  return (
                    <tr key={r.variantId} className="border-t border-slate-100 dark:border-white/10">
                      <td className="px-3 py-2">{r.name}</td>
                      <td className="px-3 py-2 text-slate-500 dark:text-white/60">{r.sku}</td>
                      <td className="px-3 py-2 text-end tabular-nums">{r.systemQty}</td>
                      <td className="px-3 py-2 text-end">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={c ?? ""}
                          onChange={(e) => setCounted((prev) => ({ ...prev, [r.variantId]: e.target.value }))}
                          className={inputCls}
                        />
                      </td>
                      <td
                        className={`px-3 py-2 text-end tabular-nums font-semibold ${
                          diff === null || Math.abs(diff) < 1e-9 ? "text-slate-400" : diff < 0 ? "text-red-600" : "text-emerald-600"
                        }`}
                      >
                        {diff === null ? "—" : diff > 0 ? `+${diff}` : diff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {warehouse?.id && (
          <ApiSelectDropdown
            label={t("product:count_add_item")}
            loadOptions={variantLoader}
            selected={{}}
            setSelected={addItem}
            placeholder={t("product:count_add_item_hint")}
            classes="!h-10 !rounded-lg"
          />
        )}
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-white/70 mb-1">{t("product:count_reason")}</label>
          <input
            type="text"
            value={notes}
            maxLength={500}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t("product:count_reason_hint")}
            className="w-full h-10 dark:bg-white/10 rounded-lg border border-slate-200 dark:border-white/20 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-white/60">{t("product:count_journal_note")}</p>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            title={t("cancel", { defaultValue: "Cancel" })}
            onClick={() => popupRef.current?.closeModal?.()}
            className="!w-auto !rounded-md !h-10 !px-5 !bg-white !text-slate-700 !border !border-slate-200 dark:!bg-white/10 dark:!text-white dark:!border-white/20"
          />
          <Button
            type="button"
            title={saving ? t("product:count_saving") : t("product:count_post")}
            disabled={saving}
            onClick={submit}
            className="!w-auto !rounded-md !h-10 !px-5 !border-0 !text-white !bg-teal-500"
          />
        </div>
      </div>
    </Popup>
  );
});

export default StockCountModal;
