import { useCallback, useEffect, useState } from "react";
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { useNavigate } from "react-router-dom";
import { FiBell, FiCheck, FiChevronDown, FiChevronUp } from "react-icons/fi";
import { erpGet, erpPut } from "api/erpClient";
import { erpUrls } from "global/config";
import { t as i18nT } from "i18next";
import { useTranslation } from "react-i18next";
import useOwnDataOnly from "hooks/useOwnDataOnly";

// Header bell for the daily tenant alerts (Settings → Notifications). Polls
// every 5 minutes; Settings' "Check alerts now" fires `erp-notifications-refresh`.
const POLL_MS = 5 * 60 * 1000;

// "3 minutes ago" in the portal's language, with the same digits as the rest of it.
const UNITS = [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
const timeAgo = (date, language) => {
  const seconds = (new Date(date).getTime() - Date.now()) / 1000;
  if (Number.isNaN(seconds)) return "";
  const [unit, size] = UNITS.find(([, s]) => Math.abs(seconds) >= s) || UNITS[UNITS.length - 1];
  return new Intl.RelativeTimeFormat(`${language}-u-nu-latn`, { numeric: "auto" }).format(Math.round(seconds / size), unit);
};

const Bell = () => {
  const navigate = useNavigate();
  // The server writes each alert in the portal's language, so a switch refetches.
  const { language } = useTranslation().i18n;
  const [data, setData] = useState({ rows: [], unread: 0, total: 0 });
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await erpGet(`${erpUrls.notifications}?page=1&limit=20`);
      if (res?.success) setData(res.result || { rows: [], unread: 0, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    window.addEventListener("erp-notifications-refresh", load);
    return () => {
      clearInterval(timer);
      window.removeEventListener("erp-notifications-refresh", load);
    };
  }, [load]);

  const markRead = async (n) => {
    if (n.isRead) return;
    setData((d) => ({ ...d, unread: Math.max(0, d.unread - 1), rows: d.rows.map((r) => (r.id === n.id ? { ...r, isRead: true } : r)) }));
    await erpPut(`${erpUrls.notifications}/${n.id}/read`, {});
  };

  const markAll = async () => {
    setData((d) => ({ ...d, unread: 0, rows: d.rows.map((r) => ({ ...r, isRead: true })) }));
    await erpPut(erpUrls.notificationsReadAll, {});
  };

  return (
    <Popover className="relative me-2">
      {({ close }) => (
        <>
          <PopoverButton
            onClick={() => load()}
            className="size-9 rounded-full bg-white dark:bg-white/10 flex items-center justify-center relative hover:bg-slate-100 dark:hover:bg-white/20 focus:outline-none"
            aria-label={i18nT("ui_notifications")}
          >
            <FiBell className="text-lg text-slate-600 dark:text-white/80" />
            {data.unread > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-semibold min-w-5 h-5 px-1 rounded-full flex items-center justify-center">
                {data.unread > 99 ? "99+" : data.unread}
              </span>
            )}
          </PopoverButton>

          <PopoverPanel className="absolute right-0 rtl:left-0 rtl:right-auto mt-2 w-[360px] max-w-[90vw] bg-white dark:bg-[#111827] rounded-lg border border-slate-200 dark:border-white/10 shadow-lg z-50">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-white/10 flex justify-between items-center">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{i18nT("ui_notifications")}</h3>
              {data.unread > 0 && (
                <button onClick={markAll} className="flex items-center gap-1 text-xs text-teal-600 dark:text-teal-300 hover:underline">
                  <FiCheck size={12} />
                  {i18nT("ui_mark_all_read")}
                </button>
              )}
            </div>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
              {loading && !data.rows.length ? (
                <div className="p-4 space-y-2">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-12 rounded-md bg-slate-100 dark:bg-white/10 animate-pulse" />
                  ))}
                </div>
              ) : !data.rows.length ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-white/50">{i18nT("ui_no_notifications_yet")}</p>
              ) : (
                data.rows.map((n) => (
                  <div key={n.id} className={`px-4 py-3 ${n.isRead ? "" : "bg-teal-50/60 dark:bg-teal-500/10"}`}>
                    <button
                      type="button"
                      className="w-full text-start"
                      onClick={() => {
                        markRead(n);
                        if (n.link) {
                          close();
                          navigate(n.link);
                        }
                      }}
                    >
                      <div className="flex items-start gap-2">
                        {!n.isRead && <span className="mt-1.5 size-2 rounded-full bg-teal-500 shrink-0" />}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-white">{n.title}</p>
                          <p className="text-xs text-slate-600 dark:text-white/60 mt-0.5">{n.message}</p>
                          <p className="text-[11px] text-slate-400 mt-1">{timeAgo(n.createdAt, language)}</p>
                        </div>
                      </div>
                    </button>
                    {n.lines?.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setExpanded(expanded === n.id ? null : n.id)}
                          className="mt-1 flex items-center gap-1 text-[11px] text-teal-600 dark:text-teal-300"
                        >
                          {expanded === n.id ? <FiChevronUp size={12} /> : <FiChevronDown size={12} />}
                          {expanded === n.id ? i18nT("ui_hide_details") : i18nT("ui_details")}
                        </button>
                        {expanded === n.id && (
                          <ul className="mt-1 ms-4 list-disc text-[11px] text-slate-600 dark:text-white/60 space-y-0.5">
                            {n.lines.map((l, i) => (
                              <li key={i}>{l}</li>
                            ))}
                            {n.count > n.lines.length && <li>{i18nT("ui_and")} {n.count - n.lines.length} {i18nT("ui_w_more")}</li>}
                          </ul>
                        )}
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </PopoverPanel>
        </>
      )}
    </Popover>
  );
};

// Alerts are company-wide, so a self-service login has no bell.
const NotificationBell = () => (useOwnDataOnly() ? null : <Bell />);

export default NotificationBell;
