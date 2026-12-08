/**
 * Frontend wiring for opening-balance pay/collect (admin + merchant).
 * Run: node scripts/test-opening-balance-payments-fe.cjs
 */
const fs = require("fs");
const path = require("path");

const roots = [
  path.resolve(__dirname, ".."),
  path.resolve(__dirname, "../../merchant"),
];

const checks = [
  {
    name: "TC1: Supplier Payment History can record opening payment",
    file: "src/pages/Suppliers/SupplierDetail/PaymentHistoryTab.jsx",
    mustInclude: ["addSupplierOpeningPayment", "remainingOpeningBalance", "record_opening_payment"],
  },
  {
    name: "TC2: Customer Payment History can collect opening balance",
    file: "src/pages/Customers/CustomerDetail/PaymentHistoryTab.jsx",
    mustInclude: ["addCustomerOpeningPayment", "remainingOpeningBalance", "record_opening_receipt"],
  },
  {
    name: "TC3: Redux thunks post opening-balance payments",
    files: ["src/store/slices/supplierSlice.jsx", "src/store/slices/salesCustomerSlice.jsx"],
    mustIncludeAny: [
      "opening-balance/payments",
      "addSupplierOpeningPayment",
      "addCustomerOpeningPayment",
    ],
  },
];

let failed = 0;

for (const root of roots) {
  const label = path.basename(root);
  console.log(`\n=== ${label} ===`);
  for (const c of checks) {
    const files = c.files || [c.file];
    try {
      const texts = files.map((rel) => {
        const full = path.join(root, rel);
        if (!fs.existsSync(full)) throw new Error(`missing file ${rel}`);
        return fs.readFileSync(full, "utf8");
      });
      if (c.mustInclude) {
        for (const needle of c.mustInclude) {
          if (!texts[0].includes(needle)) throw new Error(`${files[0]} missing: ${needle}`);
        }
      }
      if (c.mustIncludeAny) {
        const joined = texts.join("\n");
        for (const needle of c.mustIncludeAny) {
          if (!joined.includes(needle)) throw new Error(`missing across slices: ${needle}`);
        }
      }
      console.log(`PASS  ${c.name}`);
    } catch (err) {
      failed += 1;
      console.error(`FAIL  ${c.name}\n  ${err.message}`);
    }
  }
}

if (failed) {
  console.error(`\n${failed} frontend check(s) failed`);
  process.exit(1);
}
console.log(`\nAll frontend opening-payment checks passed.`);
