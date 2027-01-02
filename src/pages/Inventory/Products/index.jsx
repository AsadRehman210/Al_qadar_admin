import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "components/Button";
import { IoAdd } from "react-icons/io5";
import SelectDropdown from "components/SelectDropdown";
import SearchInput from "components/SearchInput";
import ProductsTable from "./ProductsTable";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { tableRows, productTypeFilterOptions } from "global/constant";
import { fetchProducts, showProducts, showProductsTotal, showProductsLoading, clearProductsList } from "store/slices/productSlice";
import ExportButton from "components/ExportButton";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { useListFilters } from "hooks/useListFilters";

const { add_inventory_product, view_inventory_product } = alqadar_role_ids;

const Products = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  useEffect(() => {
    return () => {
      dispatch(clearProductsList());
    };
  }, [dispatch]);
  const navigate = useNavigate();

  const [filters, setFilters] = useListFilters("inventory-products", {
    page: 1,
    limitId: tableRows[0].id,
    search: "",
    typeId: productTypeFilterOptions[0].id,
  });
  const { page, search } = filters;
  const selRows = tableRows.find((r) => r.id === filters.limitId) || tableRows[0];
  const selType = productTypeFilterOptions.find((o) => o.id === filters.typeId) || productTypeFilterOptions[0];
  const setPage = (v) => setFilters({ page: v });

  const products = useSelector(showProducts);
  const totalRecords = useSelector(showProductsTotal);
  const loading = useSelector(showProductsLoading);

  const refreshList = () => dispatch(fetchProducts({
    page,
    limit: selRows.id,
    search: search || undefined,
    productType: selType.id || undefined,
  }));

  useEffect(() => {
    refreshList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, page, selRows.id, search, selType.id]);

  const totalPages = useMemo(() => Math.ceil((totalRecords || 0) / selRows.id) || 1, [totalRecords, selRows]);

  const exportColumns = [
    { label: t("product:product_name"), key: "productName" },
    { label: t("product:category"), key: "categoryName" },
    { label: t("product:product_type"), key: "productType" },
  ];

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-[partners-cardIn_0.5s_ease-out] dark:text-white">
          <div className="flex flex-col space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">
              {t("product:products")}
            </h1>
            <p className="text-mutedForeground">{t("product:module_desc")}</p>
          </div>
          <div className="relative z-10 shrink-0 flex flex-wrap gap-2.5">
            <ExportButton
              columns={exportColumns}
              filename="products.xlsx"
              title={t("product:export")}
              // Every row matching the filters, not only the page on screen.
              fetchData={() =>
                erpGet(`${erpUrls.products}?${buildQuery({ page: 1, limit: 0, search: search || undefined, productType: selType.id || undefined })}`)
                  .then((res) => (res?.success ? res.result || [] : []))
              }
            />
            {checkRoleAuth(add_inventory_product) && (
              <Button
                className="!w-auto !rounded-lg !h-11 !px-5 !bg-white dark:!bg-white/10 !text-slate-700 dark:!text-white !border !border-slate-200 dark:!border-white/20"
                onClick={() => navigate("/inventory/products/import")}
                type="button"
                title={t("product:import_products")}
              />
            )}
            {checkRoleAuth(add_inventory_product) && (
              <Button
                className="!w-auto !rounded-lg !h-11 !px-5 flex-row rtl:flex-row-reverse !border-0 !text-white !bg-gradient-to-br !from-teal-500 !to-teal-600 hover:!from-teal-600 hover:!to-teal-700 hover:-translate-y-0.5 disabled:hover:translate-y-0"
                onClick={() => navigate("/inventory/products/add")}
                type="button"
                title={t("product:add_product")}
                src=""
                icon={IoAdd}
                btn="primary"
                disabled={false}
                imgClass=""
                loading={false}
                iconClass="h-4 w-4 text-white"
              />
            )}
          </div>
        </div>
        <div className="mt-6 bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7 animate-[partners-cardIn_0.5s_ease-out_0.1s_both]">
          {checkRoleAuth(view_inventory_product) && (
            <>
              <div className="flex flex-wrap items-center gap-3 mb-5">
                <div className="flex-1 min-w-[220px] max-w-xs">
                  <SearchInput
                    placeholder={`${t("search")}...`}
                    onSearch={(v) => setFilters({ search: v, page: 1 })}
                    initialValue={search}
                  />
                </div>
                <div className="w-full sm:w-48">
                  <SelectDropdown
                    data={productTypeFilterOptions}
                    selected={selType}
                    setSelected={(v) => setFilters({ typeId: (v || productTypeFilterOptions[0]).id, page: 1 })}
                    hideClear
                    classes="!h-10 !rounded-lg"
                  />
                </div>
              </div>
              <ProductsTable
                data={products}
                loading={loading}
                page={page}
                setPage={setPage}
                selRows={selRows}
                setSelRows={(v) => setFilters({ limitId: v.id, page: 1 })}
                totalPages={totalPages}
                onDeleted={refreshList}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Products;
