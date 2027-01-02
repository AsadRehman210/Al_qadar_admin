// One record at each stage an HR action starts from.
export const seedActions = async (app) => {
  const post = (url, body) => app.ok("POST", url, body);
  const patch = (url, body = {}) => app.ok("PATCH", url, body);
  const [boss] = app.employees;
  const year = new Date().getFullYear();
  const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const person = async (name) => {
    const e = await post("/employee", { first_name: name, last_name: "Worker", departmentId: app.department.id, designationId: app.designation.id, joining_date: "2025-01-01", managerEmployeeId: boss, status: "active" });
    await post("/salary", { employeeId: e.id, basic_salary: 3000, pf_percentage: 5, effective_from: "2025-01-01" });
    return e.id;
  };
  const ids = {};
  for (const n of ["Anna", "Ben", "Carl", "Dina", "Evan"]) ids[n] = await person(n);
  const type = await post("/leave-type", { name: "Spare", daysPerYear: 20 });
  const leave = (who, date) => post("/leave", { employeeId: ids[who], leaveTypeId: type.id, fromDate: date, toDate: date, reason: "Family", appliedVia: "employee" });
  const request = (who) => post("/employee-request", { type: "helpdesk", employeeId: ids[who], details: { reason: "Laptop" }, appliedVia: "employee" });
  await post("/pf-policy", { employeeRate: 5, employerRate: 5 });
  await post("/pf-contribution", { employeeId: ids.Anna, month: day(70).slice(0, 7) });
  const records = {
    leaveReject: await leave("Anna", `${year + 1}-03-08`),
    leaveCancel: await leave("Ben", `${year + 1}-03-09`),
    loanReject: await post("/loan", { employeeId: ids.Anna, loanType: "EMI Loan", loanAmount: 600, numberOfInstallments: 6, appliedVia: "employee", reason: "Home" }),
    loanRepay: await post("/loan", { employeeId: ids.Ben, loanType: "EMI Loan", loanAmount: 600, numberOfInstallments: 6, appliedVia: "hr", reason: "Home" }),
    expenseReject: await post("/expense", { employeeId: ids.Anna, expenseType: "office_supplies", expenseDate: day(20), amount: 40, appliedVia: "employee" }),
    requestReject: await request("Anna"),
    withdrawal: await post("/pf-withdrawal", { employeeId: ids.Anna, amount: 50, type: "Partial" }),
    job: await post("/recruitment/job", { description: "Keeps records", requirements: "Careful", departmentId: app.department.id, designationId: app.designation.id, openings: 2, deadline: `${year + 1}-03-01` }),
    appraisal: await post("/performance", { employeeId: ids.Carl, reviewerId: boss, year, cycle: "Annual", kpis: [{ category: "Quality", goal: "Fewer mistakes", targetScore: 5, weight: 100 }] }),
    exit: await post("/offboarding", { employeeId: ids.Dina, exitType: "Resignation", reason: "Leaving", noticePeriodDays: 0, lastWorkingDay: day(1) }),
    exitCancel: await post("/offboarding", { employeeId: ids.Evan, exitType: "Resignation", reason: "Leaving", noticePeriodDays: 30, lastWorkingDay: new Date(Date.now() + 300 * 86400000).toISOString().slice(0, 10) }),
    task: await post("/onboarding-template", { label: "Issue laptop" }),
    onboarding: await post("/onboarding", { employeeId: ids.Carl }),
    bonus: await post("/special-payment-type", { name: "Bonus", amountMode: "fixed", amountValue: 100, taxMode: "none" }),
    run: await post("/payroll-run", { month: day(40).slice(0, 7), employeeIds: [ids.Anna, ids.Ben] }),
    holiday: await post("/holiday", { name: "Old Day", date: `${year + 1}-06-06` }),
    announcement: await post("/announcement", { title: "Old News", body: "Closed", category: "Event" }),
    department: await post("/department", { name: "Spare Dept", departmentCode: "SPR" }),
    attendance: await post("/attendance", { employeeId: ids.Ben, date: day(3), status: "Present", checkIn: "09:00", checkOut: "17:00" }),
  };
  records.designation = await post("/designation", { level: "Staff", grade: "G-1", title: "Spare Title", code: "SPT", departmentId: app.department.id });
  await patch(`/loan/${records.loanRepay.id}/hr-approve`);
  await patch(`/loan/${records.loanRepay.id}/disburse`);
  records.special = await post("/special-payment", { title: "Spring bonus", typeId: records.bonus.id, target: "individual", employeeId: ids.Anna });
  return { ids, leaveType: type, ...records };
};
