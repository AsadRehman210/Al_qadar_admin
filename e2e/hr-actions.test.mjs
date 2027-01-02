// The buttons that change a record: reject, cancel, edit, delete and the
// longer chains. Each is pressed on screen and then read back from the server.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";
import { seedActions } from "./actions-seed.mjs";

describe("HR actions through the screens", { concurrency: false }, () => {
  let app;
  let page;
  let r;
  before(async () => {
    app = await startPortal();
    page = app.page;
    r = await seedActions(app);
  });
  after(async () => {
    await app?.stop();
  });

  const get = (url) => app.ok("GET", url);
  // A list, or [] when the server says there is nothing.
  const rows = async (url) => {
    const result = await app.ok("GET", url).catch((e) => {
      if (/No Record Found/i.test(e.message)) return [];
      throw e;
    });
    return Array.isArray(result) ? result : result.rows || [];
  };
  const why = async () => `toasts: ${await page.toasts()} | buttons: ${(await page.buttons()).split(" / ").slice(-12).join(" / ")}`;

  // Clicks what reads `label` (text or tooltip). `within` narrows it to the row or card holding that text.
  const tap = async (label, within) => {
    const ok = await page.js(`(() => {
      const label = ${JSON.stringify(label)}, within = ${JSON.stringify(within || "")};
      const named = (b) => [b.innerText, b.title, b.getAttribute('aria-label')].some((t) => (t || '').replace(/\\s+/g, ' ').trim() === label);
      let found = [...document.querySelectorAll('button,a,[role=tab],[role=menuitem]')].filter((b) => __visible(b) && !b.disabled && !b.closest('aside') && named(b));
      if (within) found = found.filter((b) => { const row = b.closest('tr'); if (row) return row.innerText.includes(within); for (let e = b; e && [...e.querySelectorAll('button,a')].filter(named).length <= 1; e = e.parentElement) if (e.innerText?.includes(within)) return true; return false; });
      const hit = found[found.length - 1];
      hit?.click();
      return !!hit;
    })()`);
    assert.ok(ok, `no "${label}" button${within ? ` for ${within}` : ""} — ${await why()}`);
    await page.settle(800);
  };
  // Answers the popup that opened: fills its comment and presses its main button.
  const confirm = async () => {
    const pressed = await page.js(`(() => {
      const box = [...document.querySelectorAll('[role=dialog]')].pop();
      if (!box) return 'no popup';
      const note = box.querySelector('textarea'); if (note && !note.value) __type(note, 'Checked by the test');
      const main = [...box.querySelectorAll('button')].filter((b) => __visible(b) && b.innerText.trim() && !/^(cancel|no|close|keep)$/i.test(b.innerText.trim())).pop();
      if (!main) return 'no button';
      setTimeout(() => main.click(), 150);
      return main.innerText.trim();
    })()`);
    assert.ok(!/^no (popup|button)$/.test(pressed), `${pressed} — ${await why()}`);
    await page.settle(1200);
  };
  const open = async (route) => {
    await app.open(route);
    await page.settle(500);
  };

  it("rejects a leave", async () => {
    await open(`leave-management/details/${r.leaveReject.id}`);
    await tap("Reject");
    await tap("Reject");
    assert.equal((await get(`/leave/${r.leaveReject.id}`)).status, "Rejected", await why());
  });

  it("cancels a leave", async () => {
    await open(`leave-management/details/${r.leaveCancel.id}`);
    await tap("Cancel Request");
    await tap("Back");
    assert.match((await get(`/leave/${r.leaveCancel.id}`)).status, /pending/i, "cancelled without a yes");
    await tap("Cancel Request");
    await confirm();
    assert.equal((await get(`/leave/${r.leaveCancel.id}`)).status, "Cancelled", await why());
  });

  it("rejects a loan", async () => {
    await open(`loans/details/${r.loanReject.id}`);
    await tap("Reject Loan");
    await confirm();
    assert.equal((await get(`/loan/${r.loanReject.id}`)).status, "Rejected", await why());
  });

  it("takes a loan instalment, then pre-closes it", async () => {
    const paid = async () => ((await get(`/loan/${r.loanRepay.id}`)).emiSchedule || []).filter((i) => i.paid).length;
    await open(`loans/details/${r.loanRepay.id}`);
    await tap("EMI Schedule");
    const pressed = await page.js(`(() => { const row = document.querySelector('tbody tr'); const b = [...row.querySelectorAll('button')].pop(); b?.click(); return !!b; })()`);
    assert.ok(pressed, `no pay button on the first instalment — ${await why()}`);
    await page.settle(800);
    if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
    assert.equal(await paid(), 1, `${await why()} | ${JSON.stringify(await get(`/loan/${r.loanRepay.id}`)).slice(0, 700)}`);
    await open(`loans/details/${r.loanRepay.id}`);
    await tap("Pre-close Loan");
    await tap("Confirm Pre-closure");
    assert.match((await get(`/loan/${r.loanRepay.id}`)).status, /closed|completed/i, await why());
  });

  it("rejects an expense", async () => {
    await open(`expenses/details/${r.expenseReject.id}`);
    await tap("Reject");
    await tap("Back");
    assert.match((await get(`/expense/${r.expenseReject.id}`)).approvalStatus, /pending/i, "rejected without a yes");
    await tap("Reject");
    await confirm();
    assert.equal((await get(`/expense/${r.expenseReject.id}`)).approvalStatus, "Rejected", await why());
  });

  it("rejects an employee request", async () => {
    await open(`requests/details/${r.requestReject.id}`);
    // A decision on a request needs a note.
    await page.js(`__type(document.querySelector('textarea'), 'Not needed now')`);
    await tap("Reject");
    assert.equal((await get(`/employee-request/${r.requestReject.id}`)).status, "Rejected", await why());
  });

  it("approves a provident fund withdrawal and pays it", async () => {
    const state = async () => (await rows(`/pf-withdrawal/employee/${r.ids.Anna}`))[0]?.status;
    await open(`provident-fund/details/${r.ids.Anna}`);
    await tap("Withdrawals");
    await tap("Approve");
    if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
    assert.match(await state(), /approved/i, await why());
    await open(`provident-fund/details/${r.ids.Anna}`);
    await tap("Withdrawals");
    await tap("Mark Paid");
    if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
    assert.match(await state(), /paid/i, await why());
  });

  it("adds a candidate and hires them", async () => {
    await open(`recruitment/detail/${r.job.id}`);
    await page.js(`[...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('Candidates')).click()`);
    await page.settle(600);
    await tap("Add Candidate");
    await page.type("name", "Hina Malik");
    await page.type("email", "hina@autotest.local");
    await page.type("phone", "+966500000099");
    await page.submit();
    const candidates = () => rows(`/recruitment/candidate?jobId=${r.job.id}`);
    const [candidate] = await candidates();
    assert.equal(candidate?.name, "Hina Malik", await why());
    await app.ok("PATCH", `/recruitment/candidate/${candidate.id}/stage`, { stage: "Offer" });
    await open(`recruitment/detail/${r.job.id}`);
    await page.js(`[...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('Candidates')).click()`);
    await page.settle(600);
    // The next stage after "Offer" is the hire.
    await tap("Hired", "Hina Malik");
    if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
    if (await page.js(`[...document.querySelectorAll('button')].some((b) => b.innerText.trim() === 'Confirm Hire')`)) await tap("Confirm Hire");
    assert.ok((await candidates())[0].employeeId, `not hired — ${await why()}`);
  });

  it("takes an appraisal from draft to finalised", async () => {
    const state = async () => (await get(`/performance/${r.appraisal.id}`)).status;
    const press = async (button, becomes) => {
      await tap(button);
      if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
      assert.match(await state(), becomes, `${button} — ${await why()}`);
    };
    await open(`performance/detail/${r.appraisal.id}`);
    await press("Submit for Review", /submitted/i);
    await press("Start Review", /review/i);
    await tap("KPIs & Goals");
    await page.js(`[...document.querySelectorAll('select')].filter((e) => __visible(e) && e.querySelector('option[value="5"]')).forEach((e) => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, '4'); e.dispatchEvent(new Event('change', { bubbles: true })); })`);
    await page.settle(300);
    await tap("Save scores");
    await tap("Feedback");
    await press("Finalize Appraisal", /finalized/i);
  });

  it("clears an exit and completes it", async () => {
    await open(`offboarding/detail/${r.exit.id}`);
    for (let i = 0; i < 4; i++) {
      await tap("Mark Cleared");
      if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
    }
    await tap("Process Settlement & Complete Exit");
    if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
    assert.equal((await get(`/offboarding/${r.exit.id}`)).status, "Completed", await why());
  });

  it("cancels an exit", async () => {
    await open(`offboarding/detail/${r.exitCancel.id}`);
    await tap("Cancel this exit");
    if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
    assert.equal((await get(`/offboarding/${r.exitCancel.id}`)).status, "Cancelled", await why());
  });

  it("ticks an onboarding task", async () => {
    await open("onboarding");
    await page.js(`[...document.querySelectorAll('label,button,li,div')].filter((e) => __visible(e) && e.innerText?.trim().startsWith('Issue laptop')).filter((e) => { for (let c = e, n = 0; c && n < 6; c = c.parentElement, n++) { if (c.innerText.includes('Hina')) return false; if (c.innerText.includes('Carl')) return true; } return false; }).pop().click()`);
    await page.settle(900);
    const record = await get(`/onboarding/${r.onboarding.id}`);
    assert.match(JSON.stringify(record), /"(done|completed|isDone|checked)":true/i, JSON.stringify(record).slice(0, 300));
  });

  it("submits, approves and pays a special payment", async () => {
    const state = async () => (await get(`/special-payment/${r.special.id}`)).status;
    for (const [button, becomes] of [["Submit for Approval", /pending/i], ["Approve", /approved/i], ["Mark All as Paid", /paid/i]]) {
      await open(`special-payments/details/${r.special.id}`);
      await tap(button);
      if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
      assert.match(await state(), becomes, `${button} — ${await why()}`);
    }
  });

  it("cancels a payroll run", async () => {
    await open(`payroll-batch/details/${r.run.id}`);
    await tap("Cancel Run");
    await confirm();
    assert.equal((await get(`/payroll-run/${r.run.id}`)).status, "Cancelled", await why());
  });

  const renames = [
    ["a department", "departments", "Spare Dept", "name", "Renamed Dept", "/department?limit=50"],
    ["a designation", "designations", "Spare Title", "title", "Renamed Title", "/designation?limit=50"],
    ["a holiday", "holiday-calendar", "Old Day", "name", "New Day", "/holiday?limit=50"],
    ["a leave type", "leave-management/leave-types", "Spare", "name", "Renamed Leave", "/leave-type?limit=50"],
    ["an employee", "employees", "Sami", "first_name", "Samir", "/employee?limit=50"],
  ];
  for (const [what, route, row, field, value, url] of renames) {
    it(`edits ${what}`, async () => {
      await open(route);
      await tap("Edit", row);
      await page.type(field, value);
      for (const label of what === "a designation" ? ["Level", "Grade"] : []) {
        await page.js(`(() => { const l = [...document.querySelectorAll('label')].find((n) => __visible(n) && n.innerText.trim().startsWith('${label}')); l.parentElement.querySelector('button').click(); })()`);
        await page.settle(600);
        await page.js(`[...document.querySelectorAll('[role=option]')][1]?.click()`);
        await page.settle(300);
      }
      // The employee form saves on its last tab.
      for (let i = 0; i < 5 && (await page.js(`!!document.querySelector('button[type=submit]')`)); i++) {
        await page.submit();
        if ((await rows(url)).some((x) => x[field] === value)) break;
      }
      assert.ok((await rows(url)).some((x) => x[field] === value), `not saved — ${await why()}`);
    });
  }

  it("edits and deletes an attendance day", async () => {
    const list = () => rows("/attendance?limit=100");
    const mine = async () => (await list()).find((a) => a.id === r.attendance.id);
    await open("attendance");
    await tap("Edit", "Ben");
    await page.type("check_out", "18:00");
    await page.submit();
    assert.match(JSON.stringify(await mine()), /18:00/, await why());
    await open("attendance");
    await tap("Delete", "Ben");
    await confirm();
    assert.equal(await mine(), undefined, await why());
  });

  const deletes = [
    ["a department", "departments", "Renamed Dept", "/department?limit=50", "name"],
    ["a designation", "designations", "Renamed Title", "/designation?limit=50", "title"],
    ["a holiday", "holiday-calendar", "New Day", "/holiday?limit=50", "name"],
    ["a leave type nothing was recorded against", "leave-management/leave-types", "Unused Leave", "/leave-type?limit=50", "name"],
    ["an announcement", "announcements", "Old News", "/announcement?limit=50", "title"],
    ["an onboarding task", "onboarding/templates", "Issue laptop", "/onboarding-template", "label"],
  ];
  for (const [what, route, name, url, field] of deletes) {
    it(`deletes ${what}`, async () => {
      if (name === "Unused Leave") await app.ok("POST", "/leave-type", { name, daysPerYear: 5 });
      await open(route);
      if (route === "announcements") {
        await page.js(`(() => { const h = [...document.querySelectorAll('h3,h2,p,span')].find((e) => e.innerText?.trim() === 'Old News'); let c = h; while (c && !c.querySelector('button')) c = c.parentElement; [...c.querySelectorAll('button')].pop().click(); })()`);
        await page.settle(800);
      } else await tap("Delete", name);
      if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm();
      assert.ok(!(await rows(url)).some((x) => x[field] === name), `still there — ${await why()}`);
    });
  }

  it("deletes a job", async () => {
    const job = await app.ok("POST", "/recruitment/job", { description: "Keeps records", requirements: "Careful", departmentId: app.department.id, designationId: app.designation.id, openings: 1, deadline: `${new Date().getFullYear() + 1}-04-01` });
    await open(`recruitment/detail/${job.id}`);
    await tap("Delete");
    await confirm();
    assert.ok(!(await rows("/recruitment/job?limit=50")).some((j) => j.id === job.id), await why());
  });

  const answer = async () => { if (await page.js(`!!document.querySelector('[role=dialog]')`)) await confirm(); };
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  it("approves and rejects attendance requests", async () => {
    const made = [];
    for (const who of ["Anna", "Ben"]) made.push(await app.ok("POST", "/attendance-request", { employeeId: r.ids[who], date: yesterday, checkIn: "09:00", checkOut: "17:00", reason: "Forgot" }));
    const state = async (i) => (await rows("/attendance-request?limit=50")).find((x) => x.id === made[i].id)?.status;
    const before_ = [await state(0), await state(1)];
    await open("attendance/requests");
    await tap("Approve (manager)", "Anna");
    await answer();
    assert.notEqual(await state(0), before_[0], await why());
    await open("attendance/requests");
    await tap("Reject", "Ben");
    const box = `[...document.querySelectorAll('textarea,input[type=text],input:not([type])')].filter(__visible).pop()`;
    await page.settle(500);
    if (await page.js(`!!(${box})`)) {
      await page.js(`__type(${box}, 'Not correct')`);
      await page.js(`[...document.querySelectorAll('button')].filter((b) => __visible(b) && /^(ok|confirm|submit|reject)/i.test(b.innerText.trim())).pop().click()`);
      await page.settle(900);
    }
    await answer();
    assert.match(String(await state(1)), /reject/i, await why());
  });

  it("cancels an employee request", async () => {
    const made = await app.ok("POST", "/employee-request", { type: "helpdesk", employeeId: r.ids.Ben, details: { reason: "Chair" }, appliedVia: "employee" });
    await open(`requests/details/${made.id}`);
    await tap("Cancel Request");
    await tap("Back");
    assert.notEqual((await get(`/employee-request/${made.id}`)).status, "Cancelled", "cancelled without a yes");
    await tap("Cancel Request");
    await confirm();
    assert.equal((await get(`/employee-request/${made.id}`)).status, "Cancelled", await why());
  });

  it("rejects a provident fund withdrawal", async () => {
    await app.ok("POST", "/pf-withdrawal", { employeeId: r.ids.Anna, amount: 10, type: "Partial" });
    await open(`provident-fund/details/${r.ids.Anna}`);
    await tap("Withdrawals");
    await tap("Reject");
    await answer();
    const all = await rows(`/pf-withdrawal/employee/${r.ids.Anna}`);
    assert.ok(all.some((w) => /reject/i.test(w.status)), `${await why()} ${all.map((w) => w.status)}`);
  });

  it("adds a provident fund contribution", async () => {
    await open(`provident-fund/details/${r.ids.Ben}`);
    await tap("Add Contribution");
    await page.type("month", new Date(Date.now() - 100 * 86400000).toISOString().slice(0, 7));
    await tap("Save");
    assert.equal((await rows(`/pf-contribution/employee/${r.ids.Ben}`)).length, 1, await why());
  });

  it("saves an exit interview", async () => {
    const made = await app.ok("POST", "/offboarding", { employeeId: r.ids.Ben, exitType: "Resignation", reason: "Leaving", noticePeriodDays: 30, lastWorkingDay: new Date(Date.now() + 300 * 86400000).toISOString().slice(0, 10) });
    await open(`offboarding/detail/${made.id}`);
    await tap("Better Opportunity");
    await tap("Yes");
    await page.js(`__type([...document.querySelectorAll('textarea')].find((e) => /interview/i.test(e.placeholder)), 'Good team')`);
    await tap("Save Exit Interview");
    assert.match(JSON.stringify(await get(`/offboarding/${made.id}`)), /Good team/, await why());
  });

  it("rejects a candidate, then deletes them", async () => {
    const list = () => rows(`/recruitment/candidate?jobId=${r.job.id}`);
    await app.ok("POST", "/recruitment/candidate", { jobId: r.job.id, name: "Omar Ali", email: "omar@autotest.local", phone: "+966500000077" });
    const omar = async () => (await list()).find((c) => c.name === "Omar Ali");
    const openTab = async () => { await open(`recruitment/detail/${r.job.id}`); await page.js(`[...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('Candidates')).click()`); await page.settle(600); };
    await openTab();
    await tap("Reject", "Omar");
    await answer();
    assert.match((await omar()).stage, /reject/i, await why());
    await openTab();
    await tap("Delete candidate", "Omar");
    await answer();
    assert.equal(await omar(), undefined, await why());
  });

  it("edits a job", async () => {
    await open(`recruitment/detail/${r.job.id}`);
    await tap("Edit Job");
    await page.type("openings", "5");
    await tap("Update Job");
    assert.equal((await get(`/recruitment/job/${r.job.id}`)).openings, 5, await why());
  });

  it("adds and deletes a special payment type", async () => {
    const list = () => rows("/special-payment-type?limit=50");
    await open("special-payments/types");
    await tap("Add Type");
    await page.type("name", "Travel");
    await page.type("amountValue", "75");
    await page.submit();
    assert.ok((await list()).some((t) => t.name === "Travel"), await why());
    await open("special-payments/types");
    await tap("Delete Type");
    await page.settle(500);
    // The card asks "Delete?" with a tick and a cross.
    await page.js(`[...document.querySelectorAll('button')].filter((b) => __visible(b) && b.classList.contains('bg-rose-500')).pop()?.click()`);
    await page.settle(900);
    assert.ok(!(await list()).some((t) => t.name === "Travel"), await why());
  });

  it("edits an onboarding task", async () => {
    await app.ok("POST", "/onboarding-template", { label: "Give badge" });
    await open("onboarding/templates");
    await tap("Edit", "Give badge");
    await page.js(`__type([...document.querySelectorAll('input')].find((e) => __visible(e) && e.value === 'Give badge'), 'Give pass')`);
    await page.js(`[...document.querySelectorAll('button')].filter((b) => __visible(b) && /^(save|update)/i.test(b.innerText.trim() || b.title)).pop()?.click()`);
    await page.settle(900);
    assert.ok((await rows("/onboarding-template")).some((t) => t.label === "Give pass"), await why());
  });

  it("deletes an employee", async () => {
    const made = await app.ok("POST", "/employee", { first_name: "Temp", last_name: "Person", departmentId: app.department.id, designationId: app.designation.id, joining_date: "2026-01-01" });
    await open("employees");
    await tap("Delete", "Temp");
    await answer();
    assert.ok(!(await rows("/employee?limit=50")).some((e) => e.id === made.id), await why());
  });

  // Second step: the manager has approved and HR says no.
  const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const atHr = async (url, body, read = url) => {
    const made = await app.ok("POST", url, body);
    await app.ok("PATCH", `${url}/${made.id}/manager-approve`, {});
    return made.id;
  };

  it("HR rejects a leave the manager approved", async () => {
    const id = await atHr("/leave", { employeeId: r.ids.Anna, leaveTypeId: r.leaveType.id, fromDate: `${new Date().getFullYear() + 1}-05-11`, toDate: `${new Date().getFullYear() + 1}-05-11`, reason: "Family", appliedVia: "employee" });
    assert.match((await get(`/leave/${id}`)).status, /pending hr/i);
    await open(`leave-management/details/${id}`);
    await tap("Reject");
    await tap("Reject");
    assert.equal((await get(`/leave/${id}`)).status, "Rejected", await why());
  });

  it("HR rejects a loan the manager approved", async () => {
    const id = await atHr("/loan", { employeeId: r.ids.Carl, loanType: "EMI Loan", loanAmount: 300, numberOfInstallments: 3, appliedVia: "employee", reason: "Home" });
    await open(`loans/details/${id}`);
    await tap("Reject Loan");
    // At the HR step the reason is typed in the page, next to a tick and a cross.
    await page.js(`(() => { const box = [...document.querySelectorAll('input')].filter(__visible).pop(); __type(box, 'Not now'); })()`);
    await page.js(`[...document.querySelectorAll('button')].filter((b) => __visible(b) && b.classList.contains('bg-rose-500')).pop().click()`);
    await page.settle(1200);
    assert.equal((await get(`/loan/${id}`)).status, "Rejected", await why());
  });

  it("HR rejects an expense the manager approved", async () => {
    const id = await atHr("/expense", { employeeId: r.ids.Anna, expenseType: "office_supplies", expenseDate: day(20), amount: 41, appliedVia: "employee" });
    await open(`expenses/details/${id}`);
    await tap("Reject");
    await confirm();
    assert.equal((await get(`/expense/${id}`)).approvalStatus, "Rejected", await why());
  });

  it("HR rejects an employee request the manager approved", async () => {
    const id = await atHr("/employee-request", { type: "helpdesk", employeeId: r.ids.Anna, details: { reason: "Desk" }, appliedVia: "employee" });
    await open(`requests/details/${id}`);
    await page.js(`__type(document.querySelector('textarea'), 'Not needed now')`);
    await tap("Reject");
    assert.equal((await get(`/employee-request/${id}`)).status, "Rejected", await why());
  });

  it("HR rejects an attendance request the manager approved", async () => {
    const id = await atHr("/attendance-request", { employeeId: r.ids.Carl, date: day(2), checkIn: "09:00", checkOut: "17:00", reason: "Forgot" });
    const state = async () => (await rows("/attendance-request?limit=50")).find((x) => x.id === id)?.status;
    assert.match(await state(), /pending hr/i);
    await open("attendance/requests");
    await tap("Reject", "Carl");
    await page.js(`__type([...document.querySelectorAll('textarea')].filter(__visible).pop(), 'Not correct')`);
    await confirm();
    assert.match(String(await state()), /reject/i, await why());
  });

  it("edits a salary", async () => {
    // Sami's record has everything the earlier steps insist on.
    const who = app.employees[1];
    const all = async () => JSON.stringify(await get(`/salary/employee/${who}`));
    await open(`employees/edit/${who}#salary`);
    // Salary is the fourth step of the employee form.
    for (let step = 0; step < 3; step++) await page.submit();
    await page.type("basic_salary", "4321");
    for (let i = 0; i < 4 && !(await all()).includes("4321"); i++) {
      await page.submit();
      await answer();
    }
    assert.match(await all(), /"basic_salary":4321/, await why());
  });

  it("edits a special payment type", async () => {
    const value = async () => (await rows("/special-payment-type?limit=50")).find((t) => t.name === "Bonus")?.amountValue;
    await open("special-payments/types");
    // The pencil has no words on it.
    await page.js(`(() => { const n = [...document.querySelectorAll('h3,h4,p,span')].find((e) => __visible(e) && e.innerText.trim() === 'Bonus'); let c = n; while (c && !c.querySelector('button')) c = c.parentElement; c.querySelector('button').click(); })()`);
    await page.settle(700);
    await page.type("amountValue", "135");
    await page.submit();
    assert.equal(await value(), 135, await why());
  });

  it("edits an appraisal", async () => {
    const made = await app.ok("POST", "/performance", { employeeId: r.ids.Anna, reviewerId: app.employees[0], year: new Date().getFullYear(), cycle: "Annual", kpis: [{ category: "Quality", goal: "Fewer mistakes", targetScore: 5, weight: 100 }] });
    await open(`performance/detail/${made.id}`);
    await tap("Edit");
    await page.js(`__type([...document.querySelectorAll('input,textarea')].find((e) => __visible(e) && e.value === 'Fewer mistakes'), 'No late files')`);
    await page.submit();
    assert.match(JSON.stringify(await get(`/performance/${made.id}`)), /No late files/, await why());
  });
});
