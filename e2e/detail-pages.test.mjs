// Detail pages and employee tabs: a long list gets the shared pager.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";

const N = 12;
const nn = (i) => String(i + 1).padStart(2, "0");

describe("HR detail page lists", { concurrency: false }, () => {
  let app;
  let page;
  let who;
  let run;
  let special;
  const problems = [];
  before(async () => {
    app = await startPortal();
    page = app.page;
    const post = async (url, body) => app.ok("POST", url, body).catch((e) => { problems.push(`${url}: ${e.message.slice(0, 160)}`); return null; });
    const patch = async (url, body = {}) => app.ok("PATCH", url, body).catch((e) => { problems.push(`${url}: ${e.message.slice(0, 160)}`); return null; });
    const year = new Date().getFullYear();
    const [boss] = app.employees;
    const staff = [];
    for (let i = 0; i < N; i++) {
      const e = await post("/employee", { first_name: `Zed${"ABCDEFGHIJKL"[i]}`, last_name: "Worker", departmentId: app.department.id, designationId: app.designation.id, joining_date: "2025-01-01", managerEmployeeId: boss, status: "active" });
      staff.push(e.id);
      await post("/salary", { employeeId: e.id, basic_salary: 3000, pf_percentage: 5, effective_from: "2025-01-01" });
      await post("/onboarding-template", { label: `Zed task ${nn(i)}` });
    }
    who = staff[0];
    const type = await post("/leave-type", { name: "Zed Leave 01", daysPerYear: 60 });
    for (let i = 1; i < N; i++) await post("/leave-type", { name: `Zed Leave ${nn(i)}`, daysPerYear: 10 });
    const bonus = await post("/special-payment-type", { name: "Zed Bonus", amountMode: "fixed", amountValue: 100, taxMode: "none" });
    await post("/pf-policy", { employeeRate: 5, employerRate: 5 });
    // Working days only: the server refuses a leave that falls on a weekly off.
    const workdays = [];
    for (let d = new Date(Date.UTC(year + 1, 3, 1)); workdays.length < N; d.setUTCDate(d.getUTCDate() + 1)) if (![5, 6, 0].includes(d.getUTCDay())) workdays.push(d.toISOString().slice(0, 10));
    for (let i = 0; i < N; i++) {
      await post("/leave", { employeeId: who, leaveTypeId: type.id, fromDate: workdays[i], toDate: workdays[i], reason: "Family", appliedVia: "employee" });
      await post("/employee-request", { type: "helpdesk", employeeId: who, details: { reason: `Zed laptop ${nn(i)}` }, appliedVia: "employee" });
      await post("/special-payment", { title: `Zed Gift ${nn(i)}`, typeId: bonus.id, target: "individual", employeeId: who });
      await post("/performance", { employeeId: who, reviewerId: boss, year: year - i, cycle: "Annual", kpis: [{ category: "Quality", goal: "Fewer mistakes", targetScore: 5, weight: 100 }] });
    }
    for (let i = 0; i < 14; i++) await post("/pf-contribution", { employeeId: who, month: i < 12 ? `2025-${nn(i)}` : `2026-${nn(i - 12)}` });
    for (let i = 0; i < 11; i++) {
      const w = await post("/pf-withdrawal", { employeeId: who, amount: 1, type: "Partial" });
      if (w) await patch(`/pf-withdrawal/${w.id}/reject`);
    }
    for (let i = 0; i < 6; i++) {
      const loan = await post("/loan", { employeeId: who, loanType: "EMI Loan", loanAmount: 100 + i, numberOfInstallments: 2, appliedVia: "employee", reason: "Home" });
      if (loan) await patch(`/loan/${loan.id}/manager-reject`, { comments: "No" });
    }
    const category = await post("/asset-category", { code: "IT", name: "Computers" });
    for (let i = 0; i < 2 * N; i++) {
      const asset = await post("/asset", { name: `Zed Laptop ${nn(i)}`, categoryId: category.id, acquisitionType: "opening", purchaseDate: "2025-01-01", purchaseCost: 500, currentValue: 500, usefulLifeYears: 3 });
      await post(`/asset/${asset.id}/assign`, { employeeId: who, assignedDate: "2025-02-01" });
      if (i >= N) await post(`/asset/${asset.id}/return`, { returnDate: "2025-03-01" }).then(() => {});
    }
    run = await post("/payroll-run", { month: "2025-06", employeeIds: staff });
    special = await post("/special-payment", { title: "Zed Everyone", typeId: bonus.id, target: "department", departmentId: app.department.id });
  });
  after(async () => {
    await app?.stop();
  });

  // The rows of the list that has the pager, and the pager's own buttons.
  const shown = (mark) => page.js(`[...new Set((document.querySelector('main') || document.body).innerText.match(${mark}) || [])]`);
  const goTo = async (n, nth = 0) => {
    const ok = await page.js(`(() => { const p = [...document.querySelectorAll('.custom-pagination')][${nth}]; const a = p && [...p.querySelectorAll('a')].find((e) => e.innerText.trim() === '${n}'); a?.click(); return !!a; })()`);
    assert.ok(ok, `no page ${n} on pager ${nth}`);
    await page.settle(500);
  };
  const open = async (route) => {
    await app.open(route);
    await page.settle(800);
  };
  const tab = async (name) => {
    const ok = await page.js(`(() => { const b = [...document.querySelectorAll('[role=tab],button')].find((e) => __visible(e) && !e.closest('aside') && !e.closest('header') && ${name}.test(e.innerText.trim())); b?.click(); return !!b; })()`);
    assert.ok(ok, `no tab ${name}: ${await page.buttons()}`);
    await page.settle(1000);
  };
  // `count` items in all, `size` to a page: page 1, then the last page, then back.
  const pages = async (mark, count, size, nth = 0) => {
    const first = await shown(mark);
    assert.equal(first.length, size, `page 1: ${first.join(", ")}`);
    const last = Math.ceil(count / size);
    await goTo(last, nth);
    const end = await shown(mark);
    assert.equal(end.length, count - size * (last - 1), `page ${last}: ${end.join(", ")}`);
    assert.ok(end.every((x) => !first.includes(x)), "the same rows again");
    await goTo(1, nth);
    assert.deepEqual(await shown(mark), first);
  };

  it("could fill the lists", () => assert.deepEqual(problems, []));

  it("onboarding task templates, arrows still work across pages", async () => {
    await open("onboarding/templates");
    await pages("/Zed task \\d\\d/g", N, 10);
    await goTo(2);
    const before_ = await shown("/Zed task \\d\\d/g");
    // The first row of page 2 is not the first of the list: it can go up.
    assert.equal(await page.js(`document.querySelector('tbody tr button').disabled`), false);
    await page.js(`document.querySelector('tbody tr button').click()`);
    await page.settle(1000);
    assert.notDeepEqual(await shown("/Zed task \\d\\d/g"), before_);
  });

  it("payroll run: employees and bank transfer", async () => {
    await open(`payroll-batch/details/${run.id}`);
    await pages("/Zed[A-L] Worker/g", N, 10);
    await goTo(2);
    await tab("/^bank transfer/i");
    await pages("/Zed[A-L] Worker/g", N, 10);
  });

  it("special payment detail", async () => {
    await open(`special-payments/details/${special.id}`);
    const all = (await app.ok("GET", `/special-payment/${special.id}`)).employees.length;
    await pages("/(Zed[A-L]|Bilal|Sami) [A-Za-z]+/g", all, 10);
  });

  it("leave balances", async () => {
    await open("leave-management/balances");
    await page.js(`(() => { const l = [...document.querySelectorAll('label')].find((n) => __visible(n) && !n.closest('header') && !n.closest('aside')); l.parentElement.querySelector('button,[role=combobox],input:not([tabindex="-1"])').click(); })()`);
    await page.settle(800);
    await page.js(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.includes('ZedA')).click()`);
    await page.settle(1200);
    const all = (await app.ok("GET", `/leave/employee/${who}/balance`)).length;
    await pages("/Zed Leave \\d\\d/g", all, 10);
  });

  const GROUP = { leave: "/^time$/i", requests: "/^work$/i", performance: "/^work$/i", "special payments": "/^pay/i" };
  const TABS = [
    ["leave", "/^leaves?$|^leave /i", "/\\d\\d\\/04\\/\\d{4}|Apr \\d+|\\d+ Apr/g"],
    ["requests", "/^requests$/i", "/REQ-[\\w-]+/g"],
    ["performance", "/^performance$/i", "/APR-[\\w-]+/g"],
    ["special payments", "/^special payments?$/i", "/Zed Gift \\d\\d|Zed Everyone/g"],
  ];
  for (const [name, label, mark] of TABS) {
    it(`employee tab: ${name}`, async () => {
      await open(`employees/details/${who}`);
      await tab(GROUP[name]);
      await tab(label);
      const count = await page.js(`0`) + (name === "special payments" ? N + 1 : N);
      await pages(mark, count, 10);
    });
  }

  it("employee tab: loans, five to a page", async () => {
    await open(`employees/details/${who}`);
    await tab("/^pay/i");
    await tab("/^loans?$/i");
    await pages("/Loan Amount: [\\d.,]+/gi", 6, 5);
  });

  it("employee tab: assets, held and past", async () => {
    await open(`employees/details/${who}`);
    await tab("/^work$/i");
    await tab("/^assets?$/i");
    const held = () => shown("/Zed Laptop (0\\d|1[0-2])\\b/g");
    const past = () => shown("/Zed Laptop (1[3-9]|2\\d)\\b/g");
    assert.equal((await held()).length, 10);
    assert.equal((await past()).length, 10);
    await goTo(2, 0);
    assert.equal((await held()).length, 2);
    assert.equal((await past()).length, 10);
    await goTo(2, 1);
    assert.equal((await past()).length, 2);
  });

  it("employee tab: provident fund", async () => {
    await open(`employees/details/${who}`);
    await tab("/^pay/i");
    await tab("/provident|^pf$/i");
    await pages("/202[56]-\\d\\d/g", 14, 12);
    await tab("/^withdrawals$/i");
    assert.equal(await page.js(`document.querySelectorAll('tbody tr').length`), 10);
    await goTo(2);
    assert.equal(await page.js(`document.querySelectorAll('tbody tr').length`), 1);
  });
});
