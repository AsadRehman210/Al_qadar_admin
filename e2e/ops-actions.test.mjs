// Every action button in Operations and Finance: press it on screen, answer its
// dialog, then ask the server whether the record really changed.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { IS_MERCHANT, startPortal } from "./harness.mjs";
import { seedOps } from "./ops-seed.mjs";

describe("Operations and Finance actions", { concurrency: false }, () => {
  let app;
  let page;
  let d;
  before(async () => {
    app = await startPortal();
    page = app.page;
    d = await seedOps(app);
  });
  after(async () => {
    await app?.stop();
  });

  const today = () => new Date().toISOString().slice(0, 10);
  const get = (url) => app.ok("GET", url);
  let from = 0;
  const open = async (route) => {
    await app.open(route);
    await page.settle(500);
    page.problems.length = 0;
    from = page.calls.length;
  };
  const press = async (label) => assert.ok(await page.click(label), `no "${label}" button; there are: ${await page.buttons()}`);
  const reason = async (text = "Entered by mistake") => {
    assert.ok(await page.js(`(() => { const box = document.querySelector('[role=dialog] textarea'); if (!box) return false; __type(box, ${JSON.stringify(text)}); return true; })()`), "no reason dialog opened");
    await page.settle(300);
    await page.js(`[...document.querySelectorAll('[role=dialog] button')].pop().click()`);
    await page.settle(1200);
  };
  // The app's "are you sure?" dialog.
  const answer = async (label) => {
    const done = await page.js(`(() => { const b = [...document.querySelectorAll('[role=dialog] button')].find((x) => x.innerText.trim() === '${label}'); if (!b) return false; b.click(); return true; })()`);
    assert.ok(done, `no "${label}" in a dialog; there are: ${await page.buttons()}`);
    await page.settle(1500);
  };
  // A status change: choose it, then press the tick.
  const tick = async () => {
    await page.js(`document.querySelector('main button.bg-teal-500 svg, button.h-9.bg-teal-500').closest('button').click()`);
    await page.settle(1200);
  };
  // Nothing may have been refused, and the screen must not have crashed.
  const clean = () => {
    const refused = page.calls.slice(from).filter((c) => !c.success && !/No Record Found|already settled up to|already closed up to/i.test(c.message || "")).map((c) => `${c.request} → ${c.message}`);
    assert.deepEqual(refused, []);
    assert.deepEqual(page.problems, []);
  };

  it("approves a credit note, then applies it", async () => {
    const id = d.creditNotes.at(-1);
    await open(`credit-notes/detail/${id}`);
    await press("Approve");
    await tick();
    assert.equal((await get(`/sales/credit-note/${id}`)).status, "Approved");
    await press("Update status");
    await tick();
    assert.equal((await get(`/sales/credit-note/${id}`)).status, "Applied");
    clean();
  });

  it("approves a debit note", async () => {
    const id = d.debitNotes.at(-1);
    await open(`debit-notes/detail/${id}`);
    await press("Approve");
    await tick();
    assert.equal((await get(`/purchase/debit-note/${id}`)).status, "Approved");
    clean();
  });

  it("converts a quotation into a sale invoice form", async () => {
    await open(`quotation/detail/${d.quotations[0]}`);
    await press("Convert to Sale Invoice");
    await press("Continue to Sale Invoice");
    await page.settle(1500);
    assert.match(await page.js("location.pathname"), /sales\/add/);
    // The quotation carries no delivery date; the form asks for one.
    await page.type("deliveryDate", today());
    await page.submit();
    await page.confirm();
    await page.settle(1500);
    assert.equal((await get(`/sales/quotation/${d.quotations[0]}`)).status, "Converted");
    clean();
  });

  it("approves a stock transfer and deletes a pending one", async () => {
    const [keep, drop] = [d.transfers.at(-1), d.transfers.at(-2)];
    await open(`warehouse_transfers/detail/${keep}`);
    await press("Approve");
    await page.confirm();
    assert.equal((await get(`/warehouse/stock-transfer/${keep}`)).status, "Completed");
    clean();
    await open(`warehouse_transfers/detail/${drop}`);
    await press("Delete");
    await page.confirm();
    const rows = await get("/warehouse/stock-transfer?limit=100");
    assert.ok(!rows.some((r) => r.id === drop), "the transfer is still listed");
    clean();
  });

  it("reverses a stock issue and puts the stock back", async () => {
    const id = d.issues[0];
    const onHand = async () => (await get(`/inventory/stock-batch?variantId=${d.variants[0]}&warehouseId=${d.warehouses[0]}`)).reduce((s, b) => s + b.remainingQty, 0);
    const before = await onHand();
    await open(`warehouse_issues/detail/${id}`);
    await press("Reverse Issue");
    await page.confirm();
    await reason();
    assert.equal(await onHand(), before + 1);
    clean();
  });

  it("completes a production order", async () => {
    const made = await app.ok("POST", "/inventory/production", { outputVariantId: d.variants[1], completedDate: new Date().toISOString().slice(0, 10), status: "Draft", rawLines: [{ variantId: d.variants[3], warehouseId: d.warehouses[0], quantity: 1 }], outputLines: [{ warehouseId: d.warehouses[0], quantity: 1 }] });
    await open(`inventory/production/detail/${made.id}`);
    await press("Complete order");
    await page.confirm();
    assert.equal((await get(`/inventory/production/${made.id}`)).status, "Completed");
    clean();
  });

  it("posts an asset purchase", async () => {
    const id = d.assetPurchases[0];
    await open(`assets/purchases/detail/${id}`);
    await press("Post purchase");
    await page.confirm();
    assert.equal((await get(`/asset-purchase/${id}`)).status, "Posted");
    clean();
  });

  it("voids an asset", async () => {
    const id = d.assets[0];
    await open(`assets/detail/${id}`);
    await press("Void");
    await reason();
    assert.match((await get(`/asset/${id}`)).status, /void/i);
    clean();
  });

  for (const [what, route, url] of [
    ["an expense", "finance/expenses", "/finance/business-expense?limit=100"],
    ["an income entry", "finance/income", "/finance/income-entry?limit=100"],
  ]) {
    it(`voids ${what} from the list`, async () => {
      await open(route);
      await press("Void");
      await reason();
      assert.equal((await get(url)).filter((r) => r.status === "Voided").length, 1);
      clean();
    });
  }

  it("settles the VAT owed", async () => {
    const sale = await app.ok("POST", "/sales/sale-invoice", { customerId: d.customers[1], warehouseId: d.warehouses[0], deliveryDate: today(), taxPercent: 15, products: [{ variantId: d.variants[4], qty: 1, price: 100000 }] });
    await app.ok("PATCH", `/sales/sale-invoice/${sale.id}/delivery-status`, { status: "Delivered" });
    await open("finance/tax-payment");
    // It offers last month; these sales are from this one.
    await page.js(`(() => { const box = [...document.querySelectorAll('input[type=date]')][2]; __type(box, '${today()}'); })()`);
    await page.settle(1200);
    // The bank must be chosen; the app then asks "are you sure?" in its own dialog.
    await page.js(`window.confirm = () => { window.__native = true; return true; }`);
    await page.js(`[...document.querySelectorAll('button')].find((x) => __visible(x) && x.innerText.includes('Choose the bank')).click()`);
    await page.settle(900);
    await page.js(`document.querySelector('[role=option]').click()`);
    await page.settle(400);
    await press("Post settlement");
    await answer("Cancel");
    assert.equal((await app.ok("GET", "/finance/vat-settlement?limit=5").catch(() => [])).length, 0, "Cancel must record nothing");
    await press("Post settlement");
    await answer("Confirm");
    assert.ok((await get("/finance/vat-settlement")).length, "no settlement was recorded");
    assert.equal(await page.js(`window.__native || false`), false, "the browser's own popup was used");
    clean();
  });

  it("closes last year and reopens it through the app's dialogs", async () => {
    const year = Number(today().slice(0, 4)) - 1;
    const cash = d.cash.id;
    const entry = () => app.ok("POST", `/finance/bank-account/${cash}/entry`, { date: `${year}-06-15`, type: "capital_in", amount: 5 });
    await app.ok("POST", `/finance/bank-account/${cash}/entry`, { date: `${year}-06-10`, type: "interest_received", amount: 40 });
    await open("finance/reports");
    await press("Balance Sheet");
    await page.js(`(() => { const lock = [...document.querySelectorAll('input[type=checkbox]')].find((e) => /lock/i.test(e.closest('label')?.innerText || '')); if (lock && !lock.checked) lock.click(); })()`);
    await page.settle(1200);
    await press("Close the year");
    await answer("Confirm");
    await assert.rejects(entry, /closed/i, "the closed year must refuse entries");
    await press("Reopen");
    await reason("Correcting the year");
    await entry();
    clean();
  });

  it("starts a bank reconciliation", async () => {
    const bank = (await get("/finance/bank-account")).find((a) => a.name === "Bank - Main") || (await get("/finance/bank-account")).find((a) => a.type === "Bank" && !a.name.startsWith("Zed"));
    await app.ok("POST", "/finance/bank-statement-line", { bankAccountId: bank.id, date: new Date().toISOString().slice(0, 10), amount: 7, description: "Zed Line on the bank" });
    await open("finance/bank-reconciliation");
    await page.js(`(() => { const box = [...document.querySelectorAll('input[type=number],input[inputmode=decimal]')].find((e) => __visible(e)); __type(box, '0'); })()`);
    await press("Start session");
    await page.settle(1200);
    clean();
    assert.ok(await page.js(`document.body.innerText.includes('Zed Line')`), "no statement lines to match");
  });

  it("saves the add forms of Finance", async () => {
    await open("finance/expenses/add");
    await page.type("category", "Courier by screen");
    await page.type("amount", "12.50");
    for (let i = 0; i < 2; i++) {
      await page.js(`[...document.querySelectorAll('button')].find((x) => __visible(x) && x.innerText.trim() === 'Select Here')?.click()`);
      await page.settle(900);
      await page.js(`document.querySelector('[role=option]')?.click()`);
      await page.settle(400);
    }
    await page.submit();
    await page.settle(1200);
    const rows = await get("/finance/business-expense?limit=100&search=Courier");
    assert.equal(rows[0]?.amount, 12.5);
    clean();
  });

  it("asks before a payment shortens a merchant's access, on top of the payment form", { skip: IS_MERCHANT }, async () => {
    const nextYear = Number(today().slice(0, 4)) + 1;
    const merchant = await app.ok("POST", "/merchant", { name: "Zed Shop", companyName: "Zed Shop", email: "zed-shop@autotest.local", password: `Aa1!${Date.now()}zz`, portalExpiryDate: `${nextYear}-12-31` });
    const paid = async () => (await app.ok("GET", `/merchant/${merchant.id}`)).portalExpiryDate.slice(0, 10);
    await open(`merchant-management/detail/${merchant.id}`);
    await page.js(`[...document.querySelectorAll('[role=tab]')].find((x) => /payment/i.test(x.innerText))?.click()`);
    await page.settle(900);
    await press("Record Payment");
    const soon = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10);
    await page.js(`(() => {
      const form = [...document.querySelectorAll('form')].pop();
      __type(form.querySelector('input[type=number], input[inputmode=decimal]'), '100');
      const dates = [...form.querySelectorAll('input.custom-date-input, input[type=date]')].filter(__visible);
      __type(dates[1], __shown(dates[1], '${soon}'));
      [...form.querySelectorAll('button[type=button]')].find((b) => b.getAttribute('aria-haspopup') !== null || /select/i.test(b.innerText)).click();
    })()`);
    await page.settle(700);
    await page.js(`document.querySelector('[role=option]').click()`);
    await page.settle(500);
    await page.submit();
    assert.equal(await paid(), `${nextYear}-12-31`, "nothing may be saved before the answer");
    await answer("Confirm");
    assert.equal(await paid(), soon, await page.toasts());
    clean();
  });
});
