import { formatDisplayDate } from "global/helper";
import { localTodayIso } from "global/today";
import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { FiArrowLeft, FiPlus, FiTrash2 } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import SelectDropdown from "components/SelectDropdown";
import FormInput from "components/FormInput";
import SearchablePaginatedDropdown from "components/SearchablePaginatedDropdown";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { recordLoader, makeLoader, warehouseById, toSelected } from "global/dropdownLoaders";
import { stockIssueTypeOptions } from "global/constant";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { resetWarehouseDropdown } from "store/slices/warehouseSlice";
import { resetVariantDropdown } from "store/slices/variantSlice";
import { createStockIssue, clearCurrentStockIssue } from "store/slices/stockIssueSlice";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";

const { add_warehouse_issue } = alqadar_role_ids;

const formatBatchTitle = (b) => {
  const exp = formatDisplayDate(b.expiryDate, "—");
  const qty = Number(b.remainingQty) || 0;
  const label = b.batchNo || (b.id ? String(b.id).slice(-6) : "—");
  return `Exp ${exp} · Qty ${qty} · ${label}`;
};

const toBatchSelection = (b) => ({
  id: b.id,
  title: formatBatchTitle(b),
  remainingQty: Number(b.remainingQty) || 0,
  expiryDate: b.expiryDate || null,
  batchNo: b.batchNo || null,
});

// One blank item row (same shape as Stock Transfer's).
const emptyLine = () => ({ variant: null, batch: null, qty: 1 });

/** One issue line: product + batch + qty. Batches load for the selected variant in the warehouse. */
const IssueLineRow = ({
  index,
  item,
  items,
  warehouseId,
  productLoader,
  onChange,
  onRemove,
  canRemove,
  t,
}) => {
  const [batchOptionsRaw, setBatchOptionsRaw] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const autoSelectedRef = useRef("");
  const variantId = item.variant?.id || "";

  useEffect(() => {
    autoSelectedRef.current = "";
    if (!variantId || !warehouseId) {
      setBatchOptionsRaw([]);
      return;
    }
    let cancelled = false;
    setBatchesLoading(true);
    const query = buildQuery({
      variantId,
      warehouseId,
      onlyAvailable: true,
      limit: 50,
    });
    erpGet(`${erpUrls.stockBatches}?${query}`)
      .then((res) => {
        if (cancelled) return;
        setBatchOptionsRaw(res?.success ? res.result || [] : []);
      })
      .catch(() => {
        if (!cancelled) setBatchOptionsRaw([]);
      })
      .finally(() => {
        if (!cancelled) setBatchesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [variantId, warehouseId]);

  const batchOptions = useMemo(() => {
    const siblingReserved = new Map();
    (items || []).forEach((l, i) => {
      if (i === index || !l?.batch?.id) return;
      const id = String(l.batch.id);
      siblingReserved.set(id, (siblingReserved.get(id) || 0) + (Number(l.qty) || 0));
    });
    return batchOptionsRaw
      .map((b) => {
        const raw = Number(b.remainingQty) || 0;
        const reserved = siblingReserved.get(String(b.id)) || 0;
        const remainingQty = Math.max(0, raw - reserved);
        return {
          id: b.id,
          title: formatBatchTitle({ ...b, remainingQty }),
          remainingQty,
          rawRemainingQty: raw,
          expiryDate: b.expiryDate || null,
          batchNo: b.batchNo || null,
        };
      })
      .filter((b) => b.remainingQty > 0 || String(b.id) === String(item.batch?.id || ""));
  }, [batchOptionsRaw, items, index, item.batch?.id]);

  useEffect(() => {
    if (!batchOptions.length || item.batch?.id) return;
    const key = `${variantId}:${warehouseId}:${batchOptions.map((b) => b.id).join(",")}`;
    if (autoSelectedRef.current === key) return;
    const first = batchOptions.find((b) => (Number(b.remainingQty) || 0) > 0);
    if (!first) return;
    autoSelectedRef.current = key;
    const raw = batchOptionsRaw.find((b) => String(b.id) === String(first.id));
    onChange({ batch: toBatchSelection(raw || first) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchOptions, item.batch?.id, variantId, warehouseId]);

  useEffect(() => {
    if (!item.batch?.id || !batchOptionsRaw.length) return;
    const raw = batchOptionsRaw.find((b) => String(b.id) === String(item.batch.id));
    if (!raw) return;
    const nextRaw = Number(raw.remainingQty) || 0;
    const expOf = (d) => (formatDisplayDate(d, "—"));
    if (
      nextRaw !== Number(item.batch.remainingQty) ||
      (raw.batchNo || null) !== (item.batch.batchNo || null) ||
      expOf(raw.expiryDate) !== expOf(item.batch.expiryDate)
    ) {
      onChange({ batch: toBatchSelection(raw) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchOptionsRaw]);

  const selectedBatch =
    batchOptions.find((b) => String(b.id) === String(item.batch?.id || "")) ||
    (item.batch?.id
      ? {
          ...item.batch,
          title: formatBatchTitle({
            ...item.batch,
            remainingQty: Number(item.batch.remainingQty) || 0,
          }),
        }
      : null);

  const batchAvailable = selectedBatch ? Number(selectedBatch.remainingQty) || 0 : null;
  const maxQty = batchAvailable != null ? batchAvailable : undefined;

  return (
    <div className="grid grid-cols-1 md:grid-cols-6 gap-3 p-3 bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-100 dark:border-white/10">
      <div className="md:col-span-2">
        <ApiSelectDropdown
          label={t("product")}
          labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
          loadOptions={productLoader}
          reloadKey={warehouseId}
          selected={item.variant || {}}
          setSelected={(v) => onChange({ variant: v?.id ? v : null, batch: null })}
          hideClear
          disabled={!warehouseId}
          classes="!h-[40px] !rounded-lg"
        />
      </div>
      <div className="md:col-span-2">
        <SearchablePaginatedDropdown
          key={`batch-${variantId || "none"}-${batchOptions.map((b) => `${b.id}:${b.remainingQty}`).join(",")}`}
          label={t("batch", { defaultValue: "Batch" })}
          labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
          data={batchOptions}
          selected={selectedBatch}
          setSelected={(o) => {
            if (!o?.id) {
              onChange({ batch: null });
              return;
            }
            const raw = batchOptionsRaw.find((b) => String(b.id) === String(o.id));
            onChange({ batch: raw ? toBatchSelection(raw) : toBatchSelection(o) });
          }}
          hideClear
          disabled={!variantId || !warehouseId || batchesLoading}
          loading={batchesLoading}
          placeholder={
            batchesLoading
              ? t("loading", { ns: "translation", defaultValue: "Loading..." })
              : t("select_batch", { defaultValue: "Select batch" })
          }
          classes="!h-[40px] !rounded-lg"
        />
      </div>
      <div>
        <FormInput
          label={t("qty")}
          labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
          name={`itemQty-${index}`}
          type="number"
          min={1}
          max={maxQty}
          maxLength={10}
          value={item.qty}
          onValueChange={(v) => onChange({ qty: v })}
          inputClass="!h-10 !rounded-lg"
        />
      </div>
      <div className="flex items-end">
        <button
          type="button"
          onClick={onRemove}
          disabled={!canRemove}
          className="h-10 w-10 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-500 flex items-center justify-center hover:bg-red-100 disabled:opacity-30"
        >
          <FiTrash2 size={15} />
        </button>
      </div>
    </div>
  );
};

const AddStockIssue = () => {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      dispatch(resetWarehouseDropdown());
      dispatch(resetVariantDropdown());
      dispatch(clearCurrentStockIssue());
    };
  }, [dispatch]);

  // Warehouse picker: paginated (50/page), server-searched.
  const warehouseLoader = useMemo(() => recordLoader(erpUrls.warehouses, (w) => `${w.code} — ${w.name}`), []);

  const defaultWhId = searchParams.get("wh") || "";
  const [selWh, setSelWh] = useState(null);
  const [selType, setSelType] = useState(stockIssueTypeOptions[0]);
  const [date, setDate] = useState(localTodayIso());
  const [issuedTo, setIssuedTo] = useState("");
  const [reference, setReference] = useState("");
  const [issuedBy, setIssuedBy] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([emptyLine()]);
  const prevWhIdRef = useRef("");

  const warehouseId = selWh?.id || "";

  // Only variants with stock in the selected warehouse (same as Stock Transfer),
  // paginated + server-searched; empty until a warehouse is picked.
  const productLoader = useMemo(
    () => makeLoader(
      erpUrls.variants,
      (v) => ({
        ...v,
        value: v.id,
        label: `${v.sku} — ${v.productName}${v.variantName ? ` (${v.variantName})` : ""} · ${t("available_qty", { defaultValue: "Qty" })}: ${v.availableQty ?? 0}`,
      }),
      () => (warehouseId ? { warehouseId } : false),
    ),
    [warehouseId, t],
  );

  // ?wh= preselects a warehouse (resolved by id, not from a loaded page).
  useEffect(() => {
    if (selWh || !defaultWhId) return;
    let cancelled = false;
    warehouseById(defaultWhId).then((o) => { if (!cancelled && o) setSelWh(toSelected(o)); }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultWhId]);

  useEffect(() => {
    if (prevWhIdRef.current && prevWhIdRef.current !== warehouseId) {
      setItems([emptyLine()]);
    }
    prevWhIdRef.current = warehouseId;
  }, [warehouseId]);

  const updateLine = (index, patch) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const handleWarehouseChange = (w) => {
    setSelWh(w?.id ? w : null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selWh) {
      toast.error(t("select_warehouses_required", { defaultValue: "Select a warehouse" }));
      return;
    }
    const to = String(issuedTo || "").trim();
    if (to.length < 2) {
      toast.error(t("issued_to_required"));
      return;
    }
    const ref = String(reference || "").trim();
    if (ref && ref.length < 2) {
      toast.error(t("reference_min", { defaultValue: "Reference must be at least 2 characters" }));
      return;
    }
    const by = String(issuedBy || "").trim();
    if (by && by.length < 2) {
      toast.error(t("issued_by_min", { defaultValue: "Issued by must be at least 2 characters" }));
      return;
    }
    if (!date) {
      toast.error(t("date_required", { defaultValue: "Date is required" }));
      return;
    }
    const today = localTodayIso();
    if (date > today) {
      toast.error(t("date_not_future", { defaultValue: "Date cannot be in the future" }));
      return;
    }

    const linesWithProduct = items.filter((it) => it.variant?.id);
    if (!linesWithProduct.length) {
      toast.error(t("select_item_required"));
      return;
    }
    if (linesWithProduct.some((it) => !it.batch?.id)) {
      toast.error(t("select_batch_required", { defaultValue: "Select a batch for each item" }));
      return;
    }
    if (linesWithProduct.some((it) => !(Number(it.qty) > 0))) {
      toast.error(t("qty_required", { defaultValue: "Each item quantity must be greater than 0" }));
      return;
    }

    for (let i = 0; i < linesWithProduct.length; i++) {
      const it = linesWithProduct[i];
      if (!it.variant?.id || !it.batch?.id) continue;
      const batchId = String(it.batch.id);
      let siblings = 0;
      linesWithProduct.forEach((l, idx) => {
        if (idx === i || String(l.batch?.id || "") !== batchId) return;
        siblings += Number(l.qty) || 0;
      });
      const available = Math.max(0, (Number(it.batch.remainingQty) || 0) - siblings);
      if (Number(it.qty) > available) {
        toast.error(
          t("batch_qty_exceeds", {
            product: it.variant?.title || it.variant?.sku || "",
            defaultValue: "Quantity exceeds available stock in the selected batch for {{product}}",
          }),
        );
        return;
      }
    }

    const resolvedItems = linesWithProduct.map((it) => ({
      variantId: it.variant.id,
      batchId: it.batch.id,
      qty: Number(it.qty),
    }));

    setSaving(true);
    try {
      const created = await dispatch(
        createStockIssue({
          warehouseId: selWh?.id,
          date,
          issueType: selType?.id,
          issuedTo: to,
          reference,
          notes,
          items: resolvedItems,
        }),
      ).unwrap();
      toast.success(t("issue_created"));
      if (created?.id) navigate(`/warehouse_issues/detail/${created.id}`);
      else navigate("/warehouse_issues");
    } catch (err) {
      toast.error(err || t("error", { ns: "translation", defaultValue: "Something went wrong" }));
    } finally {
      setSaving(false);
    }
  };

  if (!checkRoleAuth(add_warehouse_issue)) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="button"
          onClick={() => navigate("/warehouse_issues")}
          icon={FiArrowLeft}
          className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90"
          iconClass="!text-lg"
        />
        <div>
          <h1 className="text-3xl font-bold tracking-tight dark:text-white">{t("new_issue")}</h1>
          <p className="text-slate-500 dark:text-white/50 text-sm mt-1">{t("issues_desc")}</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-white/10 rounded-3xl border border-slate-200 dark:border-white/20 p-8 border-l-4 !border-l-rose-400"
      >
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-6 pb-2 border-b border-slate-200 dark:border-white/10">
          {t("issue_details")}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <ApiSelectDropdown
            label={`${t("warehouse")} *`}
            labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
            loadOptions={warehouseLoader}
            selected={selWh || {}}
            setSelected={handleWarehouseChange}
            hideClear
            classes="!h-[46px] !rounded-lg"
          />
          <div>
            <FormInput
              label={`${t("date")} *`}
              labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
              name="issueDate"
              type="date"
              value={date}
              onValueChange={setDate}
              inputClass="!h-[46px] !rounded-lg"
              max={localTodayIso()}
            />
          </div>
          <SelectDropdown
            label={t("issue_type")}
            labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
            data={stockIssueTypeOptions}
            selected={selType}
            setSelected={setSelType}
            hideClear
            classes="!h-[46px] !rounded-lg"
          />
          <div>
            <FormInput
              label={`${t("issued_to")} *`}
              labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
              name="issuedTo"
              value={issuedTo}
              onValueChange={setIssuedTo}
              placeholder={t("issued_to_placeholder")}
              inputClass="!h-[46px] !rounded-lg"
              pattern={/[a-zA-Z0-9\s.'-]/}
              minLength={2}
              maxLength={100}
            />
          </div>
          <div>
            <FormInput
              label={t("reference")}
              labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
              name="reference"
              value={reference}
              onValueChange={setReference}
              placeholder={t("reference_placeholder")}
              inputClass="!h-[46px] !rounded-lg"
              pattern={/[A-Za-z0-9\-_/]/}
              minLength={2}
              maxLength={100}
            />
          </div>
          <div>
            <FormInput
              label={t("issued_by")}
              labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
              name="issuedBy"
              value={issuedBy}
              onValueChange={setIssuedBy}
              placeholder={t("issued_by_placeholder")}
              inputClass="!h-[46px] !rounded-lg"
              pattern={/[a-zA-Z0-9\s.'-]/}
              minLength={2}
              maxLength={100}
            />
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <FormInput
              label={t("notes")}
              labelClass="text-xs font-medium text-slate-600 dark:text-white/60"
              name="notes"
              value={notes}
              onValueChange={setNotes}
              placeholder={t("notes_placeholder")}
              inputClass="!h-[46px] !rounded-lg"
              maxLength={500}
            />
          </div>
        </div>

        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 pb-2 border-b border-slate-200 dark:border-white/10">
          {t("items")}
        </h3>
        <div className="space-y-3 mb-6">
          {items.map((item, i) => (
            <IssueLineRow
              key={i}
              index={i}
              item={item}
              items={items}
              warehouseId={selWh?.id}
              productLoader={productLoader}
              onChange={(patch) => updateLine(i, patch)}
              onRemove={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
              canRemove={items.length > 1}
              t={t}
            />
          ))}
          <button
            type="button"
            onClick={() => setItems((prev) => [...prev, emptyLine()])}
            className="flex items-center gap-2 text-sm text-teal-600 dark:text-teal-400 hover:underline font-medium"
          >
            <FiPlus size={14} />
            {t("add_item")}
          </button>
        </div>

        <div className="flex flex-wrap gap-3 justify-end pt-6 border-t border-slate-200 dark:border-white/20">
          <Button
            type="button"
            title={t("cancel", { ns: "translation" })}
            onClick={() => navigate("/warehouse_issues")}
            className="!rounded-md !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white"
          />
          <Button
            type="submit"
            title={t("create_issue")}
            btn="primary"
            disabled={saving}
            className="!rounded-md !bg-rose-500 hover:!bg-rose-600 !border-0"
          />
        </div>
      </form>
    </div>
  );
};

export default AddStockIssue;
