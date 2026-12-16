import { formatDisplayDate } from "global/helper";
import { localTodayIso } from "global/today";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useParams, useNavigate, Link } from "react-router";
import { useTranslation } from "react-i18next";
import { FiArrowLeft, FiArrowRight, FiAlertTriangle, FiShield, FiTool, FiUser, FiTrendingDown, FiTrendingUp, FiTrash2, FiMapPin, FiFile, FiDownload, FiPaperclip, FiPrinter, FiCreditCard } from "react-icons/fi";
import { FaRegEdit } from "react-icons/fa";
import { AiOutlineDelete } from "react-icons/ai";
import { toast } from "react-toastify";
import QRCode from "qrcode";
import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import Button from "components/Button";
import FormInput from "components/FormInput";
import FormTextarea from "components/FormTextarea";
import SelectDropdown from "components/SelectDropdown";
import BankAccountSelect from "components/BankAccountSelect";
import { askReason } from "global/askReason";
import { checkRoleAuth, toDateInput } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import {
  assetMaintenanceTypeOptions,
  assetMaintenanceStatusOptions,
  assetDisposalMethodOptions,
  assetDocumentTypeOptions,
  paymentMethodOptions,
  paymentStatusBadge,
  assetStatusBadge,
} from "global/constant";
import {
  fetchAssetById,
  assignAsset,
  returnAsset,
  addAssetMaintenance,
  updateAssetInsurance,
  transferAssetLocation,
  addAssetDocument,
  removeAssetDocument,
  disposeAsset,
  addAssetDisposalReceipt,
  postAssetDepreciation,
  postAssetAppreciation,
  addAssetPayment,
  reverseAssetPayment,
  voidAsset,
  showCurrentAsset,
  showCurrentAssetLoading,
  clearCurrentAsset,
} from "store/slices/assetSlice";
import ApiSelectDropdown from "components/ApiSelectDropdown";
import { loadEmployees, makeLoader } from "global/dropdownLoaders";
import { erpUrls } from "global/config";
import {
  fetchJournalEntryById,
  showCurrentJournalEntry,
  clearCurrentJournalEntry,
} from "store/slices/financeSlice";
import { SkeletonDetail, SkeletonTable } from "components/Skeleton";

const { edit_asset, delete_asset } = alqadar_role_ids;

const TAB_CLASS = "whitespace-nowrap cursor-pointer py-3 px-5 rounded-lg h-11 flex items-center gap-1.5 font-medium text-sm text-slate-500 dark:text-white/70 transition-all outline-none data-[selected]:bg-[var(--color-teal-500)] data-[selected]:text-white hover:text-teal-700 hover:bg-teal-500/10 dark:hover:text-white dark:hover:bg-teal-500/20";

const fmt = (n, currency = "SAR") => `${(parseFloat(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
const fmtN = (n) => (parseFloat(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (v) => (formatDisplayDate(v, "—"));

const statusKey = (s) => {
  const map = {
    "In use": "asset:st_in_use",
    "In storage": "asset:st_storage",
    Maintenance: "asset:st_maintenance",
    Disposed: "asset:st_disposed",
    Voided: "asset:st_voided",
  };
  return map[s] || "asset:st_in_use";
};

const statusClass = (s) => assetStatusBadge[s] || assetStatusBadge["In use"];

const paymentStatusLabel = (s, t) => {
  if (s === "Cleared") return t("asset:pay_status_fully_paid");
  if (s === "Partial") return t("asset:pay_status_partial");
  if (s === "Pending") return t("asset:pay_status_pending");
  return null;
};

const isExpiringSoon = (dateStr) => {
  if (!dateStr) return false;
  const days = Math.round((new Date(dateStr).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  return days <= 60;
};

// Mirrors the server's calcBookValueAt (asset-service.ts) exactly — a pure
// display computation, no backend round-trip needed for the schedule view.
const calcDepreciationSchedule = (asset) => {
  const cost = parseFloat(asset.purchaseCost) || parseFloat(asset.currentValue) || 0;
  const salvage = parseFloat(asset.salvageValue) || 0;
  const years = parseInt(asset.usefulLifeYears, 10) || 5;
  const method = asset.depreciationMethod || "straight_line";
  const purchaseDate = asset.purchaseDate ? new Date(asset.purchaseDate) : new Date();
  const rows = [];

  if (method === "straight_line") {
    const annualDep = (cost - salvage) / years;
    let bookValue = cost;
    for (let y = 1; y <= years; y++) {
      const dep = Math.round(annualDep * 100) / 100;
      bookValue = Math.max(salvage, Math.round((bookValue - dep) * 100) / 100);
      const d = new Date(purchaseDate);
      d.setFullYear(d.getFullYear() + y);
      rows.push({ year: y, date: d.toISOString().slice(0, 10), depreciation: dep, accumulatedDep: Math.round((cost - bookValue) * 100) / 100, bookValue });
    }
  } else {
    const rate = 2 / years;
    let bookValue = cost;
    let accDep = 0;
    for (let y = 1; y <= years; y++) {
      const dep = Math.max(0, Math.round(Math.min(bookValue * rate, bookValue - salvage) * 100) / 100);
      bookValue = Math.max(salvage, Math.round((bookValue - dep) * 100) / 100);
      accDep = Math.round((cost - bookValue) * 100) / 100;
      const d = new Date(purchaseDate);
      d.setFullYear(d.getFullYear() + y);
      rows.push({ year: y, date: d.toISOString().slice(0, 10), depreciation: dep, accumulatedDep: accDep, bookValue });
    }
  }
  return rows;
};

const calcCurrentBookValue = (asset) => parseFloat(asset.currentValue) || 0;

/** Mirrors backend IAS 16 daily pro-rata suggestion (current month to date). */
const suggestMonthlyDep = (asset) => {
  const salvage = parseFloat(asset.salvageValue) || 0;
  const years = Math.max(1, parseInt(asset.usefulLifeYears, 10) || 5);
  const book = parseFloat(asset.currentValue) || parseFloat(asset.purchaseCost) || 0;
  const depreciable = Math.max(0, Math.round((book - salvage) * 100) / 100);
  if (depreciable <= 0) return 0;
  const lifeStart = asset.purchaseDate || asset.createdAt;
  if (!lifeStart) return 0;
  const start = new Date(lifeStart);
  const lifeStartUtc = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const lifeEnd = new Date(Date.UTC(lifeStartUtc.getUTCFullYear() + years, lifeStartUtc.getUTCMonth(), lifeStartUtc.getUTCDate()));
  lifeEnd.setUTCDate(lifeEnd.getUTCDate() - 1);
  const now = new Date();
  const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let from = periodStart < lifeStartUtc ? lifeStartUtc : periodStart;
  if (asset.lastDepreciationThrough) {
    const through = new Date(asset.lastDepreciationThrough);
    const next = new Date(Date.UTC(through.getUTCFullYear(), through.getUTCMonth(), through.getUTCDate() + 1));
    if (next > from) from = next;
  }
  const to = today < lifeEnd ? today : lifeEnd;
  if (from > to) return 0;
  const days = Math.floor((to - from) / 86400000) + 1;
  const remainingLifeDays = Math.floor((lifeEnd - from) / 86400000) + 1;
  if (remainingLifeDays <= 0) return 0;
  if (asset.depreciationMethod === "declining") {
    return Math.min(depreciable, Math.round(book * (2 / years) * (days / 365) * 100) / 100);
  }
  return Math.min(depreciable, Math.round(depreciable * (days / remainingLifeDays) * 100) / 100);
};

const AssetDetail = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id } = useParams();
  const isRTL = i18n.language === "ar";

  const asset = useSelector(showCurrentAsset);
  const assetLoading = useSelector(showCurrentAssetLoading);
  const journalEntry = useSelector(showCurrentJournalEntry);
  const todayStr = localTodayIso();
  const purchaseMin = toDateInput(asset?.purchaseDate);
  const activeAssignDate = toDateInput(
    asset?.assignmentHistory?.find((h) => !h.returnDate)?.assignedDate,
  );

  useEffect(() => {
    if (id) dispatch(fetchAssetById(id));
    return () => {
      dispatch(clearCurrentAsset());
      dispatch(clearCurrentJournalEntry());
    };
  }, [dispatch, id]);
  useEffect(() => {
    if (asset?.disposal?.journalEntryId) dispatch(fetchJournalEntryById(asset.disposal.journalEntryId));
  }, [dispatch, asset?.disposal?.journalEntryId]);

  const payMethodOpts = useMemo(
    () => paymentMethodOptions.map((o) => ({ id: o.id, title: t(`purchase:${o.title}`, { defaultValue: o.id }) })),
    [t],
  );

  const methodLabel = (method) => {
    if (!method) return "—";
    const opt = paymentMethodOptions.find((o) => o.id === method);
    if (opt) return t(`purchase:${opt.title}`, { defaultValue: method });
    return method;
  };

  const maintTypeOpts = useMemo(
    () => assetMaintenanceTypeOptions.map((o) => ({
      id: o.id,
      title: t(`asset:mt_${o.id.toLowerCase().replace(/\s+/g, "_")}`, { defaultValue: o.title }),
    })),
    [t],
  );
  const maintStatusOpts = useMemo(
    () => assetMaintenanceStatusOptions.map((o) => ({
      id: o.id,
      title: t(`asset:ms_${o.id.toLowerCase().replace(/\s+/g, "_")}`, { defaultValue: o.title }),
    })),
    [t],
  );
  const disposalMethodOpts = useMemo(
    () => assetDisposalMethodOptions.map((o) => ({
      id: o.id,
      title: t(`asset:dm_${o.id.toLowerCase().replace(/\s+/g, "_")}`, { defaultValue: o.title }),
    })),
    [t],
  );
  const docTypeOpts = useMemo(
    () => assetDocumentTypeOptions.map((o) => {
      const keyMap = {
        Invoice: "doc_type_invoice",
        "Warranty Card": "doc_type_warranty",
        Manual: "doc_type_manual",
        Photo: "doc_type_photo",
        Other: "doc_type_other",
      };
      return { id: o.id, title: t(`asset:${keyMap[o.id] || "doc_type_other"}`, { defaultValue: o.title }) };
    }),
    [t],
  );

  const [paying, setPaying] = useState(false);
  const [payDate, setPayDate] = useState(localTodayIso());
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState(null);
  const [payRef, setPayRef] = useState("");
  const [payBank, setPayBank] = useState(null);
  const [maintBank, setMaintBank] = useState(null);
  const [dispBank, setDispBank] = useState(null);
  // Sold on credit: the buyer is a customer and pays later (receipts below).
  const [dispCustomer, setDispCustomer] = useState(null);
  const customerLoader = useMemo(
    () => makeLoader(erpUrls.customers, (c) => ({ value: c.id, label: c.name || c.id, id: c.id })),
    [],
  );
  const [receipt, setReceipt] = useState({ date: localTodayIso(), amount: "", reference: "" });
  const [receiptBank, setReceiptBank] = useState(null);
  const [savingReceipt, setSavingReceipt] = useState(false);

  useEffect(() => {
    if (!payMethod && payMethodOpts.length) setPayMethod(payMethodOpts[0]);
  }, [payMethod, payMethodOpts]);

  // Assignment form state
  const [showAssign, setShowAssign] = useState(false);
  const [assignEmp, setAssignEmp] = useState(null);
  // Active employees, paginated + server-searched.
  const employeeLoader = useMemo(() => loadEmployees({ status: "active" }), []);
  const [assignDate, setAssignDate] = useState(localTodayIso());
  const [assignNotes, setAssignNotes] = useState("");
  const [showReturn, setShowReturn] = useState(false);
  const [returnDate, setReturnDate] = useState(localTodayIso());
  const [returnNotes, setReturnNotes] = useState("");

  // Maintenance form state
  const [showMaintForm, setShowMaintForm] = useState(false);
  const [maint, setMaint] = useState({ date: localTodayIso(), type: "Scheduled", description: "", cost: "", vendor: "", status: "Planned", nextMaintenanceDate: "" });

  // Insurance form state
  const [showInsuranceForm, setShowInsuranceForm] = useState(false);
  const [ins, setIns] = useState({});

  // Disposal form state
  const [showDisposalForm, setShowDisposalForm] = useState(false);
  const [disp, setDisp] = useState({ date: localTodayIso(), method: "Sold", salePrice: "", taxPercent: "", reason: "" });

  // Location transfer form state
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [transfer, setTransfer] = useState({ location: "", date: localTodayIso(), notes: "" });

  // Document form state (URL-based — no file-storage backend exists yet)
  const [showDocForm, setShowDocForm] = useState(false);
  const [docType, setDocType] = useState(assetDocumentTypeOptions[0].id);
  const [docName, setDocName] = useState("");
  const [docUrl, setDocUrl] = useState("");

  // QR tag modal state
  const [showTagModal, setShowTagModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [valAmount, setValAmount] = useState("");
  const [valDate, setValDate] = useState(localTodayIso());
  const [valNotes, setValNotes] = useState("");
  const [valSubmitting, setValSubmitting] = useState(false);

  if (assetLoading && !asset) {
    return <SkeletonDetail fields={9} />;
  }

  if (!asset) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-600 dark:text-white/70">{t("no_record_found")}</p>
        <Button title={t("back")} onClick={() => navigate("/assets")} className="mt-4" />
      </div>
    );
  }

  const panelCls = "bg-white dark:bg-white/10 dark:backdrop-blur-xl border border-slate-200 dark:border-white/20 rounded-3xl p-7 border-l-4 !border-l-[var(--color-teal-500)]";
  const deprSchedule = calcDepreciationSchedule(asset);
  const bookValue = calcCurrentBookValue(asset);
  const purchaseCost = parseFloat(asset.purchaseCost) || parseFloat(asset.currentValue) || 0;
  const grossCapitalized = parseFloat(asset.capitalizedAmount) || purchaseCost;
  const accDep = Math.max(0, Math.round((grossCapitalized - bookValue) * 100) / 100);
  const monthlySuggestion = suggestMonthlyDep(asset);
  // Disposed and voided assets are closed — nothing can change on them.
  const closed = asset.status === "Disposed" || asset.status === "Voided";
  // Only an asset that put an amount in Accounts Payable has a balance to
  // pay (an opening asset booked to equity has none).
  const showAssetPayments =
    asset.acquisitionType === "purchased" ||
    (asset.acquisitionType === "opening" && Boolean(asset.paymentStatus)) ||
    (Array.isArray(asset.paymentHistory) && asset.paymentHistory.length > 0);
  // Fallback when API has not yet stamped payment fields on older opening assets.
  const payableFallback =
    Number(asset.purchaseCost) ||
    Number(asset.capitalizedAmount) ||
    Number(asset.currentValue) ||
    0;
  const paidFallback = Array.isArray(asset.paymentHistory)
    ? asset.paymentHistory.filter((p) => !p.reversedAt).reduce((s, p) => s + (Number(p.amount) || 0), 0)
    : Number(asset.paidAmount) || 0;
  const balanceDue =
    asset.balanceDue != null && asset.balanceDue !== ""
      ? Number(asset.balanceDue) || 0
      : Math.max(0, Math.round((payableFallback - paidFallback) * 100) / 100);
  const displayPayStatus = showAssetPayments ? (asset.paymentStatus || "Pending") : null;
  const displayPayLabel = displayPayStatus ? paymentStatusLabel(displayPayStatus, t) : null;

  const handleRecordPayment = async () => {
    const amount = Number(payAmount);
    if (!payDate) {
      toast.error(t("purchase:payment_date_required", { defaultValue: "Payment date is required" }));
      return;
    }
    if (!amount || amount <= 0) {
      toast.error(t("purchase:payment_amount_required"));
      return;
    }
    if (amount > balanceDue + 0.001) {
      toast.error(t("purchase:payment_exceeds_balance", { defaultValue: "Amount exceeds balance due" }));
      return;
    }
    if (!payMethod?.id) {
      toast.error(t("purchase:payment_method_required", { defaultValue: "Select a payment method" }));
      return;
    }
    setPaying(true);
    try {
      await dispatch(addAssetPayment({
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
      setPayMethod(payMethodOpts[0] || null);
      setPayBank(null);
    } catch (message) {
      toast.error(message || t("asset:action_failed"));
    } finally {
      setPaying(false);
    }
  };

  const handlePostDepreciation = async () => {
    const amount = parseFloat(valAmount);
    if (!(amount > 0)) {
      toast.error(t("asset:valuation_amount_required", { defaultValue: "Enter a valid amount greater than zero." }));
      return;
    }
    setValSubmitting(true);
    try {
      await dispatch(postAssetDepreciation({
        id,
        data: { amount, date: valDate, notes: valNotes || undefined },
      })).unwrap();
      toast.success(t("asset:depreciation_posted"));
      setValAmount("");
      setValNotes("");
    } catch (message) {
      toast.error(message || t("asset:action_failed"));
    } finally {
      setValSubmitting(false);
    }
  };

  const handlePostAppreciation = async () => {
    const amount = parseFloat(valAmount);
    if (!(amount > 0)) {
      toast.error(t("asset:valuation_amount_required", { defaultValue: "Enter a valid amount greater than zero." }));
      return;
    }
    setValSubmitting(true);
    try {
      await dispatch(postAssetAppreciation({
        id,
        data: { amount, date: valDate, notes: valNotes || undefined },
      })).unwrap();
      toast.success(t("asset:appreciation_posted"));
      setValAmount("");
      setValNotes("");
    } catch (message) {
      toast.error(message || t("asset:action_failed"));
    } finally {
      setValSubmitting(false);
    }
  };

  const handleAssign = async () => {
    if (!assignEmp) return;
    if (!assignDate) { toast.error(t("asset:date_required", { defaultValue: "Date is required" })); return; }
    try {
      await dispatch(assignAsset({ id, data: { employeeId: assignEmp.id, assignedDate: assignDate, notes: assignNotes } })).unwrap();
      toast.success(t("asset:asset_assigned"));
      setShowAssign(false); setAssignEmp(null); setAssignNotes("");
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };
  const handleReturn = async () => {
    if (!returnDate) { toast.error(t("asset:date_required", { defaultValue: "Date is required" })); return; }
    try {
      await dispatch(returnAsset({ id, data: { returnDate, notes: returnNotes } })).unwrap();
      toast.success(t("asset:asset_returned"));
      setShowReturn(false); setReturnNotes("");
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };
  const handleAddMaint = async () => {
    if (!maint.date) { toast.error(t("asset:date_required", { defaultValue: "Date is required" })); return; }
    if (String(maint.description || "").trim().length < 5) {
      toast.error(t("asset:description_min", { defaultValue: "Description must be at least 5 characters" }));
      return;
    }
    const maintCost = parseFloat(maint.cost) || 0;
    // A cost is booked as an expense and paid from a bank/cash account.
    if (maintCost > 0 && !maintBank?.id) {
      toast.error(t("asset:maint_bank_required"));
      return;
    }
    try {
      await dispatch(addAssetMaintenance({ id, data: { ...maint, cost: maintCost, bankAccountId: maintCost > 0 ? maintBank.id : undefined } })).unwrap();
      toast.success(t("asset:maintenance_added"));
      setShowMaintForm(false);
      setMaint({ date: localTodayIso(), type: "Scheduled", description: "", cost: "", vendor: "", status: "Planned", nextMaintenanceDate: "" });
      setMaintBank(null);
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };
  const handleSaveInsurance = async () => {
    const anyIns = [ins.policyNo, ins.provider, ins.startDate, ins.expiryDate, ins.premiumAmount, ins.coverageAmount, ins.notes]
      .some((x) => String(x ?? "").trim() !== "");
    if (anyIns && (!String(ins.policyNo || "").trim() || !String(ins.provider || "").trim() || !ins.startDate || !ins.expiryDate)) {
      toast.error(t("asset:insurance_fields_required", { defaultValue: "Policy no, insurer and both dates are required when insurance is filled" }));
      return;
    }
    if (ins.startDate && ins.expiryDate && ins.expiryDate < ins.startDate) {
      toast.error(t("asset:expiry_after_start", { defaultValue: "Must be on or after start date" }));
      return;
    }
    if (ins.coverageAmount !== "" && ins.premiumAmount !== "" && Number(ins.coverageAmount) < Number(ins.premiumAmount)) {
      toast.error(t("asset:coverage_below_premium", { defaultValue: "Coverage should be at least the premium" }));
      return;
    }
    try {
      await dispatch(updateAssetInsurance({
        id,
        data: {
          policyNo: ins.policyNo || undefined,
          provider: ins.provider || undefined,
          startDate: ins.startDate || undefined,
          expiryDate: ins.expiryDate || undefined,
          premiumAmount: ins.premiumAmount === "" ? undefined : parseFloat(ins.premiumAmount) || 0,
          coverageAmount: ins.coverageAmount === "" ? undefined : parseFloat(ins.coverageAmount) || 0,
          notes: ins.notes || undefined,
        },
      })).unwrap();
      toast.success(t("asset:insurance_saved"));
      setShowInsuranceForm(false);
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };
  const handleDispose = async () => {
    if (String(disp.reason || "").trim().length < 5) {
      toast.error(t("asset:reason_min", { defaultValue: "Reason must be at least 5 characters" }));
      return;
    }
    if (disp.method === "Sold" && !(Number(disp.salePrice) > 0)) {
      toast.error(t("asset:sale_price_required", { defaultValue: "Sale price is required when method is Sold" }));
      return;
    }
    if (disp.onCredit && !dispCustomer?.id) {
      toast.error(t("asset:credit_customer_required"));
      return;
    }
    try {
      const salePrice = parseFloat(disp.salePrice) || 0;
      await dispatch(disposeAsset({
        id,
        data: {
          ...disp,
          salePrice,
          taxPercent: salePrice > 0 ? parseFloat(disp.taxPercent) || 0 : 0,
          onCredit: Boolean(disp.onCredit) && salePrice > 0,
          customerId: disp.onCredit ? dispCustomer?.id : undefined,
          bankAccountId: salePrice > 0 && !disp.onCredit ? dispBank?.id || undefined : undefined,
        },
      })).unwrap();
      toast.success(t("asset:asset_disposed"));
      setShowDisposalForm(false);
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };

  const handleDisposalReceipt = async () => {
    const amount = parseFloat(receipt.amount) || 0;
    if (!(amount > 0)) {
      toast.error(t("asset:receipt_amount_required"));
      return;
    }
    setSavingReceipt(true);
    try {
      await dispatch(addAssetDisposalReceipt({
        id,
        data: { date: receipt.date, amount, reference: receipt.reference || undefined, bankAccountId: receiptBank?.id || undefined },
      })).unwrap();
      toast.success(t("asset:receipt_saved"));
      setReceipt({ date: localTodayIso(), amount: "", reference: "" });
    } catch (message) { toast.error(message || t("asset:action_failed")); }
    finally { setSavingReceipt(false); }
  };

  const handleReversePayment = async (p) => {
    const reason = askReason(t, t("asset:reverse_payment_prompt"));
    if (!reason) return;
    try {
      await dispatch(reverseAssetPayment({ id, paymentId: p.id, reason })).unwrap();
      toast.success(t("asset:payment_reversed"));
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };

  const handleVoid = async () => {
    const reason = askReason(t, t("asset:void_asset_prompt"));
    if (!reason) return;
    try {
      await dispatch(voidAsset({ id, reason })).unwrap();
      toast.success(t("asset:asset_voided"));
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };

  const openInsuranceForm = () => {
    setIns({
      policyNo: asset.insurance?.policyNo || "",
      provider: asset.insurance?.provider || "",
      startDate: toDateInput(asset.insurance?.startDate),
      expiryDate: toDateInput(asset.insurance?.expiryDate),
      premiumAmount: asset.insurance?.premiumAmount ?? "",
      coverageAmount: asset.insurance?.coverageAmount ?? "",
      notes: asset.insurance?.notes || "",
    });
    setShowInsuranceForm(true);
  };

  const openTransferForm = () => {
    setTransfer({ location: asset.location || "", date: localTodayIso(), notes: "" });
    setShowTransferForm(true);
  };
  const handleTransfer = async () => {
    const loc = String(transfer.location || "").trim();
    if (loc.length < 2) { toast.error(t("asset:location_required")); return; }
    if (!transfer.date) { toast.error(t("asset:date_required", { defaultValue: "Date is required" })); return; }
    try {
      await dispatch(transferAssetLocation({ id, data: { ...transfer, location: loc } })).unwrap();
      toast.success(t("asset:location_transferred"));
      setShowTransferForm(false);
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };

  const handleAddDocument = async () => {
    const name = String(docName || "").trim();
    if (name.length < 2) { toast.error(t("asset:document_name_required")); return; }
    const url = String(docUrl || "").trim();
    if (url && !/^https?:\/\//i.test(url)) {
      toast.error(t("asset:document_url_invalid", { defaultValue: "URL must start with http:// or https://" }));
      return;
    }
    try {
      await dispatch(addAssetDocument({ id, data: { name, docType, url: url || undefined } })).unwrap();
      toast.success(t("asset:document_added"));
      setShowDocForm(false); setDocName(""); setDocUrl(""); setDocType(assetDocumentTypeOptions[0].id);
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };
  const handleRemoveDocument = async (docId) => {
    try {
      await dispatch(removeAssetDocument({ id, docId })).unwrap();
      toast.success(t("asset:document_removed"));
    } catch (message) { toast.error(message || t("asset:action_failed")); }
  };

  const openTagModal = async () => {
    setShowTagModal(true);
    try {
      const url = await QRCode.toDataURL(asset.assetTag || asset.id, { width: 220, margin: 1 });
      setQrDataUrl(url);
    } catch {
      setQrDataUrl(null);
    }
  };
  const handlePrintTag = () => {
    const win = window.open("", "_blank", "width=400,height=500");
    if (!win) return;
    win.document.write(`
      <html><head><title>${asset.assetTag}</title></head>
      <body style="font-family:sans-serif;text-align:center;padding:24px;">
        <img src="${qrDataUrl}" style="width:200px;height:200px;" />
        <h2 style="margin:12px 0 4px;">${asset.name}</h2>
        <p style="font-family:monospace;margin:0;">${asset.assetTag}</p>
        <script>window.onload = () => { window.print(); }</script>
      </body></html>
    `);
    win.document.close();
  };

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1]">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center gap-4 dark:text-white">
          <Button type="button" onClick={() => navigate("/assets")} icon={isRTL ? FiArrowRight : FiArrowLeft}
            className="!h-11 !w-11 !min-w-11 !p-0 !rounded-md shrink-0 bg-white border border-slate-200 dark:bg-white/10 dark:border-white/20" iconClass="!text-lg" />
          <div className="flex-1 min-w-[200px]">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold">{asset.name}</h1>
              <span className={`whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${statusClass(asset.status)}`}>{t(statusKey(asset.status))}</span>
              {displayPayLabel && (
                <span className={`whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${paymentStatusBadge[displayPayStatus] || paymentStatusBadge.Pending}`}>
                  {displayPayLabel}
                </span>
              )}
            </div>
            <p className="text-mutedForeground text-sm mt-1 font-mono">{asset.assetTag} — {asset.categoryName || "—"}</p>
            {asset.status === "Voided" && (
              <p className="text-rose-600 text-sm mt-1">{t("asset:voided_on", { date: fmtDate(asset.voidedAt) })}{asset.voidReason ? ` — ${asset.voidReason}` : ""}</p>
            )}
          </div>
          <Button title={t("asset:print_tag")} icon={FiPrinter} type="button" onClick={openTagModal}
            className="!w-auto !rounded-md !h-11 !px-5 !bg-white dark:!bg-white/10 !text-slate-700 dark:!text-white !border !border-slate-200 dark:!border-white/20" />
          {checkRoleAuth(edit_asset) && !closed && (
            <Button title={t("edit")} icon={FaRegEdit} type="button" onClick={() => navigate(`/assets/edit/${asset.id}`)}
              className="!w-auto !rounded-md !h-11 !px-5 !border-0 !text-white !bg-teal-500" />
          )}
          {/* Void: only for an asset recorded by mistake, before anything
              else happened to it (the server checks). Assets from an asset
              purchase are voided by voiding that purchase. */}
          {checkRoleAuth(delete_asset) && !closed && !asset.assetPurchaseId && !asset.lastDepreciationThrough && (
            <Button title={t("asset:void_asset")} icon={AiOutlineDelete} type="button" onClick={handleVoid}
              className="!w-auto !rounded-md !h-11 !px-5 !border-0 !text-white !bg-rose-500" />
          )}
        </div>

        {showTagModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowTagModal(false)}>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-7 w-full max-w-xs text-center" onClick={(e) => e.stopPropagation()}>
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="QR" className="mx-auto h-[200px] w-[200px]" />
              ) : (
                <div className="h-[200px] w-[200px] mx-auto flex items-center justify-center text-slate-400 text-sm">—</div>
              )}
              <h3 className="font-bold text-slate-800 dark:text-white mt-4">{asset.name}</h3>
              <p className="font-mono text-sm text-slate-500 dark:text-white/60">{asset.assetTag}</p>
              <div className="flex gap-2 mt-5">
                <Button type="button" title={t("asset:print")} onClick={handlePrintTag} disabled={!qrDataUrl}
                  className="!w-auto flex-1 !rounded-lg !h-9 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600 disabled:opacity-40" />
                <Button type="button" title={t("cancel")} onClick={() => setShowTagModal(false)}
                  className="!w-auto flex-1 !rounded-lg !h-9 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white" />
              </div>
            </div>
          </div>
        )}

        {/* Key metrics strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[
            { label: t("asset:purchase_cost"), value: fmt(purchaseCost, asset.currency), color: "border-slate-200 bg-white dark:bg-white/10 dark:border-white/20" },
            { label: t("asset:accumulated_dep"), value: fmt(accDep, asset.currency), color: "border-rose-200 bg-rose-50 dark:bg-rose-500/10 dark:border-rose-500/30 text-rose-700 dark:text-rose-300" },
            { label: t("asset:book_value"), value: fmt(bookValue, asset.currency), color: "border-teal-200 bg-teal-50 dark:bg-teal-500/10 dark:border-teal-500/30 text-teal-700 dark:text-teal-300" },
            { label: t("asset:assigned_to"), value: asset.assignedToName || t("asset:unassigned"), color: "border-blue-200 bg-blue-50 dark:bg-blue-500/10 dark:border-blue-500/30 text-blue-700 dark:text-blue-300" },
          ].map((c) => (
            <div key={c.label} className={`p-5 rounded-2xl border ${c.color}`}>
              <p className="text-xs font-medium opacity-70 mb-1">{c.label}</p>
              <p className="font-bold text-lg">{c.value}</p>
            </div>
          ))}
        </div>

        <TabGroup>
          <div className="overflow-x-auto">
            <TabList className="inline-flex items-center gap-1 p-1.5 rounded-xl mb-6 bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/20 min-w-max">
              <Tab className={TAB_CLASS}><FiFile className="h-3.5 w-3.5" /> {t("asset:overview")}</Tab>
              {showAssetPayments && (
                <Tab className={TAB_CLASS}><FiCreditCard className="h-3.5 w-3.5" /> {t("asset:payments_tab")}</Tab>
              )}
              <Tab className={TAB_CLASS}><FiTrendingDown className="h-3.5 w-3.5" /> {t("asset:depreciation")}</Tab>
              <Tab className={TAB_CLASS}><FiUser className="h-3.5 w-3.5" /> {t("asset:assignments")}</Tab>
              <Tab className={TAB_CLASS}><FiTool className="h-3.5 w-3.5" /> {t("asset:maintenance")}</Tab>
              <Tab className={TAB_CLASS}><FiShield className="h-3.5 w-3.5" /> {t("asset:insurance")}</Tab>
              <Tab className={TAB_CLASS}><FiPaperclip className="h-3.5 w-3.5" /> {t("asset:documents")}</Tab>
              <Tab className={TAB_CLASS}><FiTrash2 className="h-3.5 w-3.5" /> {t("asset:disposal")}</Tab>
            </TabList>
          </div>

          <TabPanels>
            {/* -- OVERVIEW -- */}
            <TabPanel>
              <div className={panelCls}>
                <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-6">{t("asset:asset_detail")}</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 text-sm">
                  {[
                    { label: t("asset:category"),        value: asset.categoryName || "—" },
                    { label: t("asset:serial_number"),   value: asset.serialNumber || "—" },
                    { label: t("asset:location"),        value: asset.location || "—" },
                    { label: t("asset:purchase_date"),   value: fmtDate(asset.purchaseDate) },
                    { label: t("asset:purchase_cost"),   value: fmt(purchaseCost, asset.currency) },
                    { label: t("asset:current_value"),   value: fmt(asset.currentValue, asset.currency) },
                    { label: t("asset:book_value"),      value: fmt(bookValue, asset.currency) },
                    { label: t("asset:warranty_until"),  value: fmtDate(asset.warrantyUntil) },
                    { label: t("asset:depr_method"),     value: asset.depreciationMethod === "straight_line" ? t("asset:straight_line") : t("asset:declining_balance") },
                    { label: t("asset:useful_life"),     value: asset.usefulLifeYears ? `${asset.usefulLifeYears} ${t("asset:years")}` : "—" },
                    { label: t("asset:salvage_value"),   value: fmt(asset.salvageValue, asset.currency) },
                    { label: t("asset:currency"),        value: asset.currency || "SAR" },
                    ...(showAssetPayments
                      ? [
                          {
                            label: t("asset:payment_status"),
                            value: (
                              <span className={`inline-flex whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${paymentStatusBadge[displayPayStatus] || paymentStatusBadge.Pending}`}>
                                {displayPayLabel}
                              </span>
                            ),
                          },
                          { label: t("asset:amount_paid"), value: fmt(asset.paidAmount, asset.currency) },
                          { label: t("asset:balance_due"), value: fmt(balanceDue, asset.currency) },
                        ]
                      : []),
                    { label: t("created_by"),            value: asset.createdByName },
                    { label: t("updated_by"),            value: asset.updatedByName },
                  ].map((f) => (
                    <div key={f.label}>
                      <dt className="text-xs font-medium text-slate-500 dark:text-white/60 uppercase">{f.label}</dt>
                      <dd className="mt-1 font-semibold text-slate-800 dark:text-white">{f.value}</dd>
                    </div>
                  ))}
                  {asset.notes && (
                    <div className="sm:col-span-2 lg:col-span-3 pt-4 border-t border-slate-200 dark:border-white/20">
                      <dt className="text-xs font-medium text-slate-500 dark:text-white/60 uppercase">{t("asset:notes")}</dt>
                      <dd className="mt-1 text-slate-700 dark:text-white/85 whitespace-pre-wrap">{asset.notes}</dd>
                    </div>
                  )}
                  {asset.acquisitionType === "from_purchase" && asset.assetPurchaseId && (
                    <div className="sm:col-span-2 lg:col-span-3 pt-4 border-t border-slate-200 dark:border-white/20">
                      <p className="text-sm text-slate-600 dark:text-white/70">
                        {t("asset:from_asset_purchase", { defaultValue: "From asset purchase" })} —{" "}
                        <Link to={`/assets/purchases/detail/${asset.assetPurchaseId}`} className="font-semibold text-teal-600 hover:underline">
                          {t("asset:purchases_title")}
                        </Link>
                      </p>
                    </div>
                  )}
                </dl>

                {showAssetPayments && balanceDue > 0 && (
                  <div className="mt-7 pt-6 border-t border-slate-200 dark:border-white/20">
                    <p className="text-sm text-amber-700 dark:text-amber-200">
                      {t("asset:payments_tab_hint")}
                    </p>
                  </div>
                )}

                {/* Location history */}
                <div className="mt-7 pt-6 border-t border-slate-200 dark:border-white/20">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="flex items-center gap-2 font-semibold text-slate-700 dark:text-white/90">
                      <FiMapPin className="h-4 w-4" /> {t("asset:location_history")}
                    </h3>
                    {!closed && checkRoleAuth(edit_asset) && !showTransferForm && (
                      <button type="button" onClick={openTransferForm}
                        className="px-4 py-2 rounded-xl bg-teal-500 text-white text-sm font-semibold hover:bg-teal-600">
                        {t("asset:transfer_location")}
                      </button>
                    )}
                  </div>

                  {showTransferForm && (
                    <div className="mb-5 p-5 rounded-2xl border-2 border-teal-200 dark:border-teal-500/30 bg-white dark:bg-white/5 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormInput
                          wrapperClass="sm:col-span-2"
                          label={t("asset:new_location")}
                          labelClass="!text-xs"
                          required
                          value={transfer.location}
                          onValueChange={(v) => setTransfer((p) => ({ ...p, location: v }))}
                          inputClass="!h-9 !rounded-lg"
                          pattern={/[a-zA-Z0-9\s.'-]/}
                          maxLength={100}
                        />
                        <FormInput
                          label={t("asset:transfer_date")}
                          labelClass="!text-xs"
                          type="date"
                          required
                          value={transfer.date}
                          onValueChange={(v) => setTransfer((p) => ({ ...p, date: v }))}
                          inputClass="!h-9 !rounded-lg"
                          min={purchaseMin || undefined}
                          max={todayStr}
                        />
                        <FormTextarea
                          wrapperClass="sm:col-span-2"
                          label={t("asset:transfer_notes")}
                          labelClass="!text-xs"
                          value={transfer.notes}
                          onValueChange={(v) => setTransfer((p) => ({ ...p, notes: v }))}
                          rows={2}
                          maxLength={500}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button type="button" title={t("asset:confirm_transfer")} onClick={handleTransfer}
                          className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600" />
                        <Button type="button" title={t("cancel")} onClick={() => setShowTransferForm(false)}
                          className="!w-auto !rounded-lg !h-9 !px-4 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white" />
                      </div>
                    </div>
                  )}

                  {!asset.locationHistory?.length ? (
                    <p className="text-slate-400 text-sm py-4">{t("asset:no_location_history")}</p>
                  ) : (
                    <div className="space-y-2">
                      {asset.locationHistory.map((h) => (
                        <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/5">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800 dark:text-white/90">{h.location}</p>
                            <p className="text-xs text-slate-400 dark:text-white/40">
                              {fmtDate(h.date)}{h.notes ? ` — ${h.notes}` : ""}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </TabPanel>

            {showAssetPayments && (
              <TabPanel>
                <div className={panelCls.replace("!border-l-[var(--color-teal-500)]", "!border-l-amber-500")}>
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t("asset:payments_tab")}</h2>
                      <p className="text-sm text-mutedForeground mt-1">{t("asset:record_payment_hint")}</p>
                    </div>
                    {displayPayLabel && (
                      <span className={`whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${paymentStatusBadge[displayPayStatus] || paymentStatusBadge.Pending}`}>
                        {displayPayLabel}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/20 bg-slate-50 dark:bg-white/5">
                      <p className="text-xs uppercase text-slate-500 dark:text-white/60">{t("asset:payment_status")}</p>
                      <p className="mt-1 font-bold text-slate-800 dark:text-white">
                        {asset.paymentStatus === "Cleared"
                          ? t("asset:pay_status_fully_paid")
                          : asset.paymentStatus === "Partial"
                            ? t("asset:pay_status_partial")
                            : t("asset:pay_status_pending")}
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/20 bg-slate-50 dark:bg-white/5">
                      <p className="text-xs uppercase text-slate-500 dark:text-white/60">{t("asset:amount_paid")}</p>
                      <p className="mt-1 font-bold text-slate-800 dark:text-white">{fmt(asset.paidAmount, asset.currency)}</p>
                    </div>
                    <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10">
                      <p className="text-xs uppercase text-amber-700 dark:text-amber-200">{t("asset:balance_due")}</p>
                      <p className="mt-1 font-bold text-amber-800 dark:text-amber-100">{fmt(balanceDue, asset.currency)}</p>
                    </div>
                  </div>

                  {checkRoleAuth(edit_asset) && !closed && balanceDue > 0 && (
                    <div className="mb-7 p-5 rounded-2xl border-2 border-teal-200 dark:border-teal-500/30 bg-teal-50/40 dark:bg-teal-500/5 space-y-4">
                      <h3 className="font-semibold text-slate-800 dark:text-white">{t("purchase:record_payment")}</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <FormInput
                          label={t("purchase:payment_date")}
                          type="date"
                          value={payDate}
                          onValueChange={setPayDate}
                          max={todayStr}
                        />
                        <FormInput
                          label={t("purchase:amount_paid")}
                          type="number"
                          value={payAmount}
                          onValueChange={setPayAmount}
                          min={0.01}
                          decimal
                          decimalPlaces={3}
                        />
                        <SelectDropdown
                          label={t("purchase:payment_method")}
                          data={payMethodOpts}
                          selected={payMethod}
                          setSelected={setPayMethod}
                          hideClear
                          classes="!h-[46px] !rounded-lg"
                        />
                        <FormInput
                          label={t("purchase:reference")}
                          value={payRef}
                          onValueChange={setPayRef}
                          maxLength={100}
                        />
                        {payMethod?.id !== "Cash" && (
                          <BankAccountSelect value={payBank} onChange={setPayBank} classes="!h-[46px] !rounded-lg" />
                        )}
                      </div>
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          title={t("purchase:record_payment")}
                          loading={paying}
                          onClick={handleRecordPayment}
                          className="!rounded-md !border-0 !text-white !bg-teal-500 hover:!bg-teal-600"
                        />
                      </div>
                    </div>
                  )}

                  <h3 className="font-semibold text-slate-700 dark:text-white/90 mb-3">{t("asset:asset_payment_history")}</h3>
                  {(asset.paymentHistory || []).length === 0 ? (
                    <p className="text-sm text-slate-400">{t("asset:no_payments")}</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/20">
                      <table className="w-full text-sm min-w-[560px]">
                        <thead>
                          <tr className="bg-slate-100 dark:bg-white/10 text-start">
                            <th className="p-3 font-semibold">{t("purchase:payment_date")}</th>
                            <th className="p-3 font-semibold">{t("purchase:amount_paid")}</th>
                            <th className="p-3 font-semibold">{t("purchase:payment_method")}</th>
                            <th className="p-3 font-semibold">{t("purchase:reference")}</th>
                            <th className="p-3 font-semibold">{t("asset:status")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(asset.paymentHistory || []).map((p, i) => (
                            <tr key={p.id || i} className={`border-t border-slate-100 dark:border-white/10 ${p.reversedAt ? "opacity-60 line-through" : ""}`}>
                              <td className="p-3">{String(p.date || "").slice(0, 10) || "—"}</td>
                              <td className="p-3 font-semibold">{fmt(p.amount, asset.currency)}</td>
                              <td className="p-3">{methodLabel(p.method)}</td>
                              <td className="p-3">{p.reference || "—"}</td>
                              <td className="p-3">
                                {p.reversedAt ? (
                                  <span className="text-xs text-rose-600" title={p.reverseReason || ""}>{t("asset:payment_reversed_label")}</span>
                                ) : p.id && p.journalEntryId && !closed && checkRoleAuth(delete_asset) ? (
                                  <button type="button" onClick={() => handleReversePayment(p)}
                                    className="text-xs font-semibold text-rose-600 hover:underline">{t("asset:reverse")}</button>
                                ) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </TabPanel>
            )}

            {/* -- DEPRECIATION -- */}
            <TabPanel>
              <div className={panelCls}>
                {!closed && checkRoleAuth(edit_asset) && (
                  <div className="mb-8 p-5 rounded-2xl border border-teal-200 dark:border-teal-500/30 bg-teal-50/50 dark:bg-teal-500/5">
                    <h3 className="font-bold text-slate-800 dark:text-white mb-1">{t("asset:valuation_depreciation")}</h3>
                    <p className="text-xs text-slate-500 dark:text-white/60 mb-2">{t("asset:auto_depreciation_note")}</p>
                    <p className="text-xs text-slate-500 dark:text-white/60 mb-4">{t("asset:post_depreciation_hint")}</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                      <FormInput label={t("asset:valuation_amount")} name="valAmount" type="number" value={valAmount}
                        onChange={(e) => setValAmount(e.target.value)} min={0.01} decimal decimalPlaces={3} />
                      <FormInput label={t("asset:valuation_date")} name="valDate" type="date" value={valDate}
                        onChange={(e) => setValDate(e.target.value)} max={todayStr} />
                      <FormTextarea label={t("asset:notes")} name="valNotes" value={valNotes}
                        onValueChange={setValNotes} rows={2} maxLength={500} />
                    </div>
                    {monthlySuggestion > 0 && (
                      <p className="text-xs text-slate-500 mb-3">
                        {t("asset:suggested_monthly_dep")}: {fmt(monthlySuggestion, asset.currency)}{" "}
                        <button type="button" className="text-teal-600 underline" onClick={() => setValAmount(String(monthlySuggestion))}>{t("asset:apply")}</button>
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" title={t("asset:post_depreciation")} icon={FiTrendingDown}
                        onClick={handlePostDepreciation} disabled={valSubmitting}
                        className="!w-auto !rounded-lg !h-10 !px-4 !border-0 !text-white !bg-rose-500" />
                      <Button type="button" title={t("asset:post_appreciation")} icon={FiTrendingUp}
                        onClick={handlePostAppreciation} disabled={valSubmitting}
                        className="!w-auto !rounded-lg !h-10 !px-4 !border-0 !text-white !bg-emerald-600" />
                    </div>
                  </div>
                )}

                {(asset.valuationHistory || []).length > 0 && (
                  <div className="mb-8">
                    <h3 className="font-bold text-slate-800 dark:text-white mb-3">{t("asset:valuation_history")}</h3>
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-100 dark:bg-white/10">
                            {[t("asset:valuation_date"), t("asset:valuation_type"), t("asset:valuation_amount"), t("asset:book_value")].map((h) => (
                              <th key={h} className="px-4 py-2 text-start text-xs font-semibold">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {asset.valuationHistory.map((row) => (
                            <tr key={row.id} className="border-t border-slate-100 dark:border-white/5">
                              <td className="px-4 py-2">{fmtDate(row.date)}</td>
                              <td className="px-4 py-2">{row.type === "appreciation" ? t("asset:type_appreciation") : t("asset:type_depreciation")}</td>
                              <td className="px-4 py-2">{fmt(row.amount, asset.currency)}</td>
                              <td className="px-4 py-2">{fmt(row.bookValueAfter, asset.currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t("asset:depreciation_schedule")}</h2>
                    <p className="text-sm text-slate-500 dark:text-white/60 mt-0.5">{t("asset:schedule_estimate_hint")}</p>
                    <p className="text-sm text-slate-500 dark:text-white/60 mt-0.5">
                      {asset.depreciationMethod === "straight_line" ? t("asset:straight_line") : t("asset:declining_balance")}
                      {" · "}{asset.usefulLifeYears} {t("asset:years")}{" · "}
                      {t("asset:salvage_value")}: {fmt(asset.salvageValue, asset.currency)}
                    </p>
                  </div>
                  <div className="flex gap-6 text-sm">
                    <div className="text-center">
                      <p className="text-xs text-slate-400">{t("asset:purchase_cost")}</p>
                      <p className="font-bold text-slate-800 dark:text-white">{fmt(purchaseCost)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-slate-400">{t("asset:accumulated_dep")}</p>
                      <p className="font-bold text-rose-600">{fmt(accDep)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-slate-400">{t("asset:book_value")}</p>
                      <p className="font-bold text-teal-600">{fmt(bookValue)}</p>
                    </div>
                  </div>
                </div>

                <div className="mb-5">
                  <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span>{t("asset:accumulated_dep")}: {Math.round((accDep / (purchaseCost || 1)) * 100)}%</span>
                    <span>{t("asset:remaining_value")}: {Math.round((bookValue / (purchaseCost || 1)) * 100)}%</span>
                  </div>
                  <div className="h-3 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-rose-400 to-rose-500 rounded-full transition-all" style={{ width: `${Math.min(100, Math.round((accDep / (purchaseCost || 1)) * 100))}%` }} />
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[var(--color-teal-500)]">
                        {[t("asset:year"), t("asset:date"), t("asset:annual_dep"), t("asset:accumulated_dep"), t("asset:book_value")].map((h) => (
                          <th key={h} className="px-4 py-3 text-start font-semibold text-white/90 text-xs">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {deprSchedule.map((row) => {
                        const purchaseDate = asset.purchaseDate ? new Date(asset.purchaseDate) : null;
                        const now = new Date();
                        let yearsElapsed = purchaseDate ? now.getFullYear() - purchaseDate.getFullYear() : 0;
                        const isCurrent = row.year === yearsElapsed + 1;
                        return (
                          <tr key={row.year} className={`border-t border-slate-100 dark:border-white/5 ${isCurrent ? "bg-teal-50 dark:bg-teal-500/10 font-semibold" : ""}`}>
                            <td className="px-4 py-2.5">{t("asset:year")} {row.year} {isCurrent && <span className="ms-1 text-xs text-teal-600">({t("asset:schedule_current", { defaultValue: "current" })})</span>}</td>
                            <td className="px-4 py-2.5 text-xs">{formatDisplayDate(row.date)}</td>
                            <td className="px-4 py-2.5 text-rose-600">{fmt(row.depreciation)}</td>
                            <td className="px-4 py-2.5 text-rose-700">{fmt(row.accumulatedDep)}</td>
                            <td className="px-4 py-2.5 text-teal-600">{fmt(row.bookValue)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabPanel>

            {/* -- ASSIGNMENTS -- */}
            <TabPanel>
              <div className={panelCls}>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t("asset:assignments")}</h2>
                  {!closed && (
                    <div className="flex gap-2">
                      {asset.assignedToId ? (
                        <button type="button" onClick={() => setShowReturn(true)}
                          className="px-4 py-2 rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 text-sm font-semibold hover:bg-amber-200">
                          {t("asset:return_asset")}
                        </button>
                      ) : (
                        <button type="button" onClick={() => setShowAssign(true)}
                          className="px-4 py-2 rounded-xl bg-teal-500 text-white text-sm font-semibold hover:bg-teal-600">
                          {t("asset:assign_to_employee")}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {asset.assignedToId && (
                  <div className="mb-5 p-4 rounded-2xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full bg-teal-500 text-white flex items-center justify-center text-lg font-bold shrink-0">
                      {asset.assignedToName?.[0] || "?"}
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 dark:text-white">{asset.assignedToName}</p>
                      <p className="text-sm text-slate-500 dark:text-white/60">{t("asset:assigned_since")}: {fmtDate(asset.assignedDate)}</p>
                    </div>
                  </div>
                )}

                {showAssign && (
                  <div className="mb-5 p-5 rounded-2xl border-2 border-teal-200 dark:border-teal-500/30 bg-white dark:bg-white/5 space-y-3">
                    <h4 className="font-semibold text-slate-800 dark:text-white">{t("asset:assign_to_employee")}</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <ApiSelectDropdown
                        label={t("asset:employee")}
                        labelClass="!text-xs"
                        required
                        loadOptions={employeeLoader}
                        selected={assignEmp || {}}
                        setSelected={(v) => setAssignEmp(v?.id ? v : null)}
                      />
                      <FormInput
                        label={t("asset:assignment_date")}
                        labelClass="!text-xs"
                        type="date"
                        value={assignDate}
                        onValueChange={setAssignDate}
                        inputClass="!h-10 !rounded-lg"
                        min={purchaseMin || undefined}
                        max={todayStr}
                      />
                      <FormTextarea
                        wrapperClass="sm:col-span-2"
                        label={t("asset:notes")}
                        labelClass="!text-xs"
                        value={assignNotes}
                        onValueChange={setAssignNotes}
                        rows={2}
                        maxLength={500}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" title={t("asset:confirm_assign")} onClick={handleAssign} disabled={!assignEmp}
                        className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600 disabled:opacity-40" />
                      <Button type="button" title={t("cancel")} onClick={() => setShowAssign(false)}
                        className="!w-auto !rounded-lg !h-9 !px-4 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white" />
                    </div>
                  </div>
                )}

                {showReturn && (
                  <div className="mb-5 p-5 rounded-2xl border-2 border-amber-200 dark:border-amber-500/30 bg-white dark:bg-white/5 space-y-3">
                    <h4 className="font-semibold text-slate-800 dark:text-white">{t("asset:return_asset")}</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FormInput
                        label={t("asset:return_date")}
                        labelClass="!text-xs"
                        type="date"
                        value={returnDate}
                        onValueChange={setReturnDate}
                        inputClass="!h-10 !rounded-lg"
                        min={activeAssignDate || purchaseMin || undefined}
                        max={todayStr}
                      />
                      <FormTextarea
                        label={t("asset:return_notes")}
                        labelClass="!text-xs"
                        value={returnNotes}
                        onValueChange={setReturnNotes}
                        rows={2}
                        maxLength={500}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" title={t("asset:confirm_return")} onClick={handleReturn}
                        className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-amber-500 hover:!bg-amber-600" />
                      <Button type="button" title={t("cancel")} onClick={() => setShowReturn(false)}
                        className="!w-auto !rounded-lg !h-9 !px-4 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white" />
                    </div>
                  </div>
                )}

                <h4 className="font-semibold text-slate-700 dark:text-white mb-3">{t("asset:assignment_history")}</h4>
                {!asset.assignmentHistory?.length ? (
                  <p className="text-slate-400 text-sm py-6 text-center">{t("asset:no_assignments")}</p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-white/5">
                          {[t("asset:employee"), t("asset:assigned_date"), t("asset:return_date"), t("asset:notes")].map((h) => (
                            <th key={h} className="px-4 py-2.5 text-start text-xs font-semibold text-slate-600 dark:text-white/70">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {asset.assignmentHistory.map((h) => (
                          <tr key={h.id} className="border-t border-slate-100 dark:border-white/5">
                            <td className="px-4 py-2.5 font-medium">{h.employeeName || "—"}</td>
                            <td className="px-4 py-2.5 text-xs">{fmtDate(h.assignedDate)}</td>
                            <td className="px-4 py-2.5 text-xs">{h.returnDate ? fmtDate(h.returnDate) : <span className="text-teal-500 font-medium">{t("asset:active")}</span>}</td>
                            <td className="px-4 py-2.5 text-xs text-slate-500">{h.notes || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </TabPanel>

            {/* -- MAINTENANCE -- */}
            <TabPanel>
              <div className={panelCls}>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t("asset:maintenance_history")}</h2>
                  {!closed && (
                    <button type="button" onClick={() => setShowMaintForm(!showMaintForm)}
                      className="px-4 py-2 rounded-xl bg-teal-500 text-white text-sm font-semibold hover:bg-teal-600">
                      {showMaintForm ? t("cancel") : t("asset:add_maintenance")}
                    </button>
                  )}
                </div>

                {showMaintForm && (
                  <div className="mb-6 p-5 rounded-2xl border-2 border-teal-200 dark:border-teal-500/30 bg-white dark:bg-white/5 space-y-3">
                    <h4 className="font-semibold text-slate-800 dark:text-white">{t("asset:add_maintenance_record")}</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        { label: t("asset:maint_date"), type: "date", field: "date", min: purchaseMin || undefined, max: todayStr },
                        { label: t("asset:maint_cost"), type: "number", field: "cost", decimal: true, min: 0, decimalPlaces: 3, maxLength: 10 },
                        { label: t("asset:maint_vendor"), type: "text", field: "vendor", pattern: /[a-zA-Z0-9\s.'-]/, minLength: 2, maxLength: 150 },
                        { label: t("asset:next_maintenance"), type: "date", field: "nextMaintenanceDate", min: maint.date || undefined },
                      ].map(({ label, type, field, decimal, ...rest }) => (
                        <FormInput
                          key={field}
                          label={label}
                          labelClass="!text-xs"
                          type={type}
                          decimal={decimal}
                          value={maint[field] || ""}
                          onValueChange={(v) => setMaint((p) => ({ ...p, [field]: v }))}
                          inputClass="!h-9 !rounded-lg"
                          {...rest}
                        />
                      ))}
                      <SelectDropdown
                        label={t("asset:maint_type")}
                        labelClass="!text-xs"
                        data={maintTypeOpts}
                        selected={maintTypeOpts.find((o) => o.id === maint.type) || maintTypeOpts[0]}
                        setSelected={(opt) => setMaint((p) => ({ ...p, type: opt?.id ?? maintTypeOpts[0].id }))}
                        hideClear
                        classes="!h-9 !rounded-lg"
                      />
                      <SelectDropdown
                        label={t("asset:maint_status")}
                        labelClass="!text-xs"
                        data={maintStatusOpts}
                        selected={maintStatusOpts.find((o) => o.id === maint.status) || maintStatusOpts[0]}
                        setSelected={(opt) => setMaint((p) => ({ ...p, status: opt?.id ?? maintStatusOpts[0].id }))}
                        hideClear
                        classes="!h-9 !rounded-lg"
                      />
                      {(parseFloat(maint.cost) || 0) > 0 && (
                        <BankAccountSelect value={maintBank} onChange={setMaintBank} />
                      )}
                      <FormTextarea
                        wrapperClass="sm:col-span-2 lg:col-span-3"
                        label={t("asset:description")}
                        labelClass="!text-xs"
                        required
                        value={maint.description}
                        onValueChange={(v) => setMaint((p) => ({ ...p, description: v }))}
                        rows={2}
                        maxLength={500}
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button type="button" title={t("save")} onClick={handleAddMaint} disabled={!maint.description}
                        className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600 disabled:opacity-40" />
                      <Button type="button" title={t("cancel")} onClick={() => setShowMaintForm(false)}
                        className="!w-auto !rounded-lg !h-9 !px-4 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white" />
                    </div>
                  </div>
                )}

                {!asset.maintenanceHistory?.length ? (
                  <div className="text-center py-10 text-slate-400">
                    <FiTool className="h-10 w-10 mx-auto mb-2 opacity-40" />
                    <p>{t("asset:no_maintenance")}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {asset.maintenanceHistory.map((r) => (
                      <div key={r.id} className={`p-4 rounded-2xl border ${r.status === "In Progress" ? "border-amber-200 bg-amber-50 dark:bg-amber-500/10" : r.status === "Planned" ? "border-blue-200 bg-blue-50 dark:bg-blue-500/10" : "border-slate-200 dark:border-white/10 bg-white dark:bg-white/5"}`}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-white">{r.description}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{fmtDate(r.date)} — {r.vendor || "-"}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${r.type === "Breakdown" ? "bg-rose-100 text-rose-700" : r.type === "Scheduled" ? "bg-teal-100 text-teal-700" : "bg-blue-100 text-blue-700"}`}>
                              {maintTypeOpts.find((o) => o.id === r.type)?.title || r.type}
                            </span>
                            <span className={`whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${r.status === "Completed" ? "bg-emerald-100 text-emerald-700" : r.status === "In Progress" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"}`}>
                              {maintStatusOpts.find((o) => o.id === r.status)?.title || r.status}
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                          <span>{t("asset:cost")}: <strong className="text-rose-600">{fmt(r.cost)}</strong></span>
                          {r.nextMaintenanceDate && <span>{t("asset:next_maintenance")}: <strong>{fmtDate(r.nextMaintenanceDate)}</strong></span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabPanel>

            {/* -- INSURANCE -- */}
            <TabPanel>
              <div className={panelCls}>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t("asset:insurance")}</h2>
                  {!closed && (
                    <button type="button" onClick={openInsuranceForm}
                      className="px-4 py-2 rounded-xl bg-teal-500 text-white text-sm font-semibold hover:bg-teal-600">
                      {asset.insurance ? t("asset:edit_insurance") : t("asset:add_insurance")}
                    </button>
                  )}
                </div>

                {showInsuranceForm && (
                  <div className="mb-6 p-5 rounded-2xl border-2 border-teal-200 dark:border-teal-500/30 bg-white dark:bg-white/5 space-y-3">
                    <h4 className="font-semibold text-slate-800 dark:text-white">{t("asset:insurance_details")}</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        { label: t("asset:policy_no"),       field: "policyNo",       type: "text", pattern: /[A-Za-z0-9\-_/]/, minLength: 2, maxLength: 100 },
                        { label: t("asset:insurer"),          field: "provider",       type: "text", pattern: /[a-zA-Z0-9\s.'-]/, minLength: 2, maxLength: 150 },
                        { label: t("asset:policy_start"),     field: "startDate",      type: "date" },
                        { label: t("asset:policy_expiry"),    field: "expiryDate",     type: "date", min: ins.startDate || undefined },
                        { label: t("asset:premium_amount"),   field: "premiumAmount",  type: "number", decimal: true, min: 0, decimalPlaces: 3, maxLength: 10 },
                        { label: t("asset:coverage_amount"),  field: "coverageAmount", type: "number", decimal: true, min: 0, decimalPlaces: 3, maxLength: 10 },
                      ].map(({ label, field, type, decimal, ...rest }) => (
                        <FormInput
                          key={field}
                          label={label}
                          labelClass="!text-xs"
                          type={type}
                          decimal={decimal}
                          value={ins[field] || ""}
                          onValueChange={(v) => setIns((p) => ({ ...p, [field]: v }))}
                          inputClass="!h-9 !rounded-lg"
                          {...rest}
                        />
                      ))}
                      <FormTextarea
                        wrapperClass="sm:col-span-2 lg:col-span-3"
                        label={t("asset:notes")}
                        labelClass="!text-xs"
                        value={ins.notes || ""}
                        onValueChange={(v) => setIns((p) => ({ ...p, notes: v }))}
                        rows={2}
                        maxLength={500}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" title={t("save")} onClick={handleSaveInsurance}
                        className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600" />
                      <Button type="button" title={t("cancel")} onClick={() => setShowInsuranceForm(false)}
                        className="!w-auto !rounded-lg !h-9 !px-4 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white" />
                    </div>
                  </div>
                )}

                {!asset.insurance ? (
                  <div className="text-center py-12 text-slate-400">
                    <FiShield className="h-12 w-12 mx-auto mb-2 opacity-40" />
                    <p>{t("asset:no_insurance")}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[
                      { label: t("asset:policy_no"),      value: asset.insurance.policyNo },
                      { label: t("asset:insurer"),         value: asset.insurance.provider },
                      { label: t("asset:policy_start"),    value: fmtDate(asset.insurance.startDate) },
                      { label: t("asset:policy_expiry"),   value: fmtDate(asset.insurance.expiryDate), expiry: true, raw: asset.insurance.expiryDate },
                      { label: t("asset:premium_amount"),  value: fmt(asset.insurance.premiumAmount) },
                      { label: t("asset:coverage_amount"), value: fmt(asset.insurance.coverageAmount) },
                    ].map((f) => {
                      const expiring = f.expiry && isExpiringSoon(f.raw);
                      return (
                        <div key={f.label} className={`p-4 rounded-xl border ${expiring ? "border-amber-300 bg-amber-50 dark:bg-amber-500/10" : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5"}`}>
                          <p className="text-xs text-slate-500 dark:text-white/60">{f.label}</p>
                          <p className="font-semibold text-slate-800 dark:text-white mt-0.5">{f.value || "—"}</p>
                          {expiring && <p className="text-xs text-amber-600 font-medium mt-0.5 flex items-center gap-1"><FiAlertTriangle className="h-3 w-3" /> {t("asset:expiring_soon")}</p>}
                        </div>
                      );
                    })}
                    {asset.insurance.notes && (
                      <div className="sm:col-span-2 lg:col-span-3 p-4 rounded-xl border border-slate-200 dark:border-white/10">
                        <p className="text-xs text-slate-500">{t("asset:notes")}</p>
                        <p className="text-sm mt-0.5 dark:text-white">{asset.insurance.notes}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </TabPanel>

            {/* -- DOCUMENTS -- */}
            <TabPanel>
              <div className={panelCls}>
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t("asset:asset_documents")}</h2>
                  {!closed && checkRoleAuth(edit_asset) && (
                    <button type="button" onClick={() => setShowDocForm((v) => !v)}
                      className="px-4 py-2 rounded-xl bg-teal-500 text-white text-sm font-semibold hover:bg-teal-600">
                      {showDocForm ? t("cancel") : t("asset:add_document")}
                    </button>
                  )}
                </div>
                <p className="text-sm text-slate-500 dark:text-white/60 mb-5">{t("asset:asset_documents_desc")}</p>

                {showDocForm && (
                  <div className="mb-6 p-5 rounded-2xl border-2 border-teal-200 dark:border-teal-500/30 bg-white dark:bg-white/5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <SelectDropdown
                        label={t("asset:document_type")}
                        labelClass="!text-xs"
                        data={docTypeOpts}
                        selected={docTypeOpts.find((o) => o.id === docType) || docTypeOpts[0]}
                        setSelected={(opt) => setDocType(opt?.id ?? docTypeOpts[0].id)}
                        hideClear
                        classes="!h-9 !rounded-lg"
                      />
                      <FormInput
                        label={t("asset:document_name")}
                        labelClass="!text-xs"
                        required
                        value={docName}
                        onValueChange={setDocName}
                        inputClass="!h-9 !rounded-lg"
                        pattern={/[a-zA-Z0-9\s.'-]/}
                        maxLength={100}
                      />
                      <FormInput
                        wrapperClass="sm:col-span-2"
                        label={t("asset:document_url")}
                        labelClass="!text-xs"
                        value={docUrl}
                        onValueChange={setDocUrl}
                        placeholder="https://..."
                        inputClass="!h-9 !rounded-lg"
                        maxLength={500}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" title={t("save")} onClick={handleAddDocument} disabled={!docName.trim()}
                        className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-teal-500 hover:!bg-teal-600 disabled:opacity-40" />
                      <Button type="button" title={t("cancel")} onClick={() => setShowDocForm(false)}
                        className="!w-auto !rounded-lg !h-9 !px-4 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white" />
                    </div>
                  </div>
                )}

                {!asset.documents?.length ? (
                  <div className="text-center py-12 text-slate-400">
                    <FiFile className="h-12 w-12 mx-auto mb-2 opacity-40" />
                    <p>{t("asset:no_documents")}</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {asset.documents.map((d) => (
                      <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-100 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
                            <FiFile className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800 dark:text-white/90">{d.name}</p>
                            <p className="text-xs text-slate-400 dark:text-white/40">
                              {docTypeOpts.find((o) => o.id === d.docType)?.title || d.docType} — {t("asset:uploaded_on")} {fmtDate(d.uploadedAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {d.url && (
                            <a href={d.url} target="_blank" rel="noreferrer"
                              className="text-slate-500 dark:text-white/80 hover:text-teal-600 dark:hover:text-teal-300" title={t("download")}>
                              <FiDownload className="h-4 w-4" />
                            </a>
                          )}
                          <button type="button" onClick={() => handleRemoveDocument(d.id)}
                            className="text-slate-500 dark:text-white/80 hover:text-red-600 dark:hover:text-red-400" title={t("delete")}>
                            <AiOutlineDelete className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabPanel>

            {/* -- DISPOSAL -- */}
            <TabPanel>
              <div className={panelCls}>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t("asset:disposal")}</h2>
                  {!closed && !showDisposalForm && (
                    <button type="button" onClick={() => setShowDisposalForm(true)}
                      className="px-4 py-2 rounded-xl bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600">
                      {t("asset:dispose_asset")}
                    </button>
                  )}
                </div>

                {showDisposalForm && (
                  <div className="mb-6 p-5 rounded-2xl border-2 border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/5 space-y-3">
                    <div className="flex items-start gap-2 text-sm text-rose-700 dark:text-rose-300">
                      <FiAlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                      <span>{t("asset:disposal_warning")}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        { label: t("asset:disposal_date"),   field: "date",        type: "date", min: purchaseMin || undefined, max: todayStr },
                        { label: t("asset:sale_price"),       field: "salePrice",   type: "number", decimal: true, min: 0, decimalPlaces: 3, maxLength: 10 },
                        { label: t("asset:sale_vat_percent"), field: "taxPercent",  type: "number", decimal: true, min: 0, max: 100, decimalPlaces: 2, maxLength: 6 },
                      ].map(({ label, field, type, decimal, ...rest }) => (
                        <FormInput
                          key={field}
                          label={label}
                          labelClass="!text-xs"
                          type={type}
                          decimal={decimal}
                          value={disp[field] || ""}
                          onValueChange={(v) => setDisp((p) => ({ ...p, [field]: v }))}
                          inputClass="!h-9 !rounded-lg"
                          {...rest}
                        />
                      ))}
                      <SelectDropdown
                        label={t("asset:disposal_method")}
                        labelClass="!text-xs"
                        data={disposalMethodOpts}
                        selected={disposalMethodOpts.find((o) => o.id === disp.method) || disposalMethodOpts[0]}
                        setSelected={(opt) => setDisp((p) => ({ ...p, method: opt?.id ?? disposalMethodOpts[0].id }))}
                        hideClear
                        classes="!h-9 !rounded-lg"
                      />
                      {(parseFloat(disp.salePrice) || 0) > 0 && (
                        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-white sm:col-span-2 lg:col-span-3">
                          <input type="checkbox" checked={Boolean(disp.onCredit)}
                            onChange={(e) => setDisp((p) => ({ ...p, onCredit: e.target.checked }))} />
                          {t("asset:sold_on_credit")}
                        </label>
                      )}
                      {(parseFloat(disp.salePrice) || 0) > 0 && disp.onCredit && (
                        <ApiSelectDropdown
                          label={t("asset:credit_customer")}
                          labelClass="!text-xs"
                          loadOptions={customerLoader}
                          selected={dispCustomer || {}}
                          setSelected={setDispCustomer}
                          classes="!h-9 !rounded-lg"
                        />
                      )}
                      {(parseFloat(disp.salePrice) || 0) > 0 && !disp.onCredit && (
                        <BankAccountSelect value={dispBank} onChange={setDispBank} />
                      )}
                      <FormTextarea
                        wrapperClass="sm:col-span-2"
                        label={t("asset:disposal_reason")}
                        labelClass="!text-xs"
                        required
                        value={disp.reason || ""}
                        onValueChange={(v) => setDisp((p) => ({ ...p, reason: v }))}
                        rows={2}
                        maxLength={500}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" title={t("asset:confirm_dispose")} onClick={handleDispose} disabled={!disp.reason}
                        className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-rose-500 hover:!bg-rose-600 disabled:opacity-40" />
                      <Button type="button" title={t("cancel")} onClick={() => setShowDisposalForm(false)}
                        className="!w-auto !rounded-lg !h-9 !px-4 !bg-slate-100 dark:!bg-white/10 !text-slate-600 dark:!text-white" />
                    </div>
                  </div>
                )}

                {asset.disposal ? (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {[
                        { label: t("asset:disposal_date"),   value: fmtDate(asset.disposal.date) },
                        { label: t("asset:disposal_method"), value: disposalMethodOpts.find((o) => o.id === asset.disposal.method)?.title || asset.disposal.method },
                        { label: t("asset:sale_price"),       value: fmt(asset.disposal.salePrice, asset.currency) },
                        ...((asset.disposal.taxAmount || 0) > 0
                          ? [{ label: t("asset:sale_vat"), value: `${fmt(asset.disposal.taxAmount, asset.currency)} (${asset.disposal.taxPercent}%)` }]
                          : []),
                      ].map((f) => (
                        <div key={f.label} className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                          <p className="text-xs text-slate-500">{f.label}</p>
                          <p className="font-semibold text-slate-800 dark:text-white mt-0.5">{f.value || "—"}</p>
                        </div>
                      ))}
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                      <p className="text-xs text-slate-500 mb-1">{t("asset:disposal_reason")}</p>
                      <p className="text-sm text-slate-700 dark:text-white">{asset.disposal.reason}</p>
                    </div>
                    {(asset.disposal.receivable || 0) > 0 && (
                      <div className="p-5 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/5 space-y-4">
                        <h4 className="font-semibold text-slate-700 dark:text-white">{t("asset:credit_sale")}</h4>
                        <div className="grid grid-cols-3 gap-3 text-sm">
                          <div><p className="text-xs text-slate-500">{t("asset:receivable_total")}</p><p className="font-semibold">{fmt(asset.disposal.receivable, asset.currency)}</p></div>
                          <div><p className="text-xs text-slate-500">{t("asset:received")}</p><p className="font-semibold">{fmt(asset.disposal.receivedAmount, asset.currency)}</p></div>
                          <div><p className="text-xs text-slate-500">{t("asset:balance_due")}</p><p className="font-semibold text-amber-700">{fmt(asset.disposal.balanceDue, asset.currency)}</p></div>
                        </div>
                        {(asset.disposal.receipts || []).length > 0 && (
                          <ul className="text-sm divide-y divide-amber-100 dark:divide-white/10">
                            {asset.disposal.receipts.map((r) => (
                              <li key={r.id} className="py-1.5 flex justify-between">
                                <span>{fmtDate(r.date)}{r.reference ? ` · ${r.reference}` : ""}</span>
                                <span className="font-semibold">{fmt(r.amount, asset.currency)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {(asset.disposal.balanceDue || 0) > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                            <FormInput label={t("asset:receipt_date")} labelClass="!text-xs" type="date" max={todayStr}
                              value={receipt.date} onValueChange={(v) => setReceipt((p) => ({ ...p, date: v }))} inputClass="!h-9 !rounded-lg" />
                            <FormInput label={t("asset:receipt_amount")} labelClass="!text-xs" type="number" decimal min={0} decimalPlaces={3} maxLength={10}
                              value={receipt.amount} onValueChange={(v) => setReceipt((p) => ({ ...p, amount: v }))} inputClass="!h-9 !rounded-lg" />
                            <BankAccountSelect value={receiptBank} onChange={setReceiptBank} />
                            <Button type="button" title={t("asset:record_receipt")} onClick={handleDisposalReceipt} disabled={savingReceipt}
                              className="!w-auto !rounded-lg !h-9 !px-4 !border-0 !text-white !bg-teal-500" />
                          </div>
                        )}
                      </div>
                    )}
                    {/* Real posted Journal Entry — see asset-service.ts::dispose */}
                    {asset.disposal.journalEntryId && (
                      <div>
                        <h4 className="font-semibold text-slate-700 dark:text-white mb-3">{t("asset:journal_entry")}</h4>
                        {!journalEntry || journalEntry.id !== asset.disposal.journalEntryId ? (
                          <SkeletonTable rows={3} columns={3} />
                        ) : (
                          <>
                            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="bg-[var(--color-teal-500)]">
                                    {[t("asset:account"), t("asset:debit"), t("asset:credit")].map((h) => (
                                      <th key={h} className="px-4 py-3 text-start font-semibold text-white/90 text-xs">{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {journalEntry.lines.map((line, idx) => (
                                    <tr key={idx} className="border-t border-slate-100 dark:border-white/5">
                                      <td className="px-4 py-2.5 text-slate-700 dark:text-white">{line.accountCode} — {line.accountName}</td>
                                      <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-white">{line.debit > 0 ? fmtN(line.debit) : "—"}</td>
                                      <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-white">{line.credit > 0 ? fmtN(line.credit) : "—"}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <p className="text-xs text-slate-400 mt-2">{journalEntry.journalNo} — {journalEntry.memo}</p>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12 text-slate-400">
                    <FiTrash2 className="h-12 w-12 mx-auto mb-2 opacity-30" />
                    <p>{t("asset:not_disposed")}</p>
                  </div>
                )}
              </div>
            </TabPanel>
          </TabPanels>
        </TabGroup>
      </div>
    </div>
  );
};

export default AssetDetail;
