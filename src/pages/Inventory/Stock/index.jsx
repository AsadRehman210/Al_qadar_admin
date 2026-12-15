import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import Button from "components/Button";
import ExportButton from "components/ExportButton";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { tenantCurrency } from "global/currency";
import StockCards from "./StockCards";
import StockFilters from "./StockFilters";
import StockTable from "./StockTable";
import StockCountModal from "./StockCountModal";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tableRows } from "global/constant";
import { fetchStock, showStock, showStockTotal, showStockLoading, showStockSummary, fetchOpeningStockStatus, showOpeningStockImported, clearStockList } from "store/slices/stockSlice";
import { useListFilters } from "hooks/useListFilters";

const { view_warehouse_stock, add_warehouse_stock, add_inventory_opening_stock } = alqadar_role_ids;

const InventoryStock = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  useEffect(() => {
    return () => {
      dispatch(clearStockList());
    };
  }, [dispatch]);
  const navigate = useNavigate();

  const [filters, setFilters] = useListFilters("inventory-stock", {
    page: 1,
    limitId: tableRows[0].id,
    search: "",
    statusId: "all",
    warehouseId: "all",
  });
  const { page, search, statusId, warehouseId } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];
  const setPage = (v) => setFilters({ page: v });

  const rows = useSelector(showStock);
  const totalRecords = useSelector(showStockTotal);
  const loading = useSelector(showStockLoading);
  const summary = useSelector(showStockSummary);
  const openingImported = useSelector(showOpeningStockImported);
  const countRef = useRef(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    dispatch(fetchStock({
      page,
      limit: selRows.id,
      search: search || undefined,
      status: statusId === "all" ? undefined : statusId,
      warehouseId: warehouseId === "all" ? undefined : warehouseId,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, page, selRows, search, statusId, warehouseId, reloadKey]);

  useEffect(() => {
    dispatch(fetchOpeningStockStatus());
  }, [dispatch]);

  const totalPages = useMemo(() => Math.ceil((totalRecords || 0) / selRows.id) || 1, [totalRecords, selRows]);

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-[partners-cardIn_0.5s_ease-out] dark:text-white">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {t("product:stock_title")}
            </h1>
            <p className="text-mutedForeground mt-2">
              {t("product:stock_module_desc")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {checkRoleAuth(view_warehouse_stock) && (
              <ExportButton
                filename="stock.xlsx"
                className="!w-auto !rounded-lg !h-11"
                fetchData={() =>
                  erpGet(`${erpUrls.stock}?${buildQuery({
                    page: 1,
                    limit: 0,
                    search: search || undefined,
                    status: statusId === "all" ? undefined : statusId,
                    warehouseId: warehouseId === "all" ? undefined : warehouseId,
                  })}`).then((res) => (res?.success ? res.result || [] : []))
                }
                columns={[
                  { label: t("product:stock_sku", { defaultValue: "SKU" }), value: (r) => r.sku || "" },
                  { label: t("product:stock_product", { defaultValue: "Product" }), value: (r) => r.productName || "" },
                  { label: t("product:stock_variant", { defaultValue: "Variant" }), value: (r) => r.variantName || "" },
                  { label: t("product:stock_unit", { defaultValue: "Unit" }), value: (r) => r.unit || "" },
                  { label: t("product:stock_on_hand", { defaultValue: "On hand" }), value: (r) => r.totalQty },
                  { label: t("product:stock_reserved", { defaultValue: "Reserved" }), value: (r) => r.reservedQty || 0 },
                  { label: t("product:stock_available", { defaultValue: "Available" }), value: (r) => r.availableQty ?? r.totalQty },
                  { label: t("product:stock_min", { defaultValue: "Min qty" }), value: (r) => r.minQty || 0 },
                  { label: `${t("product:stock_value")} (${tenantCurrency()})`, value: (r) => r.stockValue || 0 },
                  { label: t("product:stock_stock_status"), value: (r) => t(`product:stock_status_${r.status || "in_stock"}`) },
                  { label: t("product:stock_location", { defaultValue: "Location" }), value: (r) => (r.byWarehouse || []).filter((w) => w.qty > 0).map((w) => `${w.warehouseName}: ${w.qty}`).join(", ") },
                ]}
              />
            )}
            {checkRoleAuth(add_warehouse_stock) && (
              <Button
                type="button"
                title={t("product:count_button")}
                onClick={() => countRef.current?.openModal?.()}
                className="!w-auto !rounded-lg !h-11 !px-5 !border-0 !text-white !bg-[var(--color-teal-500)]"
              />
            )}
            {checkRoleAuth(add_inventory_opening_stock) && !openingImported && (
              <Button
                type="button"
                title={t("product:import_opening_stock")}
                onClick={() => navigate("/inventory/stock/opening-import")}
                className="!w-auto !rounded-lg !h-11 !px-5 !bg-white dark:!bg-white/10 !text-slate-700 dark:!text-white !border !border-slate-200 dark:!border-white/20"
              />
            )}
          </div>
          <StockCountModal ref={countRef} onDone={() => setReloadKey((k) => k + 1)} />
        </div>

        {checkRoleAuth(view_warehouse_stock) ? (
          <>
            <StockCards summary={summary} loading={loading} />

            <div className="mt-6 bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7 animate-[partners-cardIn_0.5s_ease-out_0.08s_both]">
              <StockFilters
                search={search}
                onSearch={(v) => setFilters({ search: v, page: 1 })}
                statusId={statusId}
                onStatusIdChange={(v) => setFilters({ statusId: v, page: 1 })}
                warehouseId={warehouseId}
                onWarehouseIdChange={(v) => setFilters({ warehouseId: v, page: 1 })}
                setPage={setPage}
              />
              <div className="mt-6">
                <StockTable
                  data={rows}
                  loading={loading}
                  page={page}
                  setPage={setPage}
                  selRows={selRows}
                  setSelRows={(v) => setFilters({ limitId: v.id, page: 1 })}
                  totalPages={totalPages}
                />
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default InventoryStock;
