import { formatDisplayDate } from "global/helper";
import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toast } from "react-toastify";
import { AiOutlineEdit, AiOutlineDelete } from "react-icons/ai";
import { FiEye } from "react-icons/fi";
import ActionPopup from "components/ActionPopup";
import TableState from "components/TableState";
import SelectDropdown from "components/SelectDropdown";
import Pagination from "components/Pagination";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import { paymentStatusBadge, tableRows } from "global/constant";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { labelOf } from "components/AuditMeta";
import { tenantCurrency } from "global/currency";
import { formatMoneyWithCurrency } from "global/helper";

const { edit_asset_purchase, delete_asset_purchase } = alqadar_role_ids;

const purchaseStatusClass = (s) =>
  s === "Posted"
    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
    : s === "Voided"
      ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
      : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-white/70";

const purchaseStatusKey = (s) => {
  if (s === "Posted") return "asset:purchase_st_posted";
  if (s === "Draft") return "asset:purchase_st_draft";
  if (s === "Voided") return "asset:st_voided";
  return null;
};

const paymentLabelKey = (s) => {
  if (s === "Cleared") return "asset:pay_status_fully_paid";
  if (s === "Partial") return "asset:pay_status_partial";
  if (s === "Pending") return "asset:pay_status_pending";
  return null;
};

const AssetPurchasesTable = ({
  data,
  loading,
  page = 1,
  setPage,
  selRows,
  setSelRows,
  totalPages = 1,
  onDeleteConfirmed,
}) => {
  const { t } = useTranslation();
  const [rowToDelete, setRowToDelete] = useState(null);
  const popupRef = useRef();
  const list = data || [];
  const fmt = (val) => formatMoneyWithCurrency(val, tenantCurrency());

  const handlePageClick = (event) => setPage?.(event.selected + 1);

  return (
    <>
      <div className="overflow-x-auto rounded-md overflow-hidden border border-slate-200 dark:border-white/10">
        <div className="min-w-[900px]">
          <table className="w-full border-collapse text-sm mb-0">
            <thead>
              <tr className="bg-[var(--color-teal-500)] border-none">
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pl-6 rounded-tl-md">{t("asset:purchase_number")}</th>
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("asset:supplier")}</th>
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("asset:date")}</th>
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("asset:total")}</th>
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("asset:balance_due")}</th>
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("asset:payment_status")}</th>
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">{t("asset:status")}</th>
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">
                  {t("created_by")}
                </th>
                <th className="px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap">
                  {t("updated_by")}
                </th>
                <th className="w-[160px] px-4 py-4 text-start font-semibold text-white/95 border-none whitespace-nowrap pr-6 rounded-tr-md">{t("customers:actions")}</th>
              </tr>
            </thead>
            <tbody>
              <TableState loading={loading} data={list} colSpan={10}>
                {list.map((row) => {
                  const payKey = paymentLabelKey(row.paymentStatus);
                  const payCls = paymentStatusBadge[row.paymentStatus] || paymentStatusBadge.Pending;
                  const stKey = purchaseStatusKey(row.status);
                  return (
                    <tr key={row.id} className="transition-colors border-b border-slate-100 dark:border-white/5 hover:bg-teal-50 dark:hover:bg-teal-500/10 last:[&_td]:border-b-0">
                      <td className="px-4 py-4 pl-6 font-mono text-xs align-middle">
                        <Link to={`/assets/purchases/detail/${row.id}`} className="text-teal-700 dark:text-teal-400 hover:underline">
                          {row.purchaseNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-4 align-middle">{row.supplierName || "—"}</td>
                      <td className="px-4 py-4 align-middle">{formatDisplayDate(row.date, "—")}</td>
                      <td className="px-4 py-4 tabular-nums align-middle">{fmt(row.total)}</td>
                      <td className="px-4 py-4 tabular-nums align-middle">{fmt(row.balanceDue)}</td>
                      <td className="px-4 py-4 align-middle">
                        {payKey ? (
                          <span className={`inline-flex whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${payCls}`}>{t(payKey)}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 align-middle">
                        {stKey ? (
                          <span className={`inline-flex whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${purchaseStatusClass(row.status)}`}>{t(stKey)}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(row, "created") || ""}>
                        {labelOf(row, "created") || "—"}
                      </td>
                      <td className="px-4 py-4 align-middle text-slate-600 dark:text-white/90 whitespace-nowrap" title={labelOf(row, "updated") || ""}>
                        {labelOf(row, "updated") || "—"}
                      </td>
                      <td className="px-4 py-4 pr-6 align-middle">
                        <div className="flex items-center gap-2">
                          <Link to={`/assets/purchases/detail/${row.id}`} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10" title={t("view")}>
                            <FiEye className="h-4 w-4" />
                          </Link>
                          {checkRoleAuth(edit_asset_purchase) && row.status === "Draft" && (
                            <Link to={`/assets/purchases/edit/${row.id}`} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10" title={t("edit")}>
                              <AiOutlineEdit className="h-4 w-4" />
                            </Link>
                          )}
                          {checkRoleAuth(delete_asset_purchase) && row.status === "Draft" && (
                            <button type="button" onClick={() => { setRowToDelete(row); popupRef.current?.openModal?.(row); }} className="p-2 rounded-lg hover:bg-rose-50 text-rose-600" title={t("delete")}>
                              <AiOutlineDelete className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </TableState>
            </tbody>
          </table>
        </div>
      </div>

      {list.length > 0 && (
        <div className="flex items-center flex-wrap gap-4 mt-6 pt-5 border-t border-slate-200 dark:border-white/20 [&_.pagination_li.selected_a]:!bg-gradient-to-br [&_.pagination_li.selected_a]:!from-teal-500 [&_.pagination_li.selected_a]:!to-teal-600 [&_.pagination_li.selected_a]:!border-transparent [&_.pagination_li.selected_a]:!text-white [&_.pagination_li_a:hover]:!text-teal-600 [&_.pagination_li_a:hover]:!bg-teal-50 dark:[&_.pagination_li_a:hover]:!border-teal-500 dark:[&_.pagination_li_a:hover]:!text-teal-300 dark:[&_.pagination_li_a:hover]:!bg-teal-500/20">
          <div className="flex items-center gap-4">
            <SelectDropdown
              data={tableRows}
              selected={selRows}
              setSelected={(newVal) => {
                setSelRows?.(newVal);
                setPage?.(1);
              }}
              hideClear
              classes="!h-10 !rounded-lg"
            />
            <span className="whitespace-nowrap">{t("per_page")}</span>
          </div>
          <div className="pagination ltr:ml-auto rtl:mr-auto">
            <Pagination
              breakLabel="..."
              nextLabel={<FaAngleRight />}
              previousLabel={<FaAngleLeft />}
              onPageChange={handlePageClick}
              pageRangeDisplayed={3}
              marginPagesDisplayed={1}
              pageCount={totalPages}
              forcePage={page - 1}
              renderOnZeroPageCount={null}
              containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
            />
          </div>
        </div>
      )}

      <ActionPopup
        ref={popupRef}
        title={t("asset:delete_purchase")}
        description={t("asset:confirm_delete_purchase")}
        onClick={async () => {
          try {
            await onDeleteConfirmed?.(rowToDelete);
            toast.success(t("asset:purchase_deleted"));
          } catch (err) {
            toast.error(err?.message || err || "");
          }
          popupRef.current?.closeModal?.();
          setRowToDelete(null);
        }}
      />
    </>
  );
};

export default AssetPurchasesTable;
