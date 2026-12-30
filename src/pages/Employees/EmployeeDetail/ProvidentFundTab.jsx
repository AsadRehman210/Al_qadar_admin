import EmptyResult from "components/EmptyResult";
import usePager from "hooks/usePager";
import { FiUpload, FiDollarSign } from "react-icons/fi";
import { formatDisplayDate } from "global/helper";
import { tenantCurrency } from "global/currency";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { FiExternalLink, FiPlusCircle } from "react-icons/fi";
import { HiOutlineBanknotes } from "react-icons/hi2";
import Button from "components/Button";
import {
  fetchPfPolicy,
  fetchPfAccountByEmployee,
  fetchPfContributionHistory,
  fetchPfWithdrawalsByEmployee,
  clearPfDetail,
  showPfPolicy,
  showPfCurrentAccount,
  showPfCurrentAccountLoading,
  showPfContributionHistory,
  showPfWithdrawalsByEmployee,
} from "store/slices/providentFundSlice";
import { formatAmount } from "global/helper";
import { SkeletonCards, SkeletonTable } from "components/Skeleton";
import { t as i18nT } from "i18next";
import { tv } from "global/translateValue";
import { Card, Stats, Table, Badge, EmptyState, TD, TR } from "./ui";

const ProvidentFundTab = ({ data }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [tab, setTab] = useState("monthly");
  const pageContributions = usePager(12, data?._id);
  const pageWithdrawals = usePager(10, data?._id);

  const policy = useSelector(showPfPolicy);
  const account = useSelector(showPfCurrentAccount);
  const accountLoading = useSelector(showPfCurrentAccountLoading);
  const contributions = useSelector(showPfContributionHistory);
  const withdrawals = useSelector(showPfWithdrawalsByEmployee);

  useEffect(() => {
    if (!data?._id) return;
    dispatch(fetchPfPolicy());
    dispatch(fetchPfAccountByEmployee(data._id));
    dispatch(fetchPfContributionHistory(data._id));
    dispatch(fetchPfWithdrawalsByEmployee(data._id));
    return () => dispatch(clearPfDetail());
  }, [data?._id, dispatch]);

  const totalEmployeeContrib = account?.totalEmployeeContrib || 0;
  const totalEmployerContrib = account?.totalEmployerContrib || 0;
  const totalContrib = totalEmployeeContrib + totalEmployerContrib;
  const currentBalance = account?.currentBalance || 0;

  if (accountLoading) {
    return (
      <div className="space-y-6">
        <SkeletonCards count={3} columns="grid-cols-2 md:grid-cols-3" />
        <SkeletonTable rows={5} columns={6} />
      </div>
    );
  }

  if (!account) {
    return <EmptyState icon={HiOutlineBanknotes} title={t("pf:no_pf_record")} />;
  }

  const TABS = [
    { id: "monthly", label: t("pf:monthly_contributions") },
    { id: "withdrawals", label: t("pf:withdrawals_tab") },
  ];

  const money = (value) => `${tenantCurrency()} ${formatAmount(value)}`;
  const withdrawalTone = { Pending: "amber", Rejected: "red", Paid: "green" };
  const openDetails = () => navigate(`/provident-fund/details/${data._id}`);

  const monthly = pageContributions(contributions);
  const taken = pageWithdrawals(withdrawals);

  return (
    <div className="space-y-4">
      <Stats
        items={[
          { label: t("pf:current_balance"), value: money(currentBalance), hint: `${t("pf:pf_account")}: ${account.pfAccountNo}` },
          {
            label: t("pf:total_employee_contrib"),
            value: money(totalEmployeeContrib),
            hint: policy ? `${policy.employeeRate}%` : "",
          },
          {
            label: t("pf:total_employer_contrib"),
            value: money(totalEmployerContrib),
            hint: policy ? `${policy.employerRate}%` : "",
          },
        ]}
      />

      <Card
        title={
          <span className="flex gap-4">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                aria-pressed={tab === item.id}
                className={`cursor-pointer pb-1 border-b-2 ${
                  tab === item.id
                    ? "border-[var(--color-teal-500)] text-teal-600 dark:text-white"
                    : "border-transparent text-slate-500 dark:text-white/60"
                }`}
              >
                {item.label}
              </button>
            ))}
          </span>
        }
        action={
          <Button
            type="button"
            title={tab === "monthly" ? t("pf:full_pf_details") : t("pf:manage_withdrawals")}
            icon={tab === "monthly" ? FiExternalLink : FiPlusCircle}
            iconClass="h-4 w-4"
            className="!w-auto !h-9 !px-3"
            onClick={openDetails}
          />
        }
      >
        {tab === "monthly" ? (
          <Table
            columns={[
              "#",
              t("pf:month"),
              { label: t("pf:basic"), end: true },
              { label: t("pf:employee_contrib"), end: true },
              { label: t("pf:employer_contrib"), end: true },
              { label: t("pf:total"), end: true },
              { label: t("pf:running_balance"), end: true },
              t("pf:status"),
            ]}
          >
            {contributions.length === 0 ? (
              <tr>
                <td colSpan={8}><EmptyResult compact icon={FiDollarSign} title={t("pf:no_contributions")} description={t("empty_pf_contributions", { ns: "translation" })} /></td>
              </tr>
            ) : (
              monthly.rows.map((m, idx) => (
                <tr key={m.id} className={TR}>
                  <td className={TD}>{monthly.offset + idx + 1}</td>
                  <td className={`${TD} font-semibold whitespace-nowrap`}>{m.month}</td>
                  <td className={`${TD} text-end`}>{money(m.basic)}</td>
                  <td className={`${TD} text-end`}>{money(m.employeeContribution)}</td>
                  <td className={`${TD} text-end`}>{money(m.employerContribution)}</td>
                  <td className={`${TD} text-end`}>{money(m.totalContribution)}</td>
                  <td className={`${TD} text-end font-bold`}>{money(m.balanceAfter)}</td>
                  <td className={TD}>
                    <Badge tone="green">{tv(m.status)}</Badge>
                  </td>
                </tr>
              ))
            )}
            <tr className="bg-slate-50 dark:bg-white/5 font-bold">
              <td className={TD} colSpan={3}>
                {t("pf:total")}
              </td>
              <td className={`${TD} text-end`}>{money(totalEmployeeContrib)}</td>
              <td className={`${TD} text-end`}>{money(totalEmployerContrib)}</td>
              <td className={`${TD} text-end`}>{money(totalContrib)}</td>
              <td className={`${TD} text-end`}>{money(currentBalance)}</td>
              <td />
            </tr>
          </Table>
        ) : withdrawals.length === 0 ? (
          <EmptyResult compact icon={FiUpload} title={t("pf:no_withdrawals")} description={t("empty_pf_withdrawals", { ns: "translation" })} />
        ) : (
          <Table
            columns={[
              t("pf:request_date"),
              { label: t("pf:amount"), end: true },
              t("pf:type"),
              t("pf:reason"),
              t("pf:status"),
              t("pf:paid_on"),
            ]}
          >
            {taken.rows.map((wd) => (
              <tr key={wd.id} className={TR}>
                <td className={TD}>{wd.createdAt ? formatDisplayDate(wd.createdAt) : "-"}</td>
                <td className={`${TD} text-end font-bold`}>{money(wd.amount)}</td>
                <td className={TD}>{tv(wd.type)}</td>
                <td className={TD}>{wd.reason}</td>
                <td className={TD}>
                  <Badge tone={withdrawalTone[wd.status]}>{tv(wd.status)}</Badge>
                </td>
                <td className={TD}>{wd.paidOn ? formatDisplayDate(wd.paidOn) : "-"}</td>
              </tr>
            ))}
          </Table>
        )}
        {tab === "monthly" ? monthly.pager : taken.pager}
      </Card>
    </div>
  );
};

export default ProvidentFundTab;
