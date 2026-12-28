import EmptyResult from "components/EmptyResult";
import { FiCreditCard } from "react-icons/fi";
import { formatDisplayDate } from "global/helper";
import { localTodayIso } from "global/today";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import Button from "components/Button";
import FormInput from "components/FormInput";
import SelectDropdown from "components/SelectDropdown";
import BankAccountSelect from "components/BankAccountSelect";
import { askReason } from "global/askReason";
import { SkeletonDetail } from "components/Skeleton";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { paymentMethodOptions, paymentStatusBadge } from "global/constant";
import { tenantCurrency } from "global/currency";
import { formatMoneyWithCurrency } from "global/helper";
import {
  fetchAssetPurchaseById,
  postAssetPurchase,
  addAssetPurchasePayment,
  reverseAssetPurchasePayment,
  voidAssetPurchase,
  showCurrentAssetPurchase,
  showCurrentAssetPurchaseLoading,
  clearCurrentAssetPurchase,
} from "store/slices/assetPurchaseSlice";
import { tv } from "global/translateValue";

const { view_asset_purchase, edit_asset_purchase, delete_asset_purchase } = alqadar_role_ids;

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

const todayIso = () => localTodayIso();

const translatePaymentMethod = (method, t) => {
  if (!method) return "";
  const slug = paymentMethodOptions.find((o) => o.id === method)?.title || method;
  const pk = `purchase:${slug}`;
  const label = t(pk);
  return label !== pk ? label : t(slug, { defaultValue: method });
};

const AssetPurchaseDetail = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id } = useParams();
  const isRTL = i18n.dir() === "rtl";
  const current = useSelector(showCurrentAssetPurchase);
  const loading = useSelector(showCurrentAssetPurchaseLoading);
  const [posting, setPosting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payDate, setPayDate] = useState(localTodayIso());
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState(null);
  const [payRef, setPayRef] = useState("");
  const [payBank, setPayBank] = useState(null);

  const payMethodOpts = useMemo(
    () =>
      paymentMethodOptions.map((o) => {
        const pk = `purchase:${o.title}`;
        const label = t(pk);
        return { id: o.id, title: label !== pk ? label : t(o.title) };
      }),
    [t],
  );

  useEffect(() => {
    if (id) dispatch(fetchAssetPurchaseById(id));
    return () => dispatch(clearCurrentAssetPurchase());
  }, [dispatch, id]);

  if (!checkRoleAuth(view_asset_purchase)) return null;
  if (loading && current?.id !== id) {
    return <div className="space-y-6"><SkeletonDetail fields={8} /></div>;
  }
  if (!current) return null;

  const fmt = (n) => formatMoneyWithCurrency(n, tenantCurrency());

  const handlePost = async () => {
    setPosting(true);
    try {
      await dispatch(postAssetPurchase(id)).unwrap();
      toast.success(t("asset:purchase_posted"));
    } catch (err) {
      toast.error(err?.message || err || "");
    } finally {
      setPosting(false);
    }
  };

  const handlePay = async () => {
    const amount = Number(payAmount);
    if (!payDate) {
      toast.error(t("purchase:payment_date_required", { defaultValue: "Payment date is required" }));
      return;
    }
    if (!amount || amount <= 0) {
      toast.error(t("purchase:payment_amount_required"));
      return;
    }
    if (!payMethod?.id) {
      toast.error(t("purchase:payment_method_required", { defaultValue: "Select a payment method" }));
      return;
    }
    setPaying(true);
    try {
      await dispatch(addAssetPurchasePayment({
        id,
        data: {
          date: payDate,
          amount,
          method: payMethod.id,
          reference: payRef || undefined,
          bankAccountId: payBank?.id || undefined,
        },
      })).unwrap();
      toast.success(t("purchase:payment_recorded"));
      setPayAmount("");
      setPayRef("");
      setPayDate(localTodayIso());
      setPayMethod(null);
      setPayBank(null);
    } catch (err) {
      toast.error(err?.message || err || "");
    } finally {
      setPaying(false);
    }
  };

  const handleReversePayment = async (p) => {
    const reason = await askReason(t, t("asset:reverse_payment_prompt"));
    if (!reason) return;
    try {
      await dispatch(reverseAssetPurchasePayment({ id, paymentId: p.id, reason })).unwrap();
      toast.success(t("asset:payment_reversed"));
    } catch (err) {
      toast.error(err?.message || err || "");
    }
  };

  const handleVoid = async () => {
    const reason = await askReason(t, t("asset:void_purchase_prompt"));
    if (!reason) return;
    try {
      await dispatch(voidAssetPurchase({ id, reason })).unwrap();
      toast.success(t("asset:purchase_voided"));
    } catch (err) {
      toast.error(err?.message || err || "");
    }
  };

  return (
    <div className="relative min-h-[60vh] space-y-6">
      <div className="flex flex-wrap items-center gap-4 dark:text-white">
        <Button type="button" onClick={() => navigate("/assets/purchases")} icon={isRTL ? FiArrowRight : FiArrowLeft}
          className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 dark:bg-white/10 dark:border-white/20" iconClass="!text-lg" />
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-3xl font-bold">{current.purchaseNumber}</h1>
          <p className="text-mutedForeground">{current.supplierName} · {formatDisplayDate(current.date, "—")}</p>
        </div>
        {current.status === "Draft" && checkRoleAuth(edit_asset_purchase) && (
          <div className="flex gap-2">
            <Button type="button" title={t("edit")} onClick={() => navigate(`/assets/purchases/edit/${id}`)} className="!rounded-md" />
            <Button type="button" title={t("asset:post_purchase")} loading={posting} onClick={handlePost}
              className="!rounded-md !border-0 !text-white !bg-teal-500 hover:!bg-teal-600" />
          </div>
        )}
        {current.status === "Posted" && checkRoleAuth(delete_asset_purchase) && (
          <Button type="button" title={t("asset:void_asset")} onClick={handleVoid}
            className="!w-auto !rounded-md !px-5 !border-0 !text-white !bg-rose-500 hover:!bg-rose-600" />
        )}
      </div>
      {current.status === "Voided" && (
        <p className="text-rose-600 text-sm">
          {t("asset:voided_on", { date: formatDisplayDate(current.voidedAt, "—") })}{current.voidReason ? ` — ${current.voidReason}` : ""}
        </p>
      )}

      <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7 border-l-4 !border-l-[var(--color-teal-500)]">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 text-sm">
          <div>
            <p className="text-xs text-slate-500 uppercase">{t("asset:status")}</p>
            <p className="mt-1">
              {purchaseStatusKey(current.status) ? (
                <span className={`inline-flex whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${purchaseStatusClass(current.status)}`}>
                  {t(purchaseStatusKey(current.status))}
                </span>
              ) : (
                <span className="font-semibold">{tv(current.status)}</span>
              )}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase">{t("asset:payment_status")}</p>
            <p className="mt-1">
              {paymentLabelKey(current.paymentStatus) ? (
                <span className={`inline-flex whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${paymentStatusBadge[current.paymentStatus] || paymentStatusBadge.Pending}`}>
                  {t(paymentLabelKey(current.paymentStatus))}
                </span>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </p>
          </div>
          <div><p className="text-xs text-slate-500 uppercase">{t("asset:total")}</p><p className="font-semibold mt-1">{fmt(current.total)}</p></div>
          <div><p className="text-xs text-slate-500 uppercase">{t("asset:amount_paid")}</p><p className="font-semibold mt-1">{fmt(current.paidAmount)}</p></div>
          <div><p className="text-xs text-slate-500 uppercase">{t("asset:balance_due")}</p><p className="font-semibold mt-1">{fmt(current.balanceDue)}</p></div>
          <div><p className="text-xs text-slate-500 uppercase">{t("created_by")}</p><p className="font-semibold mt-1">{current.createdByName || "—"}</p></div>
          <div><p className="text-xs text-slate-500 uppercase">{t("updated_by")}</p><p className="font-semibold mt-1">{current.updatedByName || "—"}</p></div>
        </div>
      </div>

      <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7">
        <h2 className="text-lg font-bold mb-4">{t("asset:purchase_lines")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-start text-xs uppercase text-slate-500">
                <th className="pb-2">{t("asset:asset_name")}</th>
                <th className="pb-2">{t("asset:category")}</th>
                <th className="pb-2">{t("asset:qty")}</th>
                <th className="pb-2">{t("asset:unit_price")}</th>
                <th className="pb-2">{t("asset:serial_number")}</th>
                <th className="pb-2">{t("asset:location")}</th>
              </tr>
            </thead>
            <tbody>
              {(current.lines || []).map((line, i) => (
                <tr key={i} className="border-t border-slate-100 dark:border-white/10">
                  <td className="py-2.5">{line.name}</td>
                  <td className="py-2.5">{line.categoryName || "—"}</td>
                  <td className="py-2.5">{line.qty}</td>
                  <td className="py-2.5">{fmt(line.price)}</td>
                  <td className="py-2.5">{line.serialNumber || "—"}</td>
                  <td className="py-2.5">{line.location || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {current.status === "Posted" && (
          <p className="text-xs text-slate-400 mt-3">{t("asset:posted_creates_assets")}</p>
        )}
      </div>

      {current.status === "Posted" && (
        <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{t("purchase:payment_history")}</h2>
            <Link to="/assets" className="text-sm font-semibold text-teal-600 hover:underline">{t("asset:view_register")}</Link>
          </div>
          {(current.paymentHistory || []).length === 0 ? (
            <EmptyResult compact icon={FiCreditCard} title={t("asset:no_payments")} />
          ) : (
            <ul className="space-y-2">
              {(current.paymentHistory || []).map((p, i) => (
                <li key={p.id || i} className="flex justify-between gap-3 text-sm border-b border-slate-100 dark:border-white/10 pb-2">
                  <span className={p.reversedAt ? "line-through opacity-60" : ""}>
                    {formatDisplayDate(p.date, "—")}
                    {p.method ? ` · ${translatePaymentMethod(p.method, t)}` : ""}
                    {p.bankAccountName ? ` · ${p.bankAccountName}` : ""}
                    {p.reference ? ` · ${p.reference}` : ""}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={`font-semibold ${p.reversedAt ? "line-through opacity-60" : ""}`}>{fmt(p.amount)}</span>
                    {p.reversedAt ? (
                      <span className="text-xs text-rose-600" title={p.reverseReason || ""}>{t("asset:payment_reversed_label")}</span>
                    ) : p.id && p.journalEntryId && checkRoleAuth(delete_asset_purchase) ? (
                      <button type="button" onClick={() => handleReversePayment(p)} className="text-xs font-semibold text-rose-600 hover:underline">
                        {t("asset:reverse")}
                      </button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {checkRoleAuth(edit_asset_purchase) && (current.balanceDue || 0) > 0 && (
            <div className="mt-2 p-5 rounded-2xl border-2 border-teal-200 dark:border-teal-500/30 bg-teal-50/40 dark:bg-teal-500/5 space-y-4">
              <h3 className="font-semibold text-slate-800 dark:text-white">{t("purchase:record_payment")}</h3>
              <p className="text-sm text-mutedForeground">{t("asset:record_payment_hint")}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <FormInput label={t("purchase:payment_date")} type="date" value={payDate} onValueChange={setPayDate} max={todayIso()} />
                <FormInput label={t("purchase:amount_paid")} type="number" value={payAmount} onValueChange={setPayAmount} min={0.01} decimal decimalPlaces={2} />
                <SelectDropdown
                  label={t("purchase:payment_method")}
                  data={payMethodOpts}
                  selected={payMethod}
                  setSelected={setPayMethod}
                  hideClear
                  classes="!h-[46px] !rounded-lg"
                />
                <FormInput label={t("purchase:reference")} value={payRef} onValueChange={setPayRef} maxLength={100} />
                {payMethod?.id !== "Cash" && (
                  <BankAccountSelect value={payBank} onChange={setPayBank} classes="!h-[46px] !rounded-lg" />
                )}
              </div>
              <div className="flex justify-end">
                <Button type="button" title={t("purchase:record_payment")} loading={paying} onClick={handlePay}
                  className="!rounded-md !border-0 !text-white !bg-teal-500 hover:!bg-teal-600" />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AssetPurchaseDetail;
