// What each HR field must refuse and accept (hr-add-field-validations.xlsx,
// with the server's own limits where they are tighter).
const x = (n) => "x".repeat(n);
const PAST = "2000-01-01";
const FUTURE = "2999-01-01";

const nameRule = (max) => ({ bad: ["", "a", x(max + 1)], good: ["Anne-Marie", "محمد"] });

export const FORMS = {
  "departments/add": {
    departmentCode: { bad: ["", "a", "a b!", x(21)], good: ["HR-001"] },
    name: { bad: ["", "a", x(101)], good: ["Grade 2 Sales", "Men's Wear"] },
    location: { bad: ["a", x(101)], good: ["Floor 2"] },
    establishedDate: { bad: [FUTURE], good: ["2020-01-01"] },
    description: { bad: [x(1001)], good: ["Handles sales."] },
  },
  "designations/add": {
    code: { bad: ["", "a", "a b!"], good: ["CSH-2"] },
    title: { bad: ["", "a", x(101)], good: ["Grade 2 Clerk"] },
    shortName: { bad: [x(21)], good: ["G2"] },
    minSalary: { bad: ["abc"], good: ["1000.50"] },
  },
  "employees/add": {
    first_name: nameRule(100),
    last_name: nameRule(100),
    email: { bad: ["", "abc", "a@b"], good: ["a.b@example.com"] },
    address: { bad: ["", "abc", x(256)], good: ["House 5 Street 2"] },
    national_id: { bad: ["", "abc", "123"], good: ["1234567890"] },
    national_id_expiry: { bad: [PAST], good: [FUTURE] },
    dob: { bad: [FUTURE, "1900-01-01"], good: ["1995-05-05"] },
  },
  "attendance/add": {
    date: { bad: ["", FUTURE], good: ["2026-01-12"] },
    notes: { bad: [x(501)], good: ["On site"] },
  },
  "leave-management/add": {
    reason: { bad: ["", "ab", x(1001)], good: ["Family event"] },
    handoverTo: { bad: [x(151)], good: ["Ali Khan"] },
    emergencyContact: { bad: ["abc"], good: ["+966500000001"] },
  },
  "loans/add": {
    loanAmount: { bad: ["", "0"], good: ["1000"] },
    numberOfInstallments: { bad: ["", "0", "61"], good: ["12"] },
    notes: { bad: [x(501)], good: ["For rent"] },
    guarantorName: { bad: ["a", "Bob2"], good: ["Ali Khan"] },
    guarantorContact: { bad: ["abc"], good: ["+966500000001"] },
    guarantorAddress: { bad: [x(201)], good: ["House 5 Street 2"] },
  },
  "expenses/add": {
    amount: { bad: ["", "0"], good: ["10.50"] },
    expenseDate: { bad: ["", FUTURE], good: ["2026-01-12"] },
    projectName: { bad: ["a", x(101)], good: ["Phase 2"] },
    description: { bad: [x(501)], good: ["Office paper"] },
  },
  "requests/add": {
    reason: { bad: ["ab", x(501)], good: ["Forgot to check in"] },
  },
  "offboarding/add": {
    noticePeriodDays: { bad: ["366"], good: ["30"] },
    reason: { bad: ["", "ab", x(501)], good: ["Moving abroad"] },
    notes: { bad: [x(501)], good: ["Handover done"] },
  },
  "performance/add": {
    period: { bad: [x(51)], good: ["Q1 2026"] },
    selfComment: { bad: [x(501)], good: ["Met the targets."] },
  },
  "recruitment/add": {
    openings: { bad: ["0", "101"], good: ["3"] },
    deadline: { bad: [PAST], good: [FUTURE] },
  },
  // Forms that open in a popup: `open` is the button that shows them.
  "holiday-calendar": {
    open: "Add Holiday",
    name: { bad: ["", "a", x(101)], good: ["Eid Holiday 2"] },
    date: { bad: [""], good: ["2027-03-23"] },
  },
  announcements: {
    open: "Post Announcement",
    title: { bad: ["", "a", x(151)], good: ["Office 2 closed"] },
    body: { bad: ["", x(2001)], good: ["The office closes early today."] },
  },
  "leave-management/leave-types": {
    open: "Add",
    name: { bad: ["", "a", x(101)], good: ["Study Leave 2"] },
    daysPerYear: { bad: ["", "367"], good: ["12"] },
    maxDaysAtOnce: { bad: ["367"], good: ["5"] },
  },
  "special-payments/types": {
    open: "Add Type",
    name: { bad: ["", "a", x(101)], good: ["Bonus 2"] },
    description: { bad: [x(501)], good: ["Yearly bonus."] },
    amountValue: { bad: ["", "0"], good: ["100"] },
  },
  // The employee wizard: `next` is how many times to press Next to get there.
  "employees/edit/{employee}#official": {
    next: 1,
    employeeCode: { bad: ["a b!", x(21)], good: ["EMP-900"] },
    work_location: { bad: ["a", x(101)], good: ["Head Office 2"] },
  },
  "employees/edit/{employee}#education": {
    next: 2,
    submit: "Add Education",
    "_draftEducation.degree_name": { bad: ["", "a", x(101)], good: ["BSc Computer Science"] },
    "_draftEducation.field_major": { bad: ["a", x(101)], good: ["Accounting"] },
    "_draftEducation.percentage_cgpa": { bad: [x(21)], good: ["85"] },
  },
  "employees/edit/{employee}#skills": {
    next: 2,
    submit: "Add Skill",
    "_draftSkill.skill_name": { bad: ["", "a", x(101)], good: ["Excel 365"] },
    "_draftSkill.years_experience": { bad: ["51"], good: ["3"] },
  },
  "employees/edit/{employee}#salary": {
    next: 3,
    basic_salary: { bad: ["", "0"], good: ["3500"] },
    hra: { bad: ["12345678901"], good: ["500"] },
    tax_percentage: { bad: ["101"], good: ["5"] },
    pf_percentage: { bad: ["101"], good: ["5"] },
    bank_name: { bad: ["a"], good: ["City Bank"] },
    account_no: { bad: ["123"], good: ["12345678901"] },
    salary_notes: { bad: [x(501)], good: ["Paid monthly."] },
  },
  "recruitment/detail/{job}": {
    open: ["Candidates", "Add Candidate"],
    name: { bad: ["", "a", x(151)], good: ["Ahmed Khan"] },
    email: { bad: ["", "nope"], good: ["ahmed@autotest.local"] },
    experience: { bad: [x(11)], good: ["3.5"] },
    currentCompany: { bad: [x(151)], good: ["Acme 2"] },
    notes: { bad: [x(501)], good: ["Good fit, call back."] },
  },
  "onboarding/templates": {
    open: "Add Task",
    label: { bad: ["", "a", x(101)], good: ["Laptop 2 handover"] },
  },
  "provident-fund/details/{employee}": {
    open: ["Withdrawals", "Request Withdrawal"],
    amount: { bad: ["", "0"], good: ["100"] },
    reason: { bad: [""], good: ["House repair"] },
  },
  "provident-fund/policy": {
    employeeRate: { bad: ["", "101"], good: ["5"] },
    employerRate: { bad: ["", "101"], good: ["5"] },
    employerContributionMultiplier: { bad: ["11"], good: ["1"] },
    minServiceMonths: { bad: ["601"], good: ["12"] },
    vestingYears: { bad: ["51"], good: ["5"] },
    interestRate: { bad: ["101"], good: ["6"] },
  },
};
