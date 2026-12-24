import {
  Banknote,
  BarChart3,
  CalendarCheck,
  Receipt,
  ShoppingCart,
  UserPlus,
  Wallet,
  Warehouse,
} from "lucide-react";

/** The two flows shown on the sign-in page, in the order the portal really runs them. */
const loginTracks = (t) => [
  {
    id: "trade",
    label: t("lf_trade"),
    steps: [
      { icon: ShoppingCart, title: t("lf_buy_t"), text: t("lf_buy_d"), effect: t("lf_buy_e") },
      { icon: Warehouse, title: t("lf_stock_t"), text: t("lf_stock_d"), effect: t("lf_stock_e") },
      { icon: Receipt, title: t("lf_sell_t"), text: t("lf_sell_d"), effect: t("lf_sell_e") },
      { icon: Wallet, title: t("lf_pay_t"), text: t("lf_pay_d"), effect: t("lf_pay_e") },
      { icon: BarChart3, title: t("lf_books_t"), text: t("lf_books_d"), effect: t("lf_books_e") },
    ],
  },
  {
    id: "people",
    label: t("lf_people"),
    steps: [
      { icon: UserPlus, title: t("lf_hire_t"), text: t("lf_hire_d"), effect: t("lf_hire_e") },
      { icon: CalendarCheck, title: t("lf_time_t"), text: t("lf_time_d"), effect: t("lf_time_e") },
      { icon: Banknote, title: t("lf_payroll_t"), text: t("lf_payroll_d"), effect: t("lf_payroll_e") },
    ],
  },
];

export default loginTracks;
