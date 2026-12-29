import { tenantCurrency } from "global/currency";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import useOwnDataOnly from "hooks/useOwnDataOnly";
import { useSelector } from "react-redux";
import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import { LuCalendarCheck, LuHandCoins, LuReceipt, LuClipboardList, LuBanknote, LuGift } from "react-icons/lu";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa";
import { APPROVAL_STATUS_BADGE } from "global/approvalEngine";
import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";
import { requestTypeById } from "pages/Requests/requestsCatalog";
import { SkeletonCards } from "components/Skeleton";
import Pagination from "components/Pagination";
import { erpGet, buildQuery } from "api/erpClient";
import { erpUrls } from "global/config";
import { showLastUpdated as requestUpdated } from "store/slices/requestSlice";
import { showLastUpdated as payrollUpdated } from "store/slices/payrollBatchSlice";
import { t as i18nT } from "i18next";
import { tv } from "global/translateValue";

const { view_employee_request, approve_employee_request } = alqadar_role_ids;

const TAB_CLASS =
  "min-w-[150px] whitespace-nowrap cursor-pointer py-3 px-5 rounded-lg h-11 flex justify-center items-center gap-2 font-medium text-sm text-slate-500 dark:text-white/70 transition-all outline-none data-[selected]:bg-[var(--color-teal-500)] data-[selected]:text-white data-[selected]:font-semibold hover:text-teal-700 hover:bg-teal-500/10";

const MODULE_META = {
  leave: { icon: LuCalendarCheck, label: "Leave", color: "text-purple-600" },
  loan: { icon: LuHandCoins, label: "Loan", color: "text-teal-600" },
  expense: { icon: LuReceipt, label: "Expense", color: "text-amber-600" },
  request: { icon: LuClipboardList, label: "Request", color: "text-blue-600" },
  payroll: { icon: LuBanknote, label: "Payroll", color: "text-emerald-600" },
  specialPayment: { icon: LuGift, label: "Special Payment", color: "text-rose-600" },
};


const PAGE_SIZE = 20;

const LINKS = {
  leave: (id) => `/leave-management/details/${id}`,
  loan: (id) => `/loans/details/${id}`,
  expense: (id) => `/expenses/details/${id}`,
  request: (id) => `/requests/details/${id}`,
  payroll: (id) => `/payroll-batch/details/${id}`,
  specialPayment: (id) => `/special-payments/details/${id}`,
};

// Server items -> card fields. The server (GET /approvals/pending) already
// applies the stage buckets and the "own team only / never my own" rule.
const toCard = (it) => {
  const money = it.amount != null ? ` · ${tenantCurrency()} ${Number(it.amount).toLocaleString()}` : "";
  const title = it.module === "request" ? requestTypeById(it.requestType)?.name || it.requestType || it.title : it.title;
  return { ...it, title: `${title}${money}`, link: LINKS[it.module](it.id) };
};

const ApprovalCard = ({ item, onOpen }) => {
  const meta = MODULE_META[item.module];
  const Icon = meta.icon;
  return (
    <button
      type="button"
      onClick={() => onOpen(item.link)}
      className="w-full text-start flex items-center gap-4 p-4 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/10 hover:border-teal-400 hover:shadow-sm transition-all"
    >
      <div className="h-11 w-11 rounded-xl bg-slate-100 dark:bg-white/10 flex items-center justify-center shrink-0">
        <Icon className={`h-5 w-5 ${meta.color}`} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase font-bold tracking-wide text-slate-400">{meta.label}</span>
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${APPROVAL_STATUS_BADGE[item.status] || "bg-slate-100 text-slate-600"}`}>{tv(item.status)}</span>
        </div>
        <p className="font-semibold text-slate-800 dark:text-white">{item.title}</p>
        <p className="text-xs text-slate-500 dark:text-white/60">{item.employeeName} · {item.sub}</p>
      </div>
    </button>
  );
};

const MyApprovals = () => {
  const { t } = useTranslation();
  const ownOnly = useOwnDataOnly();
  const navigate = useNavigate();
  // Re-fetch after an approval elsewhere changes a request / payroll item.
  const requestsTick = useSelector(requestUpdated);
  const payrollTick = useSelector(payrollUpdated);

  const [tabIndex, setTabIndex] = useState(0);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ manager: 0, hr: 0 });
  const [loading, setLoading] = useState(true);
  const bucket = tabIndex === 0 ? "manager" : "hr";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await erpGet(`${erpUrls.approvals}/pending?${buildQuery({ bucket, page, limit: PAGE_SIZE })}`);
      const data = response?.success ? response.result : null;
      setItems((data?.result || []).map(toCard));
      setTotal(data?.total_records || 0);
      setCounts(data?.counts || { manager: 0, hr: 0 });
    } finally {
      setLoading(false);
    }
  }, [bucket, page]);

  useEffect(() => {
    load();
  }, [load, requestsTick, payrollTick]);

  if (!checkRoleAuth(view_employee_request) && !checkRoleAuth(approve_employee_request)) return null;

  const EmptyState = () => (
    <div className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/20 rounded-3xl p-12 text-center">
      <div className="text-5xl mb-3">✅</div>
      <p className="font-semibold text-slate-700 dark:text-white">{t("requests:all_clear")}</p>
      <p className="text-slate-500 dark:text-white/60 text-sm">{t("requests:no_pending")}</p>
    </div>
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const panel = loading ? (
    <SkeletonCards count={4} columns="grid-cols-1 md:grid-cols-2" />
  ) : items.length === 0 ? (
    <EmptyState />
  ) : (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((it) => <ApprovalCard key={`${it.module}-${it.id}`} item={it} onOpen={navigate} />)}
      </div>
      {totalPages > 1 && (
        <div className="pagination flex justify-end">
          <Pagination
            breakLabel="..."
            nextLabel={<FaAngleRight />}
            previousLabel={<FaAngleLeft />}
            onPageChange={({ selected }) => setPage(selected + 1)}
            pageRangeDisplayed={3}
            marginPagesDisplayed={1}
            pageCount={totalPages}
            forcePage={page - 1}
            renderOnZeroPageCount={null}
            containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
          />
        </div>
      )}
    </div>
  );

  return (
    <div className="relative min-h-[60vh] overflow-hidden">
      <div className="hidden dark:block absolute inset-0 bg-slate-900 z-0 overflow-hidden" />
      <div className="relative z-[1] space-y-6">
        <div className="dark:text-white">
          <h1 className="text-3xl font-bold tracking-tight">{t("sidebar_my_approvals")}</h1>
          <p className="text-mutedForeground mt-1">
            {t("requests:manager_approvals_desc")} {i18nT("ui_leave_loans_expenses_requests")}
          </p>
        </div>

        <TabGroup selectedIndex={tabIndex} onChange={(i) => { setTabIndex(i); setPage(1); }}>
          <TabList className="inline-flex items-center gap-1.5 p-1.5 rounded-lg bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/20">
            <Tab className={TAB_CLASS}>
              {t("requests:manager_approvals")}
              <span className="px-1.5 py-0.5 rounded-full text-xs bg-amber-500 text-white">{counts.manager}</span>
            </Tab>
            {!ownOnly && (
  <Tab className={TAB_CLASS}>
              {t("requests:hr_approvals")}
              <span className="px-1.5 py-0.5 rounded-full text-xs bg-blue-500 text-white">{counts.hr}</span>
            </Tab>
)}
          </TabList>
          <TabPanels className="mt-6">
            <TabPanel>{tabIndex === 0 ? panel : null}</TabPanel>
            <TabPanel>{tabIndex === 1 ? panel : null}</TabPanel>
          </TabPanels>
        </TabGroup>
      </div>
    </div>
  );
};

export default MyApprovals;
