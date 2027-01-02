// Twelve of everything HR lists, so every list has a second page to go to.
export const N = 14;
const nn = (i) => String(i + 1).padStart(2, "0");
const letter = (i) => "ABCDEFGHIJKLMN"[i];

export const seedLists = async (app) => {
  const problems = [];
  const post = async (url, body) => app.ok("POST", url, body).catch((e) => { problems.push(e.message.slice(0, 160)); return null; });
  const [boss] = app.employees;
  const year = new Date().getFullYear();
  const staff = [];
  for (let i = 0; i < N; i++) {
    await post("/department", { name: `Zed Dept ${letter(i)}`, departmentCode: `Z${nn(i)}`, status: i % 3 ? "Active" : "Inactive" });
    await post("/designation", { level: "Staff", grade: "G-1", title: `Zed Title ${letter(i)}`, code: `T${nn(i)}`, departmentId: app.department.id });
    const e = await post("/employee", {
      first_name: `Zed${letter(i)}`, last_name: "Worker", departmentId: app.department.id, designationId: app.designation.id,
      joining_date: "2025-01-01", managerEmployeeId: boss, status: "active", gender: "male",
      national_id: `12345678${nn(i)}`, national_id_expiry: new Date(Date.now() + (10 + i) * 86400000).toISOString().slice(0, 10),
    });
    if (e) staff.push(e.id);
    await post("/holiday", { name: `Zed Holiday ${letter(i)}`, date: `${year + 1}-03-${nn(i)}` });
    await post("/announcement", { title: `Zed News ${letter(i)}`, body: "Closed early", category: "Event" });
    await post("/onboarding-template", { label: `Zed task ${letter(i)}` });
  }
  const type = await post("/leave-type", { name: "Zed Leave A", daysPerYear: 20 });
  for (let i = 1; i < N; i++) await post("/leave-type", { name: `Zed Leave ${letter(i)}`, daysPerYear: 10 });
  const bonus = await post("/special-payment-type", { name: "Zed Bonus", amountMode: "fixed", amountValue: 100, taxMode: "none" });
  for (const [i, employeeId] of staff.entries()) {
    await post("/salary", { employeeId, basic_salary: 2000 + i, effective_from: "2025-01-01" });
    for (const appliedVia of ["employee"]) {
      await post("/leave", { employeeId, leaveTypeId: type?.id, fromDate: `${year + 1}-04-05`, toDate: `${year + 1}-04-05`, reason: "Family", appliedVia });
      await post("/employee-request", { type: "helpdesk", employeeId, details: { reason: `Zed laptop ${letter(i)}` }, appliedVia });
    }
    await post("/loan", { employeeId, loanType: "EMI Loan", loanAmount: 1000 + i, numberOfInstallments: 10, appliedVia: "hr", reason: "Home" });
    await post("/expense", { employeeId, expenseType: "office_supplies", expenseDate: "2026-01-15", amount: 10 + i, appliedVia: "hr" });
    await post("/performance", { employeeId, reviewerId: boss, year, cycle: "Annual", kpis: [{ category: "Quality", goal: "Fewer mistakes", targetScore: 5, weight: 100 }] });
    await post("/recruitment/job", { description: "Keeps records", requirements: "Careful", departmentId: app.department.id, designationId: app.designation.id, openings: 1, deadline: `${year + 1}-03-01` });
    await post("/special-payment", { title: `Zed Gift ${letter(i)}`, typeId: bonus?.id, target: "individual", employeeId });
    await post("/onboarding", { employeeId });
    await post("/attendance", { employeeId, date: new Date(Date.now() - 86400000).toISOString().slice(0, 10), status: "Present", checkIn: "09:00", checkOut: "17:00" });
  }
  await post("/pf-policy", { employeeRate: 5, employerRate: 5 });
  for (const [i, employeeId] of staff.entries()) {
    await post("/salary", { employeeId, basic_salary: 4000 + i, pf_percentage: 5, effective_from: "2025-02-01" });
    await post("/pf-contribution", { employeeId, month: "2025-03" });
    const leave = await post("/leave", { employeeId, leaveTypeId: type?.id, fromDate: `${year + 1}-05-10`, toDate: `${year + 1}-05-10`, reason: "Family", appliedVia: "employee" });
    const request = await post("/employee-request", { type: "helpdesk", employeeId, details: { reason: `Zed screen ${letter(i)}` }, appliedVia: "employee" });
    for (const url of [leave && `/leave/${leave.id}`, request && `/employee-request/${request.id}`].filter(Boolean)) {
      await app.ok("PATCH", `${url}/manager-approve`, {}).catch((e) => problems.push(e.message.slice(0, 160)));
    }
  }
  for (let m = 0; m < N; m++) await post("/payroll-run", { month: m < 12 ? `2025-${nn(m)}` : `2026-${nn(m - 12)}`, employeeIds: [boss] });
  // Last: leaving people drop out of the "active" pickers.
  for (const employeeId of staff) await post("/offboarding", { employeeId, exitType: "Resignation", reason: "Leaving", noticePeriodDays: 30, lastWorkingDay: new Date(Date.now() + 300 * 86400000).toISOString().slice(0, 10) });
  return { staff, problems };
};
