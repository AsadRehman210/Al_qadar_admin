// The rules that compare one field with another (sheet "Cross-field rules"):
// each one is broken on purpose and nothing may be saved or moved on.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";

describe("rules between two fields", { concurrency: false }, () => {
  let app;
  let page;
  let sami;
  before(async () => {
    app = await startPortal();
    page = app.page;
    sami = app.employees[1];
  });
  after(async () => {
    await app?.stop();
  });

  const rows = async (path) => {
    // An empty list is answered "No Record Found"; anything else (a wrong address) must fail the test.
    const result = await app.ok("GET", path).catch((e) => {
      if (/No Record Found/i.test(e.message)) return [];
      throw e;
    });
    return Array.isArray(result) ? result : result?.rows || [];
  };
  const fill = async (values) => {
    for (const [name, value] of Object.entries(values)) await page.type(name, value);
  };
  const has = (name) => page.js(`!!__field(${JSON.stringify(name)})`);
  // Some dropdowns have no id: open the one under this label and pick the option.
  const pick = async (label, text) => {
    await page.js(`(() => { const l = [...document.querySelectorAll('label')].find((n) => __visible(n) && n.innerText.trim().startsWith(${JSON.stringify(label)})); l.parentElement.querySelector('button,[role=combobox]').click(); })()`);
    await page.settle(800);
    // Long lists load page by page: narrow them with the search box.
    await page.js(`(() => { const box = [...document.querySelectorAll('input')].filter((e) => __visible(e) && /search/i.test(e.placeholder)).pop(); if (box) __type(box, ${JSON.stringify(text)}); })()`);
    await page.settle(900);
    assert.ok(await page.js(`(() => { const o = [...document.querySelectorAll('[role=option]')].find((x) => x.innerText.includes(${JSON.stringify(text)})); o?.click(); return !!o; })()`), `"${text}" is not offered under ${label}`);
    await page.settle(300);
  };
  // Open one tab of the edit screen by pressing Next on the ones before it.
  const step = async (n) => {
    await app.open(`employees/edit/${sami}`);
    for (let i = 0; i < n; i++) await page.submit();
  };

  it("emergency contact must differ from the phone", async () => {
    await step(0);
    await page.type("phone", "+966500000012");
    await page.submit();
    assert.ok(await has("first_name"), "moved to the next tab");
    assert.match(await page.toasts(), /different/i);
  });

  it("a work permit number needs its expiry date", async () => {
    await step(0);
    // Only someone who is not Saudi needs a work permit.
    await pick("Nationality", "Pakistan");
    await page.type("work_permit_no", "WP-100");
    await page.submit();
    assert.ok(await has("first_name"), "moved to the next tab");
  });

  it("an employee cannot be their own manager", async () => {
    await step(1);
    await page.js(`document.getElementById('managerEmployeeId').click()`);
    await page.settle(800);
    const offered = await page.js(`[...document.querySelectorAll('[role=option]')].map((o) => o.innerText).join('|')`);
    assert.match(offered, /Bilal/);
    assert.doesNotMatch(offered, /Sami/);
  });

  it("a certificate cannot expire before it was issued", async () => {
    await step(2);
    await page.js(`(() => { const box = [...document.querySelectorAll('*')].filter((e) => __visible(e) && e.children.length === 0 && e.innerText?.trim() === 'No Expiry').pop(); (box.closest('label') || box.parentElement).querySelector('input,button,[role=checkbox],div')?.click(); })()`);
    await page.settle(300);
    await fill({ "_draftCertificate.certificate_name": "Safety", "_draftCertificate.issue_date": "2025-05-10", "_draftCertificate.expiry_date": "2025-05-01" });
    assert.ok(await page.click("Add Certificate"), await page.buttons());
    assert.equal(await page.js(`[...document.querySelectorAll('td')].filter((c) => c.innerText.trim() === 'Safety').length`), 0);
  });

  it("salary cannot end before it starts", async () => {
    await step(3);
    await fill({ salary_effective_from: "2026-05-10", salary_effective_to: "2026-05-01" });
    const before_ = await rows(`/salary/employee/${sami}`);
    await page.submit();
    assert.ok(await has("basic_salary"), "the form was saved");
    assert.equal((await rows(`/salary/employee/${sami}`)).length, before_.length);
  });

  it("maximum salary cannot be below the minimum", async () => {
    await app.open("designations/add");
    await fill({ code: "MGR", title: "Manager", minSalary: "5000", maxSalary: "4000" });
    await page.choose("departmentId", "Operations").catch(() => {});
    await page.submit();
    assert.equal((await rows("/designation?search=Manager")).length, 0);
  });

  it("the last working day cannot be before the resignation", async () => {
    await app.open("offboarding/add");
    await pick("Employee", "Sami");
    await fill({ resignationDate: "2026-12-10", lastWorkingDay: "2026-12-01", reason: "Moving abroad" });
    await page.submit();
    await page.confirm();
    assert.equal((await rows("/offboarding")).length, 0);
  });

  it("leave cannot end before it starts", async () => {
    const type = await app.ok("POST", "/leave-type", { name: "Annual", daysPerYear: 20 });
    await app.open("leave-management/add");
    await page.choose("employeeId", "Sami");
    await page.choose("leaveTypeId", type.name || "Annual");
    await fill({ fromDate: "2027-03-09", toDate: "2027-03-08", reason: "Family event" });
    await page.submit();
    assert.equal((await rows(`/leave/employee/${sami}`)).length, 0);
  });

  it("accepts a joining date in the future", async () => {
    await step(1);
    await page.type("joining_date", "2027-03-01");
    await page.submit();
    assert.ok(!(await has("joining_date")), `stayed on the tab: ${await page.toasts()}`);
  });

  it("accepts a resignation dated in the future", async () => {
    await app.open("offboarding/add");
    await pick("Employee", "Sami");
    await fill({ resignationDate: "2027-01-10", lastWorkingDay: "2027-02-10", reason: "Moving abroad" });
    await page.submit();
    await page.confirm();
    assert.equal((await rows("/offboarding")).length, 1, await page.toasts());
  });
});
