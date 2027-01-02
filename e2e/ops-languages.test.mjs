// Every Operations and Finance screen in Urdu and Arabic on a phone-sized window: it must open,
// read right to left, fit the width and show no English labels.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";
import { seedOps } from "./ops-seed.mjs";

// What the test data itself is written in, and things that are the same in any language.
const DATA = /\b(Sami|Bilal|Tester|Operations|Clerk|OPS|CLK|EMP|JOB|House|Street|Saudi|Annual|Family|trip|Laptop|Office|Admin|Owner|E2E|Company|Shop|autotest|local|English|SAR|PKR|AED|USD|PF|HR|HOD|ID|EMI|OT|CSV|XLSX|PDF|KPI|IBAN|IFSC|DD|MM|YYYY|AM|PM|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Checked|Ahmed|Khan|Good|MB|Word|JPEG|PNG|Excel|HRA|CFO|KPIs|Date|Time|dd|mm|yyyy|Counter|duty|Matric|SWIFT|BIC|GRN|QC|sqm|SKUs|SKU|productName|categoryCode|status|name|serialNumber|location|purchaseDate|purchaseCost|currentValue|Zed|Size|Client|Vendor|Store|Category|Product|Machine|Printer|Group|Account|Cost|Fee|Line|Hall|Road|pcs|SKU|ZSKU|INV|PO|QT|CN|DN|PRD|AP|JE|VAT|QR|Main|Cash|Bank|Hand|COGS)\b|\b[A-Z]{3,4}-\d+\b|(?<=\d)SAR|(?<![0-9a-f])(?=[a-f]*\d)[0-9a-f]{6}(?![0-9a-f])/g;

describe("Operations and Finance screens in Urdu and Arabic on a phone", { concurrency: false }, () => {
  let app;
  let saved = [];
  let page;
  const routes = [];
  before(async () => {
    app = await startPortal();
    page = app.page;
    const d = await seedOps(app);
    const account = d.cash.id;
    // Account names and journal memos are saved records, shown as they were written.
    const memos = (await app.ok("GET", "/finance/journal?limit=200")).map((j) => j.memo).filter(Boolean);
    saved = [...d.chart.map((a) => a.name), ...memos, "Stock Transfer —", "Stock Issue", "Purchase Invoice —", "Opening balance —", "Initial placement", "Super", "TSH-M-", "kg, box", "kg، box", "Stock Transfer", "Opening Stock", "Text", "sku, warehouseCode, qty, unitCost", "expiryDate, supplierPhone", "supplierPhone"].sort((x, y) => y.length - x.length);
    const details = [
      ["customers", d.customers[0], true], ["suppliers", d.suppliers[0], true], ["sales", d.sales[0], true], ["quotation", d.quotations[0], true],
      ["credit-notes", d.creditNotes[0], false], ["purchases", d.purchases[0], true], ["debit-notes", d.debitNotes[0], false],
      ["inventory/products", d.products[0], true], ["inventory/categories", d.categories[0], true], ["inventory/variants", d.variants[0], true],
      ["inventory/production", d.productions[0], true], ["warehouse", d.warehouses[0], true], ["warehouse_transfers", d.transfers[0], true],
      ["warehouse_issues", d.issues[0], false], ["assets", d.assets[0], true], ["assets/purchases", d.assetPurchases[0], true], ["assets-categories", d.assetCategories[0], true],
    ];
    for (const [base, id, editable] of details) {
      routes.push(base, `${base}/add`, `${base}/detail/${id}`);
      // Only a pending transfer can be edited; the first few are approved.
      if (editable) routes.push(`${base}/edit/${base === "warehouse_transfers" ? d.transfers.at(-1) : id}`);
    }
    routes.push(
      "inventory/products/import", "inventory/stock", "inventory/stock/opening-import", `inventory/stock/detail/${d.variants[0]}`, "inventory/quarantine",
      "assets/reports", "assets/import",
      "finance/coa", "finance/coa/add", `finance/coa/edit/${d.expenseAccount.id}`, "finance/ledger", "finance/journal", "finance/receivable", "finance/payable",
      "finance/expenses", "finance/expenses/add", "finance/income", "finance/income/add", "finance/bank-cash", "finance/bank-cash/add",
      `finance/bank-cash/edit/${d.accounts[0]}`, `finance/bank-cash/account/${account}`, `finance/bank-cash/account/${account}/entry/add`,
      "finance/reports", "finance/bank-reconciliation", "finance/recoverable-tax", "finance/collected-tax", "finance/tax-payment",
    );
    await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  });
  after(async () => {
    await app?.stop();
  });

  for (const lng of ["ur", "ar"]) {
    it(`${lng}: every screen fits and is translated`, async () => {
      await page.js(`localStorage.setItem('lng', '${lng}')`);
      const found = [];
      for (const route of routes) {
        const note = (problem) => found.push(`${route.replace(/[0-9a-f]{24}/g, ":id")}: ${problem}`);
        page.problems.length = 0;
        const from = page.calls.length;
        try {
          await app.open(route);
        } catch (err) {
          note(`did not open: ${err.message}`);
          continue;
        }
        await page.settle(400);
        const seen = await page.js(`(() => {
          const clipped = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true; return false; };
          const wide = [...document.querySelectorAll('body *')].filter((e) => {
            const r = e.getBoundingClientRect();
            if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('aside')) return false;
            return ((r.right > innerWidth + 2 && r.left < innerWidth - 2) || (r.left < -2 && r.right > 2)) && !clipped(e);
          });
          const outer = wide.filter((e) => !wide.includes(e.parentElement)).slice(0, 3).map((e) => e.tagName.toLowerCase() + ' "' + (e.innerText || '').trim().slice(0, 30).replace(/\\s+/g, ' ') + '"');
          const texts = document.body.innerText + '\\n' + [...document.querySelectorAll('input[placeholder],textarea[placeholder]')].filter((e) => e.getClientRects().length).map((e) => e.placeholder).join('\\n');
          // The "no records" message of a table must be wholly on screen.
          const cut = [...document.querySelectorAll('td[colspan] > div')].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -2 || r.right > innerWidth + 2); });
          return { dir: document.body.dir, outer, texts, cut };
        })()`);
        if (seen.dir !== "rtl") note("not right to left");
        if (seen.cut) note("the empty table message is cut off");
        if (seen.outer.length) note(`wider than the screen: ${seen.outer.join(" | ")}`);
        const english = [...new Set(seen.texts.split("\n").map((l) => saved.reduce((line, text) => line.split(text).join(""), l).replace(/\S+@\S+/g, "").replace(DATA, "").trim()).filter((l) => /[A-Za-z]{3,}/.test(l)))];
        if (english.length) note(`English: ${english.slice(0, 6).join(" | ")}`);
        const failed = page.calls.slice(from).filter((c) => !c.success && !/No Record Found|ریکارڈ|سجل/i.test(c.message || ""));
        if (failed.length) note(`request failed: ${failed[0].request} ${failed[0].message}`);
        if (page.problems.length) note(`error: ${page.problems[0].split("\n")[0]}`);
        if (process.env.E2E_SHOTS) {
          const shot = await page.send("Page.captureScreenshot", { format: "png" });
          writeFileSync(`${process.env.E2E_SHOTS}/${lng}-${route.replace(/\/[0-9a-f]{24}/g, "").replace(/\//g, "_")}.png`, Buffer.from(shot.result.data, "base64"));
        }
      }
      assert.deepEqual(found, []);
    });
  }
});
