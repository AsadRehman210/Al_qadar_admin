// Every HR screen in Urdu and Arabic on a phone-sized window: it must open,
// read right to left, fit the width and show no English labels.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";

// What the test data itself is written in, and things that are the same in any language.
const DATA = /\b(Sami|Bilal|Tester|Operations|Clerk|OPS|CLK|EMP|JOB|House|Street|Saudi|Annual|Family|trip|Laptop|Office|Admin|Owner|E2E|Company|Shop|autotest|local|English|SAR|PKR|AED|USD|PF|HR|HOD|ID|EMI|OT|CSV|XLSX|PDF|KPI|IBAN|IFSC|DD|MM|YYYY|AM|PM|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Checked|Ahmed|Khan|Good|MB|Word|JPEG|PNG|Excel|HRA|CFO|KPIs|Date|Time|dd|mm|yyyy|Counter|duty|Matric)\b|\b[A-Z]{3,4}-\d+\b|(?<=\d)SAR/g;

describe("HR screens in Urdu and Arabic on a phone", { concurrency: false }, () => {
  let app;
  let page;
  const routes = [];
  before(async () => {
    app = await startPortal();
    page = app.page;
    const sami = app.employees[1];
    const made = (url, body) => app.ok("POST", url, body);
    const type = await made("/leave-type", { name: "Annual", daysPerYear: 20 });
    const leave = await made("/leave", { employeeId: sami, leaveTypeId: type.id, fromDate: "2027-02-08", toDate: "2027-02-09", reason: "Family trip", appliedVia: "employee" });
    const loan = await made("/loan", { employeeId: sami, loanType: "EMI Loan", loanAmount: 1200, numberOfInstallments: 12, appliedVia: "hr" });
    const expense = await made("/expense", { employeeId: sami, expenseType: "office_supplies", expenseDate: "2026-01-12", amount: 40, appliedVia: "employee" });
    const request = await made("/employee-request", { type: "helpdesk", employeeId: sami, details: { reason: "Laptop" }, appliedVia: "employee" });
    const run = await made("/payroll-run", { month: "2026-10", employeeIds: app.employees });
    const job = await made("/recruitment/job", { departmentId: app.department.id, designationId: app.designation.id, openings: 1, deadline: "2027-03-01", description: "<p>Counter duty</p>", requirements: "<p>Matric</p>" });
    await made("/pf-policy", { employeeRate: 5, employerRate: 5 });
    routes.push(
      "departments", "departments/add", `departments/details/${app.department.id}`, "designations", "designations/add", `designations/detail/${app.designation.id}`,
      "employees", "employees/add", `employees/edit/${sami}`, `employees/details/${sami}`, "org-chart", "compliance",
      "attendance", "attendance/add", "attendance/requests", "attendance/devices", "attendance/review", "attendance/import", `attendance/details/${sami}`,
      "attendance-policy", "attendance-policy/add",
      "leave-management", "leave-management/add", "leave-management/leave-types", "leave-management/balances", "leave-management/manager-approvals", "leave-management/hr-approvals", `leave-management/details/${leave.id}`,
      "holiday-calendar", "announcements",
      "loans", "loans/add", `loans/details/${loan.id}`, "expenses", "expenses/add", `expenses/details/${expense.id}`,
      "requests", "requests/add", "requests/manager-approvals", "requests/hr-approvals", `requests/details/${request.id}`,
      "payroll-batch", "payroll-batch/create", `payroll-batch/details/${run.id}`, `payroll-batch/payslip/${run.id}/${sami}`,
      "provident-fund", `provident-fund/details/${sami}`, "provident-fund/policy",
      "special-payments", "special-payments/create", "special-payments/types",
      "recruitment", "recruitment/add", `recruitment/detail/${job.id}`, "onboarding", "onboarding/templates",
      "offboarding", "offboarding/add", "performance", "performance/add",
    );
    await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  });
  after(async () => {
    await app?.stop();
  });

  for (const lng of ["ur", "ar"]) {
    it(`${lng}: every screen fits and is translated`, async () => {
      await page.js(`localStorage.setItem('lng', '${lng}')`);
      const found = [];
      for (const route of routes) {
        const note = (problem) => found.push(`${route.replace(/[0-9a-f]{24}/g, ":id")}: ${problem}`);
        page.problems.length = 0;
        try {
          await app.open(route);
        } catch (err) {
          note(`did not open: ${err.message}`);
          continue;
        }
        await page.settle(400);
        const seen = await page.js(`(() => {
          const clipped = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true; return false; };
          const wide = [...document.querySelectorAll('body *')].filter((e) => {
            const r = e.getBoundingClientRect();
            if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('aside')) return false;
            return ((r.right > innerWidth + 2 && r.left < innerWidth - 2) || (r.left < -2 && r.right > 2)) && !clipped(e);
          });
          const outer = wide.filter((e) => !wide.includes(e.parentElement)).slice(0, 3).map((e) => e.tagName.toLowerCase() + ' "' + (e.innerText || '').trim().slice(0, 30).replace(/\\s+/g, ' ') + '"');
          const texts = document.body.innerText + '\\n' + [...document.querySelectorAll('input[placeholder],textarea[placeholder]')].filter((e) => e.getClientRects().length).map((e) => e.placeholder).join('\\n');
          // The "no records" message of a table must be wholly on screen.
          const cut = [...document.querySelectorAll('td[colspan] > div')].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -2 || r.right > innerWidth + 2); });
          return { dir: document.body.dir, outer, texts, cut };
        })()`);
        if (seen.dir !== "rtl") note("not right to left");
        if (seen.cut) note("the empty table message is cut off");
        if (seen.outer.length) note(`wider than the screen: ${seen.outer.join(" | ")}`);
        const english = [...new Set(seen.texts.split("\n").map((l) => l.replace(/\S+@\S+/g, "").replace(DATA, "").trim()).filter((l) => /[A-Za-z]{3,}/.test(l)))];
        if (english.length) note(`English: ${english.slice(0, 6).join(" | ")}`);
        if (page.problems.length) note(`error: ${page.problems[0].split("\n")[0]}`);
        if (process.env.E2E_SHOTS) {
          const shot = await page.send("Page.captureScreenshot", { format: "png" });
          writeFileSync(`${process.env.E2E_SHOTS}/${lng}-${route.replace(/\/[0-9a-f]{24}/g, "").replace(/\//g, "_")}.png`, Buffer.from(shot.result.data, "base64"));
        }
      }
      assert.deepEqual(found, []);
    });
  }
});
