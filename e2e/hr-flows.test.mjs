// The everyday HR jobs done through the screens, checked against what the
// server stored.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";

describe("HR flows through the screens", { concurrency: false }, () => {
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
  const one = (path) => app.ok("GET", path);
  // Press a button on a detail page and answer the popup it opens.
  const act = async (route, label) => {
    await app.open(route);
    // Approving asks for a comment first.
    await page.js(`[...document.querySelectorAll('textarea')].filter(__visible).forEach((e) => __type(e, 'Checked'))`);
    assert.ok(await page.click(label), `no "${label}" button on ${route}: ${await page.buttons()}`);
    await page.confirm();
  };
  const fill = async (values) => {
    for (const [name, value] of Object.entries(values)) await page.type(name, value);
  };
  // Nothing may have crashed, and no call may have failed, during a step.
  const clean = async () => {
    const failed = page.calls.splice(0).filter((c) => !c.success && !/no record|not been set up|has been set up/i.test(c.message));
    assert.deepEqual(failed.map((c) => `${c.request}: ${c.message}`), []);
    assert.deepEqual(page.problems.splice(0), []);
  };

  it("adds a department", async () => {
    await app.open("departments/add");
    page.calls.length = 0;
    await fill({ departmentCode: "FIN-1", name: "Finance 2" });
    await page.submit();
    assert.ok((await rows("/department?search=Finance 2")).length === 1);
    await clean();
  });

  it("adds a holiday and an announcement from their popups", async () => {
    await app.open("holiday-calendar");
    await page.click("Add Holiday");
    await fill({ name: "Founding Day", date: "2027-02-22" });
    await page.click("Select Here");
    await page.js(`[...document.querySelectorAll('[role=option],li')].find((o) => __visible(o) && o.innerText.trim() === 'Public')?.click()`);
    await page.submit();
    assert.equal((await rows("/holiday?search=Founding")).length, 1, await page.toasts());

    await app.open("announcements");
    await page.click("Post Announcement");
    await fill({ title: "Office notice", body: "The office closes early today." });
    await page.submit();
    assert.equal((await rows("/announcement?search=Office notice")).length, 1);
    await clean();
  });

  it("takes a leave from the form to approval", async () => {
    await app.ok("POST", "/leave-type", { name: "Annual", daysPerYear: 20 });
    await app.open("leave-management/add");
    page.calls.length = 0;
    await page.choose("employeeId", "Sami");
    await page.choose("leaveTypeId", "Annual");
    await fill({ fromDate: "2027-03-08", toDate: "2027-03-09", reason: "Family event" });
    await page.submit();
    const [leave] = await rows(`/leave/employee/${sami}`);
    assert.ok(leave, `not saved: ${await page.toasts()}`);
    for (let step = 0; step < 2 && (await one(`/leave/${leave.id}`)).status !== "Approved"; step++) {
      await act(`leave-management/details/${leave.id}`, "Approve");
    }
    assert.equal((await one(`/leave/${leave.id}`)).status, "Approved");
    await clean();
  });

  it("takes a loan from the form to disbursement", async () => {
    await app.open("loans/add");
    page.calls.length = 0;
    await page.choose("employee_id", "Sami");
    await page.choose("loanPurpose", "");
    await fill({ loanAmount: "1200", numberOfInstallments: "12" });
    await page.submit();
    const [loan] = await rows(`/loan/employee/${sami}`);
    assert.ok(loan, `not saved: ${await page.toasts()}`);
    await act(`loans/details/${loan.id}`, "Approve");
    // the loan asks again with a tick button that has no text
    await page.js(`[...document.querySelectorAll('button.bg-emerald-500')].filter((b) => __visible(b) && !b.innerText.trim()).pop()?.click()`);
    await page.settle(900);
    assert.equal((await one(`/loan/${loan.id}`)).status, "Approved");
    await act(`loans/details/${loan.id}`, "Disburse");
    assert.equal((await one(`/loan/${loan.id}`)).status, "Ongoing");
    await clean();
  });

  it("records an expense and reimburses it", async () => {
    await app.open("expenses/add");
    page.calls.length = 0;
    await page.choose("employee_id", "Sami");
    await page.choose("expenseType", "Office");
    await fill({ expenseDate: "2026-01-12", amount: "45.50" });
    await page.submit();
    const [claim] = await rows(`/expense/employee/${sami}`);
    assert.ok(claim, `not saved: ${await page.toasts()}`);
    await act(`expenses/details/${claim.id}`, "Mark");
    assert.equal((await one(`/expense/${claim.id}`)).paymentStatus, "Reimbursed");
    await clean();
  });

  it("approves an employee's own request at both steps", async () => {
    const request = await app.ok("POST", "/employee-request", { type: "helpdesk", employeeId: sami, details: { reason: "New laptop" }, appliedVia: "employee" });
    page.calls.length = 0;
    await act(`requests/details/${request.id}`, "Approve");
    await act(`requests/details/${request.id}`, "Approve");
    assert.equal((await one(`/employee-request/${request.id}`)).status, "Approved");
    await clean();
  });

  it("takes a payroll run to paid", async () => {
    const month = new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 7);
    const run = await app.ok("POST", "/payroll-run", { month, employeeIds: app.employees });
    page.calls.length = 0;
    for (const [label, status] of [["Submit for Approval", "Pending Approval"], ["Approve", "Approved"], ["Process", "Processing"], ["Mark", "Paid"]]) {
      await app.open(`payroll-batch/details/${run.id}`);
      if (!(await page.click(label))) {
        assert.equal(status, "Processing", `no "${label}" button: ${await page.buttons()}`);
        continue;
      }
      await page.confirm();
      assert.equal((await one(`/payroll-run/${run.id}`)).status, status, await page.toasts());
    }
    await clean();
  });

  // The week is off on Friday and Saturday, so look back for working days.
  const workingDays = Array.from({ length: 20 }, (_, i) => new Date(Date.now() - (i + 1) * 86_400_000))
    .filter((d) => ![5, 6].includes(d.getUTCDay()))
    .map((d) => d.toISOString().slice(0, 10));
  const attendanceOn = async (date) => (await rows(`/attendance?employeeId=${sami}&startDate=${date}&endDate=${date}`))[0];

  it("marks one day of attendance, and refuses a second one", async () => {
    const date = workingDays[0];
    await app.open("attendance/add");
    page.calls.length = 0;
    await page.choose("employee_id", "Sami");
    await fill({ date, check_in: "09:40", check_out: "18:00" });
    await page.submit();
    const day = await attendanceOn(date);
    assert.ok(day, `not saved: ${await page.toasts()}`);
    assert.equal(day.checkIn, "09:40");
    assert.ok(day.lateMinutes > 0, `late minutes: ${day.lateMinutes}`);
    await clean();

    await app.open("attendance/add");
    await page.choose("employee_id", "Sami");
    await fill({ date, check_in: "08:00" });
    await page.submit();
    assert.match(await page.text(), /already marked/i);
    assert.equal((await attendanceOn(date)).checkIn, "09:40");
    page.calls.length = 0;
  });

  it("does not save a future day, or a check-out before the check-in", async () => {
    const date = workingDays[1];
    await app.open("attendance/add");
    await page.choose("employee_id", "Sami");
    await fill({ date, check_in: "18:00", check_out: "09:00" });
    await page.submit();
    assert.equal(await attendanceOn(date), undefined);
    assert.ok((await page.toasts()) || (await page.state("check_out"))?.error, "no reason shown");

    const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    await fill({ date: tomorrow, check_in: "09:00", check_out: "18:00" });
    await page.submit();
    assert.equal(await attendanceOn(tomorrow), undefined);
    page.calls.length = 0;
  });

  it("imports a CSV file from the import screen", async () => {
    const date = workingDays[2];
    const code = (await one(`/employee/${sami}`)).employeeCode;
    await app.open("attendance/import");
    page.calls.length = 0;
    await page.js(`(() => {
      const input = document.querySelector('input[type=file]');
      const files = new DataTransfer();
      files.items.add(new File([${JSON.stringify(`Employee ID,Date,Check In,Check Out\n${code},${date},09:00,18:00\n`)}], 'machine.csv', { type: 'text/csv' }));
      input.files = files.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await page.settle(1500);
    assert.ok(await page.click("Import"), `no import button: ${await page.buttons()}`);
    await page.confirm();
    assert.equal((await attendanceOn(date))?.checkOut, "18:00", await page.toasts());
    await clean();
  });
});
