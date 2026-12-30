// Screens whose fields answer with a toast or have no field name: bulk
// attendance, the attendance policy, PF withdrawal and a payroll line.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";

const x = (n) => "x".repeat(n);
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
// The week is off on Friday and Saturday.
const workingDays = Array.from({ length: 30 }, (_, i) => daysAgo(i + 1)).filter((d) => ![5, 6].includes(new Date(d).getUTCDay()));

describe("HR screens with their own checks", { concurrency: false }, () => {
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
    const result = await app.ok("GET", path).catch(() => []);
    return Array.isArray(result) ? result : result?.rows || [];
  };

  describe("bulk attendance", () => {
    const days = () => rows(`/attendance?employeeId=${sami}&limit=100`);
    const fillBulk = async (values) => {
      await app.open("attendance/add");
      await page.click("Bulk");
      await page.choose("employees", "Sami");
      for (const [name, value] of Object.entries(values)) await page.type(name, value);
      await page.click("Submit");
    };
    const range = () => ({ start_date: workingDays[5], end_date: workingDays[0], check_in: "09:00", check_out: "18:00" });

    it("saves nothing for a reversed range, times the wrong way round or no dates", async () => {
      for (const bad of [{ start_date: workingDays[0], end_date: workingDays[5] }, { check_in: "18:00", check_out: "09:00" }, { start_date: "" }, { end_date: "" }]) {
        await fillBulk({ ...range(), ...bad });
        assert.equal((await days()).length, 0, JSON.stringify(bad));
      }
    });

    it("marks every working day in the range", async () => {
      await fillBulk(range());
      const expected = workingDays.filter((d) => d >= workingDays[5]).length;
      assert.equal((await days()).length, expected, await page.toasts());
    });
  });

  describe("attendance policy", () => {
    // Several inputs have no name, so they are found by their label.
    const byLabel = (label, value) =>
      page.js(`(() => {
        const l = [...document.querySelectorAll('label')].find((n) => __visible(n) && n.innerText.trim().toLowerCase().startsWith(${JSON.stringify(label.toLowerCase())}));
        for (let box = l?.parentElement, i = 0; box && i < 3; box = box.parentElement, i++) {
          const e = box.querySelector('input:not([type=checkbox]),textarea');
          if (e) { __type(e, ${JSON.stringify(value)}); return e.value; }
        }
        return null;
      })()`);
    const salaryDays = (value) => page.js(`(() => { const e = document.getElementById('salaryCalculationDays'); __type(e, ${JSON.stringify(value)}); return e.value; })()`);
    // The button in the page header, which does not go through the browser's own form checks.
    const save = async () => {
      await page.js(`[...document.querySelectorAll('button')].find((b) => __visible(b) && b.innerText.trim() === 'Save policy')?.click()`);
      await page.settle(900);
    };
    const policies = () => rows("/attendance-policy?limit=100");
    const attempt = async (values = {}, late) => {
      await app.open("attendance-policy/add");
      await byLabel("Policy name", values.name ?? "Office 2");
      if (values.date !== undefined) await page.js(`__type(document.getElementById('implementedDate'), ${JSON.stringify(values.date)})`);
      if (values.days !== undefined) await salaryDays(values.days);
      if (late !== undefined) assert.notEqual(await byLabel("Late", late), null, "no late grace field");
      await save();
    };

    it("saves nothing that is out of range", async () => {
      const saved = [];
      const tries = [
        [{ name: "" }], [{ name: "a" }], [{ date: "" }], [{ date: daysAgo(-5) }], [{ days: "0" }], [{ days: "32" }],
        [{}, "181"], [{}, "5000"],
      ];
      for (const [values, late] of tries) {
        const before_ = (await policies()).length;
        await attempt(values, late);
        if ((await policies()).length !== before_) saved.push(JSON.stringify([values, late]));
      }
      assert.deepEqual(saved, []);
    });

    it("keeps names and notes to their length", async () => {
      await app.open("attendance-policy/add");
      assert.ok((await byLabel("Policy name", x(101))).length <= 100);
      assert.equal(await page.js(`document.querySelector('form textarea').maxLength`), 500);
    });

    it("saves a policy at the limits", async () => {
      await attempt({ name: "Office 2", days: "31" }, "180");
      assert.equal((await policies()).length, 1, await page.toasts());
    });
  });

  describe("PF withdrawal", () => {
    it("refuses more than the balance, then takes a fair amount", async () => {
      await app.ok("POST", "/pf-policy", { employeeRate: 5, employerRate: 5 });
      await app.ok("POST", "/pf-contribution", { employeeId: sami, month: daysAgo(45).slice(0, 7) });
      const ask = async (amount) => {
        await app.open(`provident-fund/details/${sami}`);
        await page.click("Withdrawals");
        await page.click("Request Withdrawal");
        await page.type("amount", amount);
        await page.type("reason", "House repair");
        await page.submit();
        return (await rows(`/pf-withdrawal/employee/${sami}`)).length;
      };
      assert.equal(await ask("999999"), 0, "more than the balance was accepted");
      assert.equal(await ask("10"), 1, await page.toasts());
    });
  });

  describe("overtime and bonus on a payroll line", () => {
    let run;
    const line = async () => (await app.ok("GET", `/payroll-run/${run.id}`)).employees.find((e) => e.employeeId === sami);
    // `column` is the colour of that column's pencil: amber for overtime, teal for bonus.
    const enter = async (column, value) => {
      await app.open(`payroll-batch/details/${run.id}`);
      const row = `[...document.querySelectorAll('tbody tr')].find((r) => r.innerText.includes('Sami'))`;
      assert.ok(await page.js(`(() => { const b = ${row}?.querySelector('button[class*="hover:text-${column}-500"]'); b?.click(); return !!b; })()`), "no edit pencil");
      await page.settle(300);
      const kept = await page.js(`(() => { const e = ${row}.querySelector('input'); __type(e, ${JSON.stringify(value)}); return e.value; })()`);
      await page.js(`${row}.querySelector('button.text-emerald-600').click()`);
      await page.settle(900);
      return kept;
    };

    before(async () => {
      run = await app.ok("POST", "/payroll-run", { month: daysAgo(40).slice(0, 7), employeeIds: app.employees });
    });

    it("saves a normal overtime and bonus", async () => {
      await enter("amber", "8");
      assert.equal((await line()).overtimeHours, 8, await page.toasts());
      await enter("teal", "250.50");
      assert.equal((await line()).bonus, 250.5, await page.toasts());
    });

    it("says why a value over the limit was not saved", async () => {
      await enter("amber", "745");
      assert.equal((await line()).overtimeHours, 8);
      assert.match(await page.toasts(), /\d/, "overtime was refused with no message");
      await enter("teal", "1000000000");
      assert.equal((await line()).bonus, 250.5);
      assert.match(await page.toasts(), /\d/, "bonus was refused with no message");
    });
  });

  describe("month picker", () => {
    it("picks a month from a list in the app's language", async () => {
      await page.js(`localStorage.setItem('lng', 'ur')`);
      await app.open("payroll-batch/create");
      const month = () => page.js(`document.querySelector('input[type=month]').value`);
      const before_ = await month();
      await page.js(`document.querySelector('input[type=month]').click()`);
      await page.settle(300);
      const names = await page.js(`[...document.querySelectorAll('[data-month-list] [data-month]')].map((b) => b.innerText)`);
      assert.equal(names.length, 12, "no list of months");
      assert.doesNotMatch(names.join(""), /[A-Za-z]/);
      const pick = await page.js(`(() => { const b = [...document.querySelectorAll('[data-month-list] [data-month]')].filter((x) => !x.disabled && x.dataset.month !== ${JSON.stringify(before_)}).pop(); b.click(); return b.dataset.month; })()`);
      await page.settle(600);
      assert.equal(await month(), pick);
      assert.equal(await page.js(`!!document.querySelector('[data-month-list]')`), false, "the list stayed open");
      await page.js(`localStorage.removeItem('lng')`);
    });

    it("keeps the list on the screen when the field is at its edge", async () => {
      await app.open("attendance/review");
      await page.js(`document.querySelector('input[type=month]').click()`);
      await page.settle(300);
      const over = await page.js(`(() => { const r = document.querySelector('[data-month-list]').getBoundingClientRect(); return Math.max(r.right - document.documentElement.clientWidth, -r.left); })()`);
      assert.ok(over <= 0, `the list is ${over}px off the screen`);
    });
  });

  describe("leave handover", () => {
    it("is picked from the employees, saved, and shown on the leave", async () => {
      const [bilal, sami] = app.employees;
      const type = await app.ok("POST", "/leave-type", { name: "Casual", daysPerYear: 10 });
      await app.open("leave-management/add");
      await page.choose("employeeId", "Sami");
      await page.choose("leaveTypeId", type.name || "Casual");
      for (const [name, value] of Object.entries({ fromDate: "2027-04-05", toDate: "2027-04-06", reason: "Family trip" })) await page.type(name, value);
      await page.js(`document.getElementById('handoverTo').click()`);
      await page.settle(800);
      const offered = await page.js(`[...document.querySelectorAll('[role=option]')].map((o) => o.innerText).join('|')`);
      assert.doesNotMatch(offered, /Sami/, "offered to hand over to themselves");
      await page.js(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.includes('Bilal')).click()`);
      await page.submit();
      const saved = await app.ok("GET", `/leave/employee/${sami}`);
      const leave = (Array.isArray(saved) ? saved : saved.rows).find((l) => l.reason === "Family trip");
      assert.equal(leave?.handoverToEmployeeId, bilal, await page.toasts());
      await app.open(`leave-management/details/${leave.id}`);
      assert.match(await page.js(`document.body.innerText`), /Handover To\s+Bilal/i);
    });
  });
});
