// What each Operations and Finance field must refuse and accept, with the same
// limits the server enforces.
const x = (n) => "x".repeat(n);

const party = {
  // "" is not listed: Save stays off until a name is typed.
  name: { bad: ["a", x(101)], good: ["Anne-Marie Traders", "محمد"] },
  email: { bad: ["abc", "a@b"], good: ["a.b@example.com"] },
  address: { bad: [x(251)], good: ["House 5 Street 2"] },
  openingBalance: { bad: ["abc", "-5"], good: ["1000.50"] },
};

export const OPS_FORMS = {
  "customers/add": party,
  "suppliers/add": party,
  "inventory/categories/add": {
    name: { bad: ["", "a", x(101)], good: ["Cables 2"] },
    description: { bad: [x(501)], good: ["All cables."] },
  },
  "inventory/products/add": { productName: { bad: ["", "a", x(101)], good: ["Copper Wire 2"] } },
  "inventory/variants/add": {
    variantName: { bad: ["", "a", x(101)], good: ["Small 2"] },
    sku: { bad: ["", x(101)], good: ["AB-12"] },
    lowStockQty: { bad: ["-1", "abc"], good: ["5"] },
  },
  "warehouse/add": {
    name: { bad: ["", "a", x(101)], good: ["North Store 2"] },
    capacity: { bad: ["-1", "abc"], good: ["500"] },
    location: { bad: [x(101)], good: ["Block 2"] },
    description: { bad: [x(501)], good: ["Dry goods."] },
  },
  "assets-categories/add": {
    code: { bad: ["", x(21)], good: ["FUR2"] },
    name: { bad: ["", "a", x(101)], good: ["Furniture 2"] },
    description: { bad: [x(501)], good: ["Desks."] },
  },
  "assets/add": {
    name: { bad: ["", "a", x(101)], good: ["Drill 2"] },
    serialNumber: { bad: [x(101)], good: ["SN-2"] },
    location: { bad: [x(101)], good: ["Hall 2"] },
    purchaseCost: { bad: ["abc", "-1"], good: ["1000.50"] },
    notes: { bad: [x(501)], good: ["Good condition."] },
  },
  "finance/coa/add": {
    code: { bad: ["", x(51)], good: ["6999"] },
    name: { bad: ["", x(101)], good: ["Courier 2"] },
  },
  "finance/expenses/add": {
    category: { bad: ["", x(151)], good: ["Courier"] },
    amount: { bad: ["", "0", "abc"], good: ["10.50"] },
    description: { bad: [x(501)], good: ["Parcel"] },
  },
  "finance/income/add": {
    source: { bad: ["", x(151)], good: ["Scrap sale"] },
    amount: { bad: ["", "0", "abc"], good: ["10.50"] },
    description: { bad: [x(501)], good: ["Old boxes"] },
  },
  "finance/bank-cash/add": {
    name: { bad: ["", x(101)], good: ["Branch Bank 2"] },
    bankName: { bad: [x(101)], good: ["City Bank"] },
    accountNumber: { bad: [x(25)], good: ["PK36SCBL0000001123456702"] },
    openingBalance: { bad: ["abc"], good: ["100.50"] },
  },
  "finance/bank-cash/account/{cash}/entry/add": {
    amount: { bad: ["", "0", "abc"], good: ["10.50"] },
    description: { bad: [x(501)], good: ["Capital"] },
    reference: { bad: [x(101)], good: ["REF-2"] },
  },
};
