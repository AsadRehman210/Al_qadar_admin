/**
 * Frontend wiring checks for supplier opening balance (admin + merchant).
 * Run from repo root or admin folder:
 *   node D:/start/admin/scripts/test-supplier-opening-balance-fe.js
 */
const fs = require("fs");
const path = require("path");

const roots = [
  path.resolve(__dirname, ".."),
  path.resolve(__dirname, "../../merchant"),
];

const checks = [
  {
    name: "TC1: Add form has openingBalance field + lock UI",
    file: "src/pages/Suppliers/AddSupplier/SupplierForm.jsx",
    mustInclude: ["name=\"openingBalance\"", "openingBalanceLocked", "opening_balance_hint"],
  },
  {
    name: "TC2: Submit normalizes OB / strips when locked",
    file: "src/pages/Suppliers/AddSupplier/index.jsx",
    mustInclude: [
      "existing?.openingBalanceLocked",
      "delete payload.openingBalance",
      "Number(data.openingBalance)",
    ],
  },
  {
    name: "TC3: Detail Debit/Credit + Ledger show opening balance",
    files: [
      "src/pages/Suppliers/SupplierDetail/DebitCreditBalanceTab.jsx",
      "src/pages/Suppliers/SupplierDetail/LedgerTab.jsx",
    ],
    mustIncludeAnyPerFile: ["openingBalance", "opening_balance", "ledger_opening_balance"],
  },
];

let failed = 0;

for (const root of roots) {
  const label = path.basename(root);
  console.log(`\n=== ${label} ===`);
  for (const c of checks) {
    const files = c.files || [c.file];
    try {
      for (const rel of files) {
        const full = path.join(root, rel);
        if (!fs.existsSync(full)) throw new Error(`missing file ${rel}`);
        const text = fs.readFileSync(full, "utf8");
        if (c.mustInclude) {
          for (const needle of c.mustInclude) {
            if (!text.includes(needle)) throw new Error(`${rel} missing: ${needle}`);
          }
        }
        if (c.mustIncludeAnyPerFile) {
          const ok = c.mustIncludeAnyPerFile.some((n) => text.includes(n));
          if (!ok) throw new Error(`${rel} missing opening-balance markers`);
        }
      }
      // i18n hints
      if (c.name.startsWith("TC1")) {
        for (const loc of ["en", "ar"]) {
          const j = JSON.parse(
            fs.readFileSync(path.join(root, `src/global/i18n/locales/${loc}/suppliers.json`), "utf8")
          );
          if (!j.opening_balance_hint || !j.opening_balance_locked_hint) {
            throw new Error(`suppliers.json (${loc}) missing OB hints`);
          }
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
console.log(`\nAll frontend opening-balance checks passed.`);
