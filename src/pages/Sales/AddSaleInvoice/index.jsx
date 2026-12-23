import { localTodayIso } from "global/today";
import { useEffect } from "react";
import { askReason } from "global/askReason";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useParams, useNavigate, useLocation } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import Button from "components/Button";
import { SkeletonDetail } from "components/Skeleton";
import { alqadar_role_ids } from "global/alqadarRoles";
import { checkRoleAuth } from "global/helper";
import { toast } from "react-toastify";
import { createSaleInvoice, updateSaleInvoice, updateSaleDeliveryStatus, fetchSaleInvoiceById, showCurrentSaleInvoice, showCurrentSaleInvoiceLoading, clearCurrentSaleInvoice, resetSaleInvoiceDropdown } from "store/slices/saleInvoiceSlice";
import { fetchQuotationById, markQuotationConverted, showCurrentQuotation, clearCurrentQuotation } from "store/slices/quotationSlice";
import SaleInvoiceForm from "./SaleInvoiceForm";
import { resetSalesCustomerDropdown } from "store/slices/salesCustomerSlice";
import { resetWarehouseDropdown } from "store/slices/warehouseSlice";
import { resetVariantDropdown } from "store/slices/variantSlice";

const { add_sales_invoice, edit_sales_invoice } = alqadar_role_ids;

const defaultLine = () => ({ variantId: "", productName: "", qty: 1, price: 0, costPrice: 0, unit: "" });

const DEFAULT_SALE_FORM = {
  customerId: "",
  warehouseId: "",
  receiverName: "",
  products: [defaultLine()],
  taxPercent: 0,
  taxRecoverable: "yes",
  shippingAddress: "",
  deliveryDate: "",
  notes: "",
  // The invoice's own date (books revenue and VAT on this day). Currency
  // isn't sent: the server always uses the company currency.
  invoiceDate: localTodayIso(),
};

const AddSaleInvoice = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  useEffect(() => {
    return () => {
      dispatch(clearCurrentSaleInvoice());
      dispatch(resetSaleInvoiceDropdown());
      dispatch(resetSalesCustomerDropdown());
      dispatch(resetWarehouseDropdown());
      dispatch(resetVariantDropdown());
      dispatch(clearCurrentQuotation());
    };
  }, [dispatch]);
  const navigate = useNavigate();
  const location = useLocation();

  const { id } = useParams();

  // Set only when we arrived here via Quotation's "Continue to Sale Invoice"
  // — the quote is never touched until this form is actually submitted (see
  // onSubmit), so navigating away or refreshing loses nothing on the quote.
  const fromQuotationId = !id ? location.state?.fromQuotationId : null;

  const methods = useForm({
    mode: "onChange",
    defaultValues: DEFAULT_SALE_FORM,
  });
  const {
    handleSubmit,
    reset,
    trigger,
    formState: { isSubmitting },
  } = methods;

  const current = useSelector(showCurrentSaleInvoice);
  const loading = useSelector(showCurrentSaleInvoiceLoading);
  const fromQuotation = useSelector(showCurrentQuotation);

  useEffect(() => {
    if (!id) return;
    dispatch(fetchSaleInvoiceById(id))
      .unwrap()
      .then((inv) => {
        if (!inv) return;
        reset({
          ...DEFAULT_SALE_FORM,
          ...inv,
          taxRecoverable: inv.taxRecoverable === false ? "no" : "yes",
          deliveryDate: inv.deliveryDate ? new Date(inv.deliveryDate).toISOString().slice(0, 10) : "",
          invoiceDate: inv.date ? String(inv.date).slice(0, 10) : "",
          products: inv.products?.length > 0 ? inv.products.map((l) => ({ ...defaultLine(), ...l })) : [defaultLine()],
        });
      })
      .catch(() => {});
  }, [id, reset, dispatch]);

  // Customer, warehouse, product, qty, price and tax all copied over from
  // the quote and then locked (see lockProductFields below) — only each
  // line's batch stays editable, since stock may have moved since the quote
  // was made. The quote's own reference batch is prefilled as the starting
  // point, but re-validated for real (and actually consumed) only when this
  // form is submitted.
  useEffect(() => {
    if (!fromQuotationId) return;
    dispatch(fetchQuotationById(fromQuotationId));
    return () => dispatch(clearCurrentQuotation());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, fromQuotationId]);

  useEffect(() => {
    if (!fromQuotationId || !fromQuotation || fromQuotation.id !== fromQuotationId) return;
    reset({
      ...DEFAULT_SALE_FORM,
      customerId: fromQuotation.customerId,
      warehouseId: fromQuotation.warehouseId,
      taxPercent: fromQuotation.taxPercent ?? 0,
      taxRecoverable: fromQuotation.taxRecoverable === false ? "no" : "yes",
      notes: fromQuotation.notes || "",
      products: fromQuotation.lines?.length
        ? fromQuotation.lines.map((l) => ({
            ...defaultLine(),
            variantId: l.variantId,
            productName: l.productName,
            qty: l.qty,
            price: l.price,
            unit: l.unit || "",
            batchId: l.batchId || "",
            taxPercent: l.taxPercent ?? null,
          }))
        : [defaultLine()],
    });
  }, [fromQuotation, fromQuotationId, reset]);

  useEffect(() => {
    if (id && !checkRoleAuth(edit_sales_invoice)) {
      toast.error(t("sales:not_authorized"));
      navigate("/sales");
    } else if (!id && !checkRoleAuth(add_sales_invoice)) {
      toast.error(t("sales:not_authorized"));
      navigate("/sales");
    }
  }, [id, navigate, t]);

  const onSubmit = async (data) => {
    if (!data.customerId) {
      toast.error(t("sales:customer_required"));
      return;
    }
    if (!data.deliveryDate) {
      toast.error(t("sales:delivery_date_required"));
      return;
    }
    const linesOk = await trigger("products");
    if (!linesOk) {
      toast.error(t("sales:fix_line_qty"));
      return;
    }
    const { invoiceNumber, date, currency, ...rest } = data;
    // The invoice date is fixed once the invoice is posted.
    if (id) delete rest.invoiceDate;
    rest.taxRecoverable = rest.taxRecoverable !== "no";
    try {
      if (id) {
        // Product edits are frozen once Delivered or Cancelled. Pending and
        // In Transit still send products — stock hasn't left yet.
        const productsFrozen =
          current?.deliveryStatus === "Delivered" || current?.deliveryStatus === "Cancelled";
        const payload = productsFrozen
          ? (({ products, taxPercent, ...fields }) => fields)(rest)
          : rest;
        // Cancelling reverses the invoice's journal — a reason is required.
        // Asked before anything is saved, so cancelling the prompt changes nothing.
        let cancelReason;
        if (data.deliveryStatus === "Cancelled" && current?.deliveryStatus !== "Cancelled") {
          cancelReason = await askReason(t, t("sales:cancel_reason_prompt"));
          if (!cancelReason) return;
        }
        await dispatch(updateSaleInvoice({ id, data: payload })).unwrap();
        // deliveryStatus (especially Delivered) posts stock/COGS via the
        // dedicated PATCH — the generic PUT never applies it.
        if (data.deliveryStatus && data.deliveryStatus !== current?.deliveryStatus) {
          await dispatch(updateSaleDeliveryStatus({ id, status: data.deliveryStatus, reason: cancelReason })).unwrap();
        }
        toast.success(t("sales:update_success"));
        navigate(`/sales/detail/${id}`);
      } else {
        const payload = fromQuotationId
          ? { ...rest, convertedFromQuotationId: fromQuotationId, convertedFromQuoteNumber: fromQuotation?.quoteNumber }
          : rest;
        const created = await dispatch(createSaleInvoice(payload)).unwrap();
        toast.success(t("sales:save_success"));
        if (fromQuotationId) {
          try {
            await dispatch(markQuotationConverted({ id: fromQuotationId, invoiceId: created.id })).unwrap();
          } catch (err) {
            toast.error(err?.message || err || "");
          }
        }
        navigate(`/sales/detail/${created.id}`);
      }
    } catch (err) {
      toast.error(err || t("sales:save_failed"));
    }
  };

  if (id && !checkRoleAuth(edit_sales_invoice)) return null;
  if (!id && !checkRoleAuth(add_sales_invoice)) return null;

  // Edit mode renders an empty form until fetchSaleInvoiceById lands and
  // reset() hydrates it — show the skeleton instead of that blank flash.
  if (id && loading && current?.id !== id) {
    return (
      <div className="space-y-6">
        <SkeletonDetail fields={8} />
      </div>
    );
  }

  const isRTL = i18n.dir() === "rtl";

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        <div className="mb-7 relative flex flex-wrap items-center gap-4 animate-[partners-cardIn_0.5s_ease-out] dark:text-white">
          <Button
            type="button"
            onClick={() => navigate("/sales")}
            icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:text-teal-700 dark:bg-white/10 dark:border-white/20 dark:text-white/90 dark:hover:bg-white/20 dark:hover:text-teal-300 transition-all duration-250"
            iconClass="!text-lg"
          />
          <div className="flex flex-col space-y-2 min-w-[200px] flex-1">
            <h1 className="text-3xl font-bold tracking-tight">
              {id ? t("sales:edit_invoice") : t("sales:add_invoice")}
            </h1>
            <p className="text-mutedForeground">
              {id
                ? t("sales:update_invoice_desc")
                : t("sales:add_invoice_desc")}
            </p>
          </div>
        </div>

        {fromQuotationId && (
          <div className="mb-6 p-4 rounded-2xl border border-teal-200 dark:border-teal-500/30 bg-teal-50 dark:bg-teal-500/10">
            <p className="text-sm font-semibold text-teal-700 dark:text-teal-300">
              {t("sales:converting_quotation", { defaultValue: "Converting" })} {fromQuotation?.quoteNumber || ""}
            </p>
            <p className="text-xs text-teal-600/80 dark:text-teal-300/70 mt-0.5">
              {t("sales:converting_quotation_hint", { defaultValue: "Customer, warehouse and products are locked from the quotation — confirm or change each line's batch below, then save to complete the conversion." })}
            </p>
          </div>
        )}

        <FormProvider {...methods}>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-8 border-l-4 !border-l-[var(--color-teal-500)] dark:border-l-teal-500/60"
          >
            <SaleInvoiceForm isEdit={Boolean(id)} invoiceId={id || null} currentDeliveryStatus={current?.deliveryStatus} stockApplied={Boolean(current?.stockApplied)} lockProductFields={Boolean(fromQuotationId)} />

            <div className="flex flex-wrap gap-3 justify-end mt-7 pt-6 border-t border-slate-200 dark:border-white/20">
              <Button
                type="button"
                title={t("cancel")}
                onClick={() => navigate("/sales")}
                className="!rounded-md !bg-slate-200 dark:!bg-white/20 !text-slate-700 dark:!text-white"
              />
              <Button
                type="submit"
                title={id ? t("update") : t("save")}
                btn="primary"
                loading={isSubmitting}
                className="!rounded-md !bg-[var(--color-teal-500)] hover:!bg-[var(--color-teal-600)] !border-0"
              />
            </div>
          </form>
        </FormProvider>
      </div>
    </div>
  );
};

export default AddSaleInvoice;
