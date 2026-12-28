import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "components/Button";
import { IoAdd } from "react-icons/io5";
import PurchasesTable from "./PurchasesTable";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tableRows, purchaseStatusOptions, purchasePaymentStatusOptions } from "global/constant";
import SelectDropdown from "components/SelectDropdown";
import ResetFiltersButton from "components/ResetFiltersButton";
import { useListFilters } from "hooks/useListFilters";
import { fetchPurchaseInvoices, deletePurchaseInvoice, showPurchaseInvoices, showPurchaseInvoicesTotal, showPurchaseInvoicesLoading, clearPurchaseInvoicesList } from "store/slices/purchaseInvoiceSlice";
import SearchInput from "components/SearchInput";

const { view_purchase_invoice, add_purchase_invoice } = alqadar_role_ids;

const Purchases = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  useEffect(() => {
    return () => {
      dispatch(clearPurchaseInvoicesList());
    };
  }, [dispatch]);
  const navigate = useNavigate();

  const [filters, setFilters, resetFilters, isFiltered] = useListFilters("purchases-list", {
    page: 1,
    limitId: tableRows[0].id,
    search: "",
    status: "",
    paymentStatus: "",
  });
  const statusOpts = [{ id: "", title: "purchase:all_statuses" }, ...purchaseStatusOptions];
  const payOpts = [{ id: "", title: "purchase:all_payment_status" }, ...purchasePaymentStatusOptions, { id: "Returned", title: "purchase:returned" }];
  const { page, search } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];

  const rows = useSelector(showPurchaseInvoices);
  const total = useSelector(showPurchaseInvoicesTotal);
  const loading = useSelector(showPurchaseInvoicesLoading);

  const refreshList = () =>
    dispatch(
      fetchPurchaseInvoices({
        page,
        limit: selRows.id,
        search: search || undefined,
        status: filters.status || undefined,
        paymentStatus: filters.paymentStatus || undefined,
      }),
    );

  useEffect(() => {
    refreshList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, page, selRows.id, search, filters.status, filters.paymentStatus]);

  const totalPages = useMemo(() => Math.ceil((total || 0) / selRows.id) || 1, [total, selRows]);

  const onDeleteConfirmed = async (row) => {
    await dispatch(deletePurchaseInvoice(row.id)).unwrap();
    refreshList();
  };

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-[partners-cardIn_0.5s_ease-out] dark:text-white">
          <div className="flex flex-col space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">
              {t("purchase:purchases_invoices")}
            </h1>
            <p className="text-mutedForeground">
              {t("purchase:purchases_module_desc")}
            </p>
          </div>
          {checkRoleAuth(add_purchase_invoice) && (
            <div className="relative z-10 shrink-0">
              <Button
                className="!w-auto !rounded-lg !h-11 !px-5 flex-row rtl:flex-row-reverse !border-0 !text-white !bg-gradient-to-br !from-teal-500 !to-teal-600 hover:!from-teal-600 hover:!to-teal-700 hover:-translate-y-0.5 disabled:hover:translate-y-0"
                onClick={() => navigate("/purchases/add")}
                type="button"
                title={t("purchase:add_invoice")}
                src=""
                icon={IoAdd}
                btn="primary"
                disabled={false}
                imgClass=""
                loading={false}
                iconClass="h-4 w-4 text-white"
              />
            </div>
          )}
        </div>
        <div className="mt-6 bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7 animate-[partners-cardIn_0.5s_ease-out_0.1s_both]">
          {checkRoleAuth(view_purchase_invoice) && (
            <div className="mb-6 flex flex-col sm:flex-row flex-wrap gap-3 sm:items-center">
              <div className="flex-1 min-w-[200px] min-h-[44px] max-w-md">
                <SearchInput
                  placeholder={t("purchase:search_placeholder")}
                  onSearch={(v) => setFilters({ search: v, page: 1 })}
                  initialValue={search}
                />
              </div>
              <div className="w-full sm:w-44">
                <SelectDropdown
                  data={statusOpts}
                  selected={statusOpts.find((o) => o.id === (filters.status || ""))}
                  setSelected={(o) => setFilters({ status: o?.id || "", page: 1 })}
                  hideClear
                  classes="!h-10 !rounded-lg"
                />
              </div>
              <div className="w-full sm:w-44">
                <SelectDropdown
                  data={payOpts}
                  selected={payOpts.find((o) => o.id === (filters.paymentStatus || ""))}
                  setSelected={(o) => setFilters({ paymentStatus: o?.id || "", page: 1 })}
                  hideClear
                  classes="!h-10 !rounded-lg"
                />
              </div>
              <ResetFiltersButton show={isFiltered} onClick={resetFilters} />
            </div>
          )}
          {checkRoleAuth(view_purchase_invoice) && (
            <PurchasesTable
              data={rows}
              loading={loading}
              page={page}
              setPage={(p) => setFilters({ page: p })}
              selRows={selRows}
              setSelRows={(v) => setFilters({ limitId: v.id, page: 1 })}
              totalPages={totalPages}
              onDeleteConfirmed={onDeleteConfirmed}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default Purchases;
