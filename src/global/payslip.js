import i18n from "i18next";
import { numberToWords } from "global/helper";
import { numberWordsOnes as ONES, numberWordsTens as TENS, numberWordsTeens as TEENS } from "global/constant";

// Every component of a payroll line, in slip order. The slip lists each
// non-zero one, so the lists always add up to the line's own gross and
// total deductions (the slips used to leave some out).
export const SLIP_EARNINGS = [
  { key: "basic", label: "payroll:slip_basic" },
  { key: "hra", label: "payroll:slip_hra" },
  { key: "medical", label: "payroll:slip_medical" },
  { key: "transport", label: "payroll:slip_transport" },
  { key: "food", label: "payroll:slip_food" },
  { key: "mobile", label: "payroll:slip_mobile" },
  { key: "travel", label: "payroll:slip_travel" },
  { key: "otherAllowances", label: "payroll:slip_other_allowances" },
  { key: "overtime", label: "payroll:slip_overtime" },
  { key: "bonus", label: "payroll:slip_bonus" },
  { key: "arrears", label: "payroll:slip_arrears" },
  { key: "advanceGiven", label: "payroll:half_earning" },
];

export const SLIP_DEDUCTIONS = [
  { key: "pfEmployee", label: "payroll:slip_pf_employee" },
  { key: "incomeTax", label: "payroll:slip_income_tax" },
  { key: "insurance", label: "payroll:slip_insurance" },
  { key: "loanDeduction", label: "payroll:slip_loan" },
  { key: "advance", label: "payroll:slip_advance" },
  { key: "attendanceDeduction", label: "payroll:slip_absence" },
  { key: "lateDeduction", label: "payroll:slip_late" },
  { key: "otherDeductions", label: "payroll:slip_other_deductions" },
  { key: "advanceRecovered", label: "payroll:advance_back" },
];

const nonZero = (list, line) =>
  list.map((c) => ({ ...c, value: Number(line?.[c.key]) || 0 })).filter((c) => Math.abs(c.value) > 0.004);

export const slipEarnings = (line) => {
  const rows = nonZero(SLIP_EARNINGS, line);
  return rows.length ? rows : [{ ...SLIP_EARNINGS[0], value: Number(line?.basic) || 0 }];
};
export const slipDeductions = (line) => nonZero(SLIP_DEDUCTIONS, line);

// Urdu has its own word for every number up to 99.
const UR_WORDS =
  "صفر ایک دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس اکیاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر اکہتر بہتر تہتر چوہتر پچہتر چھہتر ستتر اٹھتر اناسی اسی اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے اکانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے".split(
    " ",
  );

const urduWords = (n) => {
  if (n < 100) return UR_WORDS[n];
  for (const [size, name] of [[10000000, "کروڑ"], [100000, "لاکھ"], [1000, "ہزار"], [100, "سو"]]) {
    if (n >= size) {
      const rest = n % size;
      return `${urduWords(Math.floor(n / size))} ${name}${rest ? ` ${urduWords(rest)}` : ""}`;
    }
  }
  return "";
};

const wordsOf = (n) => {
  if (n === 0) return "Zero";
  if (n >= 1000000) return `${wordsOf(Math.floor(n / 1000000))} Million ${n % 1000000 ? wordsOf(n % 1000000) : ""}`.trim();
  if (n >= 1000) return `${wordsOf(Math.floor(n / 1000))} Thousand ${n % 1000 ? wordsOf(n % 1000) : ""}`.trim();
  if (n >= 100) return `${ONES[Math.floor(n / 100)]} Hundred ${n % 100 ? wordsOf(n % 100) : ""}`.trim();
  if (n >= 20) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10] || ""}`.trim();
  if (n >= 10) return TEENS[n - 10];
  return ONES[n] || "";
};

/** "Five Thousand Two Hundred SAR and 50/100 only" — in the company's own
 *  currency, cents included (the slips used to say "Rupees" and drop them). */
export const amountInWords = (amount, currency) => {
  const value = Math.abs(Number(amount) || 0);
  const whole = Math.floor(value);
  const cents = Math.round((value - whole) * 100);
  if (i18n.language === "ar") return numberToWords(value, currency, true);
  if (i18n.language === "ur") {
    const fraction = cents ? ` اور ${String(cents).padStart(2, "0")}/100` : "";
    return `${urduWords(whole)} ${currency}${fraction} صرف`;
  }
  return `${wordsOf(whole)} ${currency}${cents ? ` and ${String(cents).padStart(2, "0")}/100` : ""} only`;
};
