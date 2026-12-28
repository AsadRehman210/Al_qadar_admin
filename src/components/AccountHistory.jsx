import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiClock } from "react-icons/fi";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa6";
import dayjs from "dayjs";
import { erpGet } from "api/erpClient";
import { rows as pageSizes } from "global/constant";
import SelectDropdown from "components/SelectDropdown";
import Pagination from "components/Pagination";
import EmptyResult from "components/EmptyResult";
import { SkeletonTable } from "components/Skeleton";

const BOX = "bg-white dark:bg-white/10 rounded-2xl border border-slate-200 dark:border-white/20";
const TONE = {
  locked: "bg-rose-100 text-rose-700",
  deactivated: "bg-rose-100 text-rose-700",
  expired: "bg-amber-100 text-amber-700",
  stock_imported: "bg-amber-100 text-amber-700",
  unlocked: "bg-emerald-100 text-emerald-700",
  activated: "bg-emerald-100 text-emerald-700",
  stock_unlocked: "bg-emerald-100 text-emerald-700",
  payment: "bg-sky-100 text-sky-700",
  created: "bg-slate-100 text-slate-700",
};
const day = (d) => (d ? dayjs(String(d).slice(0, 10)).format("DD/MM/YYYY") : "—");
const moment = (d) => (d ? dayjs(d).format("DD/MM/YYYY HH:mm") : "—");

const Footer = ({ page, setPage, size, setSize, total }) => {
  const { t } = useTranslation();
  if (total <= pageSizes[0].id) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 dark:border-white/10">
      <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-white/70">
        <SelectDropdown
          data={pageSizes}
          selected={size}
          setSelected={(value) => {
            setSize(value);
            setPage(1);
          }}
          hideClear
          classes="!h-10 !rounded-lg"
        />
        <span className="whitespace-nowrap">{t("per_page")}</span>
      </div>
      <Pagination
        breakLabel="..."
        nextLabel={<FaAngleRight />}
        previousLabel={<FaAngleLeft />}
        onPageChange={({ selected }) => setPage(selected + 1)}
        pageRangeDisplayed={3}
        marginPagesDisplayed={1}
        pageCount={Math.ceil(total / size.id)}
        forcePage={page - 1}
        renderOnZeroPageCount={null}
        containerClassName="custom-pagination flex flex-row rtl:flex-row-reverse flex-wrap items-center gap-1 text-sm"
      />
    </div>
  );
};

/** Pages a list that is already loaded: children receives the visible rows. */
export const Paged = ({ items, children }) => {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSizes[0]);
  const current = Math.min(page, Math.max(1, Math.ceil(items.length / size.id)));
  return (
    <>
      {children(items.slice((current - 1) * size.id, current * size.id))}
      <Footer page={current} setPage={setPage} size={size} setSize={setSize} total={items.length} />
    </>
  );
};

const AccountHistory = ({ baseUrl, account }) => {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSizes[0]);
  const [data, setData] = useState(null);

  useEffect(() => {
    let stale = false;
    erpGet(`${baseUrl}/${account.id}/history?page=${page}&limit=${size.id}`).then((res) => {
      if (!stale) setData({ rows: res?.success ? res.result || [] : [], total: res?.total_records || 0 });
    });
    return () => {
      stale = true;
    };
  }, [baseUrl, account.id, account.status, account.isLocked, page, size]);

  const expiry = account.portalExpiryDate ? String(account.portalExpiryDate).slice(0, 10) : null;
  const daysLeft = expiry ? dayjs(expiry).diff(dayjs().startOf("day"), "day") : null;
  const active = account.status === "active";
  const cards = [
    [
      t("merchant:history_status"),
      t(active ? "active" : "inactive", { defaultValue: active ? "Active" : "Inactive" }),
      t(account.isLocked ? "merchant:history_login_locked" : active ? "merchant:history_login_open" : "merchant:history_off"),
    ],
    [t("merchant:history_last_payment"), day(account.lastPaymentDate), ""],
    [
      t("merchant:history_expires"),
      day(expiry),
      daysLeft === null ? "" : daysLeft < 0 ? t("merchant:history_expired_ago") : t("merchant:history_days_left", { count: daysLeft }),
    ],
  ];

  const detail = (row) => {
    if (row.type === "payment") {
      return [row.method, t("merchant:history_period", { from: day(row.periodStart), to: day(row.periodEnd) }), row.reference, row.reason]
        .filter(Boolean)
        .join(" · ");
    }
    if (row.type === "locked") return t("merchant:history_auto_locked", { until: moment(row.lockedUntil) });
    if (row.reason) return row.reason;
    if (row.type === "expired") return t("merchant:history_auto_expired");
    if (row.type === "activated") return t("merchant:history_auto_activated");
    if (row.type === "stock_imported") return t("merchant:history_auto_stock");
    return "—";
  };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        {cards.map(([label, value, hint]) => (
          <div key={label} className={`${BOX} px-5 py-4`}>
            <p className="text-xs text-slate-500 dark:text-white/50">{label}</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{value}</p>
            <p className="text-xs text-slate-500 dark:text-white/50">{hint}</p>
          </div>
        ))}
      </div>
      <div className={BOX}>
        {!data ? (
          <div className="p-4">
            <SkeletonTable rows={4} columns={4} />
          </div>
        ) : data.rows.length === 0 ? (
          <EmptyResult compact icon={FiClock} title={t("merchant:history_empty")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-start text-xs font-medium text-slate-500 dark:text-white/40 border-b border-slate-100 dark:border-white/10">
                  <th className="px-6 py-3 text-start">{t("merchant:history_when")}</th>
                  <th className="px-4 py-3 text-start">{t("merchant:history_event")}</th>
                  <th className="px-4 py-3 text-start">{t("merchant:history_detail")}</th>
                  <th className="px-4 py-3 text-start">{t("merchant:history_by")}</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.id} className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="px-6 py-3 whitespace-nowrap text-slate-600 dark:text-white/70">{moment(row.at)}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${TONE[row.type] || TONE.created}`}>
                        {t(`merchant:history_type_${row.type}`)}
                        {row.type === "payment" ? ` ${row.amount?.toLocaleString()} ${row.currency || ""}` : ""}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-white/70">{detail(row)}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-white/70">{row.actorName || t("merchant:history_system")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Footer page={page} setPage={setPage} size={size} setSize={setSize} total={data?.total || 0} />
      </div>
    </>
  );
};

export default AccountHistory;
