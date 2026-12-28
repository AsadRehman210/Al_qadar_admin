import EmptyResult from "components/EmptyResult";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { TabGroup, TabList, Tab, TabPanels, TabPanel } from "@headlessui/react";
import { FiArrowLeft, FiEdit2, FiArchive, FiPackage, FiTruck, FiAlertCircle, FiPlus, FiSliders, FiLogOut } from "react-icons/fi";
import { toast } from "react-toastify";
import Button from "components/Button";
import { fetchWarehouseById, showCurrentWarehouse, showCurrentWarehouseLoading, clearCurrentWarehouse } from "store/slices/warehouseSlice";
import { SkeletonDetail, SkeletonCards } from "components/Skeleton";
import { fetchStockTransfers, approveStockTransfer, showStockTransfers, showStockTransfersLoading, clearStockTransfersList } from "store/slices/stockTransferSlice";
import { fetchStockIssues, showStockIssues, showStockIssuesLoading, clearStockIssuesList } from "store/slices/stockIssueSlice";
import { fetchStock, showStock, showStockLoading, showStockSummary, clearStockList } from "store/slices/stockSlice";
import TableState from "components/TableState";
import ExportButton from "components/ExportButton";
import StockMovementHistory from "components/StockMovementHistory";
import { formatDisplayDate, formatAmount } from "global/helper";
import { tenantCurrency } from "global/currency";
import Can from "components/Can";
import { alqadar_role_ids } from "global/alqadarRoles";
import { checkRoleAuth } from "global/helper";
import { t as i18nT } from "i18next";
import { tv } from "global/translateValue";


const statusBadge = (s) => {
  if (s === "Completed" || s === "Received") return "bg-emerald-100 text-emerald-700";
  if (s === "Partial")  return "bg-amber-100 text-amber-700";
  if (s === "Pending")  return "bg-blue-100 text-blue-700";
  if (s === "Cancelled") return "bg-red-100 text-red-700";
  return "bg-slate-100 text-slate-500";
};

// Status comes from the server (at or below the minimum = low).
const stockStatusBadge = (status) => {
  if (status === "out_of_stock") return "bg-red-100 text-red-700";
  if (status === "low_stock") return "bg-amber-100 text-amber-700";
  return "bg-emerald-100 text-emerald-700";
};

const stockStatusKey = (status) =>
  status === "out_of_stock" ? "stock_status_out" : status === "low_stock" ? "stock_status_low" : "stock_status_in";

const InfoRow = ({ label, value }) => (
  <div className="flex flex-col sm:flex-row sm:items-start gap-1 py-3 border-b border-slate-100 dark:border-white/10 last:border-0 min-w-0">
    <span className="text-sm text-slate-500 dark:text-white/50 sm:w-40 shrink-0">{label}</span>
    <span className="text-sm font-medium text-slate-900 dark:text-white min-w-0 flex-1 break-words">{value || "—"}</span>
  </div>
);

const SummaryCard = ({ label, value, color = "teal" }) => {
  const clr = {
    teal:   "bg-teal-50 border-teal-200 text-teal-700 dark:bg-teal-500/10 dark:border-teal-500/20 dark:text-teal-300",
    blue:   "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/10 dark:border-blue-500/20 dark:text-blue-300",
    amber:  "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-300",
    red:    "bg-red-50 border-red-200 text-red-700 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-300",
  };
  return (
    <div className={`rounded-2xl border p-4 ${clr[color]}`}>
      <p className="text-xs mb-1 opacity-70">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
};

const WarehouseDetail = () => {
  const { t } = useTranslation("warehouse");
  const dispatch = useDispatch();
  useEffect(() => {
    return () => {
      dispatch(clearStockList());
      dispatch(clearStockTransfersList());
      dispatch(clearStockIssuesList());
    };
  }, [dispatch]);

  const navigate = useNavigate();
  const { id }   = useParams();

  const warehouse    = useSelector(showCurrentWarehouse);
  const warehouseLoading = useSelector(showCurrentWarehouseLoading);
  const stockRows    = useSelector(showStock);
  const stockLoading = useSelector(showStockLoading);
  const allTransfers = useSelector(showStockTransfers);
  const transfersLoading = useSelector(showStockTransfersLoading);
  const issues       = useSelector(showStockIssues);
  const issuesLoading = useSelector(showStockIssuesLoading);
  const stockSummary = useSelector(showStockSummary);
  const [movementTotal, setMovementTotal] = useState(0);
  const [movementKey, setMovementKey] = useState(0);
  const currency = tenantCurrency();

  // Every item held here (limit 0 = all rows — the old 1000-row cap cut big
  // warehouses short), with totals worked out on the server.
  const refresh = () => {
    dispatch(fetchWarehouseById(id));
    dispatch(fetchStock({ warehouseId: id, status: "in_stock,low_stock", limit: 0 }));
    dispatch(fetchStockTransfers());
    dispatch(fetchStockIssues({ warehouseId: id }));
    setMovementKey((k) => k + 1);
  };

  useEffect(() => {
    refresh();
    return () => dispatch(clearCurrentWarehouse());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, dispatch]);

  const stock = useMemo(() => (stockRows || []).filter((r) => r.totalQty > 0), [stockRows]);
  const transfers = useMemo(
    () => (allTransfers || []).filter((tr) => tr.fromWarehouseId === id || tr.toWarehouseId === id),
    [allTransfers, id]
  );

  if (warehouseLoading && !warehouse) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={4} />
        <SkeletonDetail fields={9} />
      </div>
    );
  }

  if (!warehouse) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
        <FiAlertCircle size={48} className="text-red-400" />
        <p className="text-lg font-medium text-slate-600 dark:text-white/60">{t("not_found")}</p>
        <Button type="button" title={i18nT("ui_back")} onClick={() => navigate("/warehouse")} btn="primary" />
      </div>
    );
  }

  const unitsText   = (stockSummary?.unitsByUom || []).slice(0, 3).map((u) => `${Number(u.qty || 0).toLocaleString()} ${u.unit}`).join(" · ") || "0";
  const lowCount    = stockSummary?.lowStockCount || 0;
  const pendingTxfr = transfers.filter((t) => t.status === "Pending").length;

  const handleApprove = async (tId) => {
    try {
      await dispatch(approveStockTransfer(tId)).unwrap();
      toast.success(t("transfer_approved"));
      refresh();
    } catch (err) {
      toast.error(err || t("error", { ns: "translation", defaultValue: "Something went wrong" }));
    }
  };

  const tabCls = ({ selected }) =>
    `px-4 py-2.5 text-sm font-medium rounded-xl transition-all outline-none flex items-center gap-2 ${
      selected ? "bg-[var(--color-teal-500)] text-white shadow-sm" : "text-slate-600 dark:text-white/60 hover:bg-slate-100 dark:hover:bg-white/10"
    }`;

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start gap-4">
        <Button type="button" onClick={() => navigate("/warehouse")} icon={FiArrowLeft} className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90 mt-1" iconClass="!text-lg" />
        <div className="flex-1 min-w-[200px]">
          <div className="flex flex-wrap items-center gap-3 mb-1">
            <h1 className="text-3xl font-bold tracking-tight dark:text-white">{warehouse.name}</h1>
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${warehouse.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{tv(warehouse.status)}</span>
          </div>
          <p className="text-slate-500 dark:text-white/50 text-sm">{[warehouse.code, warehouse.location].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex gap-2">
          <Can perm="add_warehouse_transfer">
            <Button type="button" title={t("new_transfer")} icon={FiTruck} onClick={() => navigate(`/warehouse_transfers/add?from=${id}`)} className="!rounded-md !bg-white dark:!bg-white/10 !border !border-slate-200 dark:!border-white/20 !text-slate-700 dark:!text-white" />
          </Can>
          <Can perm="edit_warehouse">
            <Button type="button" title={t("edit")} icon={FiEdit2} onClick={() => navigate(`/warehouse/edit/${id}`)} btn="primary" className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0" />
          </Can>
        </div>
      </div>

      {/* Tabs */}
      <TabGroup>
        <TabList className="flex flex-wrap gap-1 p-1.5 bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 mb-6">
          <Tab className={tabCls}><FiArchive size={14} />{t("tab_overview")}</Tab>
          <Tab className={tabCls}><FiPackage size={14} />{t("tab_stock")} <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">{stock.length}</span></Tab>
          <Tab className={tabCls}><FiTruck size={14} />{t("tab_transfers")} {pendingTxfr > 0 && <span className="w-4 h-4 text-[10px] bg-amber-400 text-white rounded-full flex items-center justify-center">{pendingTxfr}</span>}</Tab>
          <Tab className={tabCls}><FiLogOut size={14} />{t("tab_issues")} <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">{issues.length}</span></Tab>
          <Tab className={tabCls}><FiSliders size={14} />{t("tab_adjustments")} <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">{movementTotal}</span></Tab>
        </TabList>

        <TabPanels>
          {/* Overview */}
          <TabPanel>
            {stockLoading ? (
              <SkeletonCards count={4} columns="grid-cols-2 md:grid-cols-4" />
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <SummaryCard label={t("total_sku")}      value={stockSummary?.totalSkus ?? stock.length} color="teal" />
                <SummaryCard label={t("total_qty")}      value={<span className="text-base">{unitsText}</span>} color="blue" />
                <SummaryCard label={t("low_stock_items")} value={lowCount}                        color="amber" />
                <SummaryCard label={`${t("stock_value")} (${currency})`} value={formatAmount(stockSummary?.totalValue)} color="teal" />
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-6">
              <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                <h3 className="font-semibold text-slate-900 dark:text-white mb-4">{t("warehouse_info")}</h3>
                <InfoRow label={t("code")}     value={warehouse.code} />
                <InfoRow label={t("name")}     value={warehouse.name} />
                <InfoRow label={t("location")} value={warehouse.location} />
                <InfoRow label={t("manager")}  value={warehouse.manager} />
                <InfoRow label={t("capacity")} value={warehouse.capacity != null ? `${warehouse.capacity.toLocaleString()} ${warehouse.unit || ""}` : "—"} />
                <InfoRow label={t("status")}   value={tv(warehouse.status)} />
                {warehouse.description && <InfoRow label={t("description")} value={warehouse.description} />}
                <InfoRow label={t("created_by")} value={warehouse.createdByName} />
                <InfoRow label={t("updated_by")} value={warehouse.updatedByName} />
              </div>
              <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20 p-6">
                <h3 className="font-semibold text-slate-900 dark:text-white mb-4">{t("quick_actions")}</h3>
                <div className="space-y-3">
                  {[
                    { icon: FiTruck,       label: t("new_transfer"),  href: `/warehouse_transfers/add?from=${id}`, color: "text-blue-500", perm: "add_warehouse_transfer" },
                    { icon: FiLogOut,      label: t("new_issue"),      href: `/warehouse_issues/add?wh=${id}`,     color: "text-rose-500", perm: "add_warehouse_issue" },
                  ].filter(({ perm }) => checkRoleAuth(alqadar_role_ids[perm])).map(({ icon: Icon, label, href, color }) => (
                    <button key={href} onClick={() => navigate(href)} className="w-full flex items-center gap-3 p-3 rounded-xl border border-slate-100 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 text-left transition-colors">
                      <Icon size={16} className={color} />
                      <span className="text-sm text-slate-700 dark:text-white">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </TabPanel>

          {/* Stock */}
          <TabPanel>
            <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
                <h3 className="font-semibold text-slate-900 dark:text-white">{t("stock_in_warehouse")}</h3>
                <div className="flex items-center gap-3">
                  <ExportButton
                    data={stock}
                    filename={`stock-${warehouse.code || id}.xlsx`}
                    columns={[
                      { label: "SKU", value: (s) => s.sku || "" },
                      { label: t("product"), value: (s) => s.productName || "" },
                      { label: t("variant"), value: (s) => s.variantName || "" },
                      { label: t("unit"), value: (s) => s.unit || "" },
                      { label: t("qty"), value: (s) => s.totalQty },
                      { label: t("min_qty"), value: (s) => s.minQty },
                      { label: `${t("stock_value")} (${currency})`, value: (s) => s.stockValue },
                      { label: t("status"), value: (s) => t(stockStatusKey(s.status)) },
                    ]}
                  />
                  <button onClick={() => navigate("/inventory/stock")} className="text-sm text-teal-600 dark:text-teal-400 hover:underline">{t("full_stock_view")}</button>
                </div>
              </div>
              {stockLoading ? (
                <div className="overflow-x-auto p-2">
                  <table className="w-full text-sm">
                    <tbody>
                      <TableState loading data={[]} colSpan={6} />
                    </tbody>
                  </table>
                </div>
              ) : stock.length === 0 ? (
                <EmptyResult compact icon={FiPackage} title={t("no_stock")} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs font-medium text-slate-500 dark:text-white/40 border-b border-slate-100 dark:border-white/10">
                        <th className="px-6 py-3">SKU</th>
                        <th className="px-4 py-3">{t("product")}</th>
                        <th className="px-4 py-3">{t("variant")}</th>
                        <th className="px-4 py-3">{t("qty")}</th>
                        <th className="px-4 py-3">{t("min_qty")}</th>
                        <th className="px-4 py-3 text-end">{t("stock_value")}</th>
                        <th className="px-4 py-3">{t("status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stock.map((s) => (
                        <tr key={s.variantId} className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5">
                          <td className="px-6 py-3 font-mono text-xs text-slate-400">{s.sku}</td>
                          <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                            <Link to={`/inventory/variants/detail/${s.variantId}`} className="text-teal-700 dark:text-teal-300 hover:underline">
                              {s.productName}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-slate-500">{s.variantName || "—"}</td>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{s.totalQty.toLocaleString()} <span className="text-xs font-normal text-slate-400">{s.unit || ""}</span></td>
                          <td className="px-4 py-3 text-slate-500">{s.minQty}</td>
                          <td className="px-4 py-3 text-end tabular-nums text-slate-700 dark:text-white/80">{formatAmount(s.stockValue)}</td>
                          <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${stockStatusBadge(s.status)}`}>{t(stockStatusKey(s.status))}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </TabPanel>

          {/* Transfers */}
          <TabPanel>
            <div className="flex justify-end mb-4">
              <Can perm="add_warehouse_transfer">
                <button onClick={() => navigate(`/warehouse_transfers/add?from=${id}`)} className="flex items-center gap-2 h-9 px-4 rounded-xl bg-[var(--color-teal-500)] hover:bg-[var(--color-teal-600)] text-white text-sm font-medium transition-colors">
                  <FiPlus size={14} />{t("new_transfer")}
                </button>
              </Can>
            </div>
            <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-slate-500 dark:text-white/40 border-b border-slate-100 dark:border-white/10">
                      <th className="px-6 py-3">{t("transfer_no")}</th>
                      <th className="px-4 py-3">{t("date")}</th>
                      <th className="px-4 py-3">{t("from")}</th>
                      <th className="px-4 py-3">{t("to")}</th>
                      <th className="px-4 py-3">{t("items")}</th>
                      <th className="px-4 py-3">{t("status")}</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    <TableState loading={transfersLoading} data={transfers} colSpan={7}>
                      {transfers.map((tr) => (
                      <tr
                        key={tr.id}
                        className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5"
                      >
                        <td className="px-6 py-3 font-mono text-xs text-teal-700 dark:text-teal-300">{tr.transferNo}</td>
                        <td className="px-4 py-3 text-slate-500">{formatDisplayDate(tr.date, "—")}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-white/80">{tr.fromWarehouseName}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-white/80">{tr.toWarehouseName}</td>
                        <td className="px-4 py-3 text-slate-500">{tr.items?.length} {t("items_count")}</td>
                        <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadge(tr.status)}`}>{tv(tr.status)}</span></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/warehouse_transfers/detail/${tr.id}`)}
                              className="text-xs text-teal-600 dark:text-teal-400 hover:underline font-medium"
                            >
                              {t("view", { ns: "translation", defaultValue: "View" })}
                            </button>
                            {tr.status === "Pending" && (
                              <>
                                <Can perm="edit_warehouse_transfer">
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/warehouse_transfers/edit/${tr.id}`)}
                                    className="text-xs text-slate-600 dark:text-white/70 hover:underline font-medium"
                                  >
                                    {t("edit")}
                                  </button>
                                </Can>
                                <Can perm="approve_warehouse_transfer">
                                  <button
                                    type="button"
                                    onClick={() => handleApprove(tr.id)}
                                    className="text-xs text-teal-600 dark:text-teal-400 hover:underline font-medium"
                                  >
                                    {t("approve")}
                                  </button>
                                </Can>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    </TableState>
                  </tbody>
                </table>
              </div>
            </div>
          </TabPanel>

          {/* Stock Issues */}
          <TabPanel>
            <div className="flex justify-end mb-4">
              <button onClick={() => navigate(`/warehouse_issues/add?wh=${id}`)} className="flex items-center gap-2 h-9 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-medium transition-colors">
                <FiPlus size={14} />{t("new_issue")}
              </button>
            </div>
            <div className="bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-slate-500 dark:text-white/40 border-b border-slate-100 dark:border-white/10">
                      <th className="px-6 py-3">{t("issue_no")}</th>
                      <th className="px-4 py-3">{t("date")}</th>
                      <th className="px-4 py-3">{t("issue_type")}</th>
                      <th className="px-4 py-3">{t("issued_to")}</th>
                      <th className="px-4 py-3">{t("items")}</th>
                      <th className="px-4 py-3">{t("issued_by")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <TableState loading={issuesLoading} data={issues} colSpan={6}>
                      {issues.map((i) => (
                      <tr key={i.id} className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5">
                        <td className="px-6 py-3 font-mono text-xs text-rose-700 dark:text-rose-300">{i.issueNo}</td>
                        <td className="px-4 py-3 text-slate-500">{formatDisplayDate(i.date, "—")}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-white/80">{tv(i.issueType)}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-white/70">{i.issuedTo}</td>
                        <td className="px-4 py-3 text-slate-500">{i.items?.length}</td>
                        <td className="px-4 py-3 text-slate-500">{i.issuedByName || "—"}</td>
                      </tr>
                    ))}
                    </TableState>
                  </tbody>
                </table>
              </div>
            </div>
          </TabPanel>

          {/* Stock movements — every change in this warehouse, filtered and paged on the server */}
          <TabPanel>
            <StockMovementHistory key={movementKey} warehouseId={id} onTotal={setMovementTotal} />
          </TabPanel>
        </TabPanels>
      </TabGroup>
    </div>
  );
};

export default WarehouseDetail;
