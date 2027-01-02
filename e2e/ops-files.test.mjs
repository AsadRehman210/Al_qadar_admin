// Real files through the screens: every import screen gets an uploaded spreadsheet,
// and every export / PDF button is pressed and the downloaded file is opened.
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { PORTAL, startPortal } from "./harness.mjs";
import { seedOps } from "./ops-seed.mjs";

const XLSX = createRequire(path.join(PORTAL, "package.json"))("xlsx");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe("Import uploads and exports", { concurrency: false }, () => {
  let app;
  let page;
  let d;
  const downloads = mkdtempSync(path.join(tmpdir(), "e2e-down-"));
  const uploads = mkdtempSync(path.join(tmpdir(), "e2e-up-"));

  before(async () => {
    app = await startPortal();
    page = app.page;
    d = await seedOps(app);
    const month = new Date(Date.now() - 31 * 86400000).toISOString().slice(0, 7);
    const run = await app.ok("POST", "/payroll-run", { month, employeeIds: app.employees });
    d.run = run.id || run[0]?.id;
    await page.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });
  });
  after(async () => {
    await app?.stop();
  });

  const open = async (route) => {
    await app.open(route);
    await page.settle(700);
    page.problems.length = 0;
  };
  const total = async (url) => {
    const res = await app.ok("GET", `${url}${url.includes("?") ? "&" : "?"}limit=1000`);
    return res.length;
  };

  // ---------- uploads ----------
  const sheet = (name, rows) => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
    const file = path.join(uploads, name);
    XLSX.writeFile(book, file);
    return file;
  };
  const upload = async (file) => {
    const reply = await page.send("Runtime.evaluate", { expression: "[...document.querySelectorAll('input[type=file]')].pop()" });
    assert.ok(reply.result?.result?.objectId, "no file input on the screen");
    await page.send("DOM.setFileInputFiles", { objectId: reply.result.result.objectId, files: [file] });
    await page.settle(1500);
  };
  const press = async (pattern) => {
    const label = await page.js(`(() => { const b = [...document.querySelectorAll('main button, button')].filter((x) => __visible(x) && !x.disabled && !x.closest('aside') && ${pattern}.test(x.innerText.trim())).pop(); if (!b) return null; b.click(); return b.innerText.trim(); })()`);
    assert.ok(label, `no button like ${pattern}; there are: ${await page.buttons()}`);
    await page.settle(1500);
  };
  const shown = () => page.js(`document.querySelector('main')?.innerText || document.body.innerText`);
  const junk = async (route) => {
    const file = path.join(uploads, "junk.xlsx");
    writeFileSync(file, Buffer.from([80, 75, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8]));
    await open(route);
    await upload(file);
    assert.deepEqual(page.problems, [], "a broken file must not crash the screen");
    assert.ok((await page.toasts()).length, "a broken file must say something");
  };

  it("imports products from an uploaded file", async () => {
    const before = await total("/inventory/product");
    await open("inventory/products/import");
    await upload(sheet("products.xlsx", [
      ["productName", "categoryCode", "status"],
      ["Upload Oldest", "Zed Category A", "Active"],
      ["Upload Newest", "zed category l", "Inactive"],
      ["", "Zed Category A", "Active"],
      ["Upload Nowhere", "No Such Category", "Active"],
    ]));
    const text = await shown();
    assert.match(text, /2 valid/i, text.slice(0, 600));
    assert.match(text, /2 row\(s\) need fixing/, text.slice(0, 600));
    await press(/import 2/i);
    assert.equal(await total("/inventory/product"), before + 2, await page.toasts());
    assert.deepEqual(page.problems, []);
  });

  it("refuses a product file with a name that already exists, and a broken file", async () => {
    const before = await total("/inventory/product");
    await open("inventory/products/import");
    await upload(sheet("dup.xlsx", [["productName", "categoryCode", "status"], ["Fresh Name", "Zed Category A", "Active"], ["Zed Product A", "Zed Category A", "Active"]]));
    await press(/import 2/i);
    assert.equal(await total("/inventory/product"), before, "nothing may be imported");
    assert.ok((await page.toasts()).length);
    await junk("inventory/products/import");
  });

  it("imports assets from an uploaded file", async () => {
    const before = await total("/asset");
    await open("assets/import");
    await upload(sheet("assets.csv", [
      ["name", "categoryCode", "serialNumber", "location", "purchaseDate", "purchaseCost", "currentValue"],
      ["Upload Lathe", "ZC0", "SN-1", "Hall", "2026-03-05", "500", "400"],
      ["Upload Press", "zc11", "SN-2", "Hall", "2026-03-05", "700", ""],
      ["", "ZC0", "", "", "", "10", ""],
      ["Upload Free", "ZC0", "", "", "", "0", "0"],
    ]));
    const text = await shown();
    assert.match(text, /2 valid/i, text.slice(0, 800));
    assert.match(text, /2 row\(s\) need fixing/, text.slice(0, 800));
    await press(/^import/i);
    await page.settle(2000);
    assert.equal(await total("/asset"), before + 2, await page.toasts());
    await junk("assets/import");
  });

  it("imports opening stock from an uploaded file, once", async () => {
    const onHand = async () => {
      const rows = await app.ok("GET", "/inventory/stock?search=ZSKU-K");
      return rows[0].totalQty;
    };
    const before = await onHand();
    const { code } = await app.ok("GET", `/warehouse/warehouse/${d.warehouses[0]}`);
    await open("inventory/stock/opening-import");
    await upload(sheet("stock.xlsx", [
      ["sku", "warehouseCode", "qty", "unitCost", "expiryDate", "supplierPhone"],
      ["ZSKU-K", code, 3, 40, "", ""],
      ["ZSKU-K", code, 0, 40, "", ""],
    ]));
    const text = await shown();
    assert.match(text, /1 valid/i, text.slice(0, 800));
    assert.match(text, /1 row\(s\) need fixing/, text.slice(0, 800));
    await press(/^import/i);
    assert.equal(await onHand(), before + 3, await page.toasts());
    await open("inventory/stock/opening-import");
    assert.equal(await page.js(`document.querySelectorAll('input[type=file]').length`), 0, "a second import must not be offered");
  });

  it("imports attendance punches from an uploaded file", async () => {
    const [employee] = app.employees;
    await app.ok("PUT", `/employee/${employee}`, { biometricId: "77" });
    const day = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    await open("attendance/import");
    await upload(sheet("punches.csv", [["Machine ID", "Date", "Time"], ["77", day, "09:00"], ["77", day, "17:00"], ["999", day, "09:00"]]));
    await press(/^(import|save)/i);
    await page.settle(2000);
    const rows = await app.ok("GET", `/attendance?limit=100`);
    assert.ok(rows.some((r) => (r.employeeId === employee || r.employee?.id === employee) && String(r.date).startsWith(day)), `${await page.toasts()} ${(await shown()).slice(0, 600)}`);
    await junk("attendance/import");
  });

  // ---------- downloads ----------
  const files = () => readdirSync(downloads).filter((f) => !f.endsWith(".crdownload") && !f.endsWith(".tmp"));
  const waitFile = async (known, ms = 20000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(300)) {
      const fresh = files().find((f) => !known.has(f));
      if (fresh && statSync(path.join(downloads, fresh)).size > 0) {
        await sleep(300);
        return fresh;
      }
    }
    return null;
  };
  const read = (file) => {
    const full = path.join(downloads, file);
    if (file.endsWith(".pdf")) {
      const bytes = readFileSync(full);
      return { pdf: bytes.subarray(0, 4).toString() === "%PDF", size: bytes.length };
    }
    const book = XLSX.read(readFileSync(full), { type: "buffer" });
    const rows = book.SheetNames.flatMap((n) => XLSX.utils.sheet_to_json(book.Sheets[n], { header: 1, defval: "" }));
    return { header: rows[0] || [], rows: rows.filter((r) => r.some((c) => c !== "")).length - 1, cells: rows.flat().map(String) };
  };
  const LIKE = "/export|download|excel|pdf|template|sample|print|payslip|slip/i";
  const exportButtons = (scope) => page.js(`[...document.querySelectorAll('${scope} button')].map((b, i) => [b, i]).filter(([b]) => __visible(b) && !b.disabled && !b.closest('aside') && ${LIKE}.test(b.innerText.trim() + ' ' + (b.title || ''))).map(([b, i]) => [i, b.innerText.trim() || b.title])`);
  // Presses one button and says what came out of it.
  const pressAndCatch = async (scope, index) => {
    for (const f of readdirSync(downloads)) rmSync(path.join(downloads, f), { force: true });
    const known = new Set();
    await page.js(`window.__printed = 0; window.print = () => { window.__printed++; }; window.open = () => ({ document: { write: (h) => { window.__printed++; window.__html = h; }, close() {} }, focus() {}, print() {}, close() {} });`);
    await page.js(`document.querySelectorAll('${scope} button')[${index}].click()`);
    await page.settle(900);
    if (await page.js(`window.__printed`)) return { printed: true };
    const file = await waitFile(known, 8000);
    return file ? { file, ...read(file) } : null;
  };

  const problems = [];
  const report = [];
  // Every export on a screen; a button that opens a preview is followed inside it.
  const sweep = async (route, label = route, prepare) => {
    const go = async () => {
      await open(route);
      if (prepare) await prepare();
    };
    await go();
    const buttons = await exportButtons("body");
    if (!buttons.length) {
      report.push(`${label}: no export button (${await page.buttons()})`);
      return;
    }
    for (const [index, text] of buttons) {
      await go();
      let got = await pressAndCatch("body", index);
      if (!got) {
        const inside = await exportButtons(".fixed.inset-0");
        if (inside.length) got = await pressAndCatch(".fixed.inset-0", inside.at(-1)[0]);
      }
      if (!got) problems.push(`${label}: "${text}" produced nothing ${await page.toasts()}`);
      else if (got.printed) report.push(`${label}: "${text}" → print`);
      else if (got.pdf !== undefined) {
        report.push(`${label}: "${text}" → ${got.file} ${Math.round(got.size / 1024)} KB`);
        if (!got.pdf || got.size < 5000) problems.push(`${label}: ${got.file} is not a real PDF`);
        if (got.size > 1024 * 1024) problems.push(`${label}: ${got.file} is too large to send (${Math.round(got.size / 1024)} KB)`);
      } else {
        report.push(`${label}: "${text}" → ${got.file} rows=${got.rows} [${got.header.join(", ")}]`);
        const bad = got.cells.find((c) => /undefined|\[object|NaN|null$|^[0-9a-f]{24}$|\d{4}-\d\d-\d\dT\d\d:/.test(c));
        if (bad) problems.push(`${label}: ${got.file} has a bad cell "${bad}"`);
        if (!got.header.length) problems.push(`${label}: ${got.file} has no header`);
      }
      if (page.problems.length) problems.push(`${label}: error ${page.problems[0].split("\n")[0]}`);
    }
  };

  it("downloads every Operations and Finance export", async (t) => {
    const routes = [
      "inventory/products", "inventory/products/import", "inventory/stock", "inventory/stock/opening-import", `inventory/stock/detail/${d.variants[0]}`,
      "assets", "assets/import", "assets/reports", `assets/detail/${d.assets[0]}`, `warehouse/detail/${d.warehouses[0]}`,
      "reports?tab=inventory", "reports?tab=pnl", "reports?tab=purchases", "reports?tab=aging", "reports?tab=expiry", "finance/reports",
      `sales/detail/${d.sales[0]}`, `quotation/detail/${d.quotations[0]}`, `purchases/detail/${d.purchases[0]}`,
      "employees", "attendance", "attendance/import", "leave-management", "reports?tab=hr", "reports?tab=payroll", `payroll-batch/details/${d.run}`, `payroll-batch/payslip/${d.run}/${app.employees[0]}`,
    ];
    for (const route of routes) await sweep(route, route.replace(/[0-9a-f]{24}/, ":id"));
    // The warehouse's export sits on its Stock tab.
    await sweep(`warehouse/detail/${d.warehouses[0]}`, "warehouse stock tab", async () => {
      await page.js(`[...document.querySelectorAll('[role=tab]')].find((x) => /^Stock/.test(x.innerText.trim()))?.click()`);
      await page.settle(700);
    });
    for (const line of report) t.diagnostic(line);
    assert.deepEqual(problems, []);
  });

  it("puts every record in a list export, not only the page on screen", async () => {
    const wrong = [];
    for (const [route, url] of [["inventory/products", "/inventory/product"], ["inventory/stock", "/inventory/stock"], ["assets", "/asset"]]) {
      await open(route);
      const [index] = (await exportButtons("body"))[0];
      const got = await pressAndCatch("body", index);
      const expected = await total(url);
      if (got?.rows !== expected) wrong.push(`${route}: exported ${got?.rows} of ${expected}`);
    }
    assert.deepEqual(wrong, []);
  });
});
