// Every Operations and Finance list: it opens, pages, searches and filters.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";
import { seedOps } from "./ops-seed.mjs";

const LISTS = [
  "customers", "suppliers", "sales", "quotation", "credit-notes", "purchases", "debit-notes",
  "inventory/categories", "inventory/products", "inventory/variants", "inventory/stock", "inventory/quarantine", "inventory/production",
  "warehouse", "warehouse_transfers", "warehouse_issues", "assets", "assets-categories", "assets/purchases",
  "finance/coa", "finance/ledger", "finance/journal", "finance/receivable", "finance/payable", "finance/expenses", "finance/income", "finance/bank-cash",
  "finance/recoverable-tax", "finance/collected-tax",
];

describe("Operations and Finance lists", { concurrency: false }, () => {
  let app;
  let page;
  before(async () => {
    app = await startPortal();
    page = app.page;
    await seedOps(app);
  });
  after(async () => {
    await app?.stop();
  });

  // Most lists are tables; these two are cards.
  const CARDS = {
    warehouse: `[...document.querySelectorAll('h3')].map((h) => h.parentElement)`,
    "finance/journal": `[...document.querySelectorAll('table')].map((t) => t.parentElement)`,
  };
  let route_ = "";
  const rows = () => page.js(`${CARDS[route_] || "[...document.querySelectorAll('tbody tr')].filter((r) => r.querySelectorAll('td').length > 1)"}.filter((r) => __visible(r)).map((r) => r.innerText.replace(/\\s+/g, ' ').trim())`);
  const pager = () => page.js(`(document.querySelector('.custom-pagination')?.innerText || '').split(/\\s+/).filter(Boolean)`);
  const turn = async (which) => {
    await page.js(`document.querySelector('.custom-pagination li.${which} a').click()`);
    await page.settle(700);
  };
  const SEARCH = `[...document.querySelectorAll('input')].find((e) => __visible(e) && !e.closest('aside') && !e.closest('header') && /search/i.test(e.placeholder))`;
  const search = async (text) => {
    await page.js(`__type(${SEARCH}, ${JSON.stringify(text)})`);
    await page.settle(1300);
  };
  const FILTERS = `[...document.querySelectorAll('button[aria-haspopup=listbox]')].filter((b) => __visible(b) && !b.closest('header') && !b.closest('aside') && !/^(\\d*|English|Arabic|Urdu)$/.test(b.innerText.trim()))`;
  const badCalls = (from) => page.calls.slice(from).filter((c) => !c.success && !/No Record Found/i.test(c.message || "")).map((c) => `${c.request} → ${c.message}`);

  for (const route of LISTS) {
    it(route, async (t) => {
      const found = [];
      route_ = route;
      page.problems.length = 0;
      const start = page.calls.length;
      await app.open(route);
      await page.settle(600);
      const first = await rows();
      assert.ok(first.length, "nothing is listed");
      const pages = await pager();
      if (pages.includes("2")) {
        await turn("next");
        const second = await rows();
        if (!second.length) found.push("page 2 is empty");
        else if (second.join("|") === first.join("|")) found.push("page 2 shows the same rows");
        await turn("previous");
        if ((await rows()).join("|") !== first.join("|")) found.push("going back does not show page 1 again");
      } else if (first.length >= 10) found.push(`${first.length} rows and no second page`);

      const hasSearch = await page.js(`!!${SEARCH}`);
      if (hasSearch) {
        // A word of the last row on the page is searched from page 2.
        const last = first[first.length - 1];
        // These screens search by SKU or document number, not by a name.
        const NAME = /Zed [A-Z][a-z]+ [A-L]\b/, SKU = /ZSKU-[A-L]\b/, NUMBER = /\b[A-Z]{2,4}(-\d{4})?-\d{3,}\b/;
        const by = { "inventory/variants": [SKU], "inventory/stock": [SKU], "assets/purchases": [NUMBER] }[route] || [NAME, SKU, NUMBER];
        const word = by.map((p) => last.match(p)?.[0]).find(Boolean);
        if (word) {
          if ((await pager()).includes("2")) await turn("next");
          await search(word);
          const hits = await rows();
          if (!hits.some((r) => r.includes(word))) found.push(`searching "${word}" from page 2 shows ${hits.length} rows without it`);
          else if (hits.some((r) => !r.includes(word))) found.push(`searching "${word}" also shows other rows: ${hits.find((r) => !r.includes(word)).slice(0, 80)}`);
        }
        await search("qqzzxx");
        const none = await rows();
        if (none.length) found.push(`a search for nonsense still shows ${none[0].slice(0, 60)}`);
        if ((await pager()).includes("2")) found.push("a search for nonsense still offers page 2");
        await search("");
        if (!(await rows()).length) found.push("clearing the search shows nothing");
      }

      const count = await page.js(`${FILTERS}.length`);
      const names = [];
      for (let f = 0; f < count; f++) {
        let options = [];
        for (let o = 0; o === 0 || o < Math.min(options.length, 8); o++) {
          await app.open(route);
          await page.settle(300);
          if ((await pager()).includes("2")) await turn("next");
          await page.js(`${FILTERS}[${f}]?.click()`);
          await page.settle(600);
          options = await page.js(`[...document.querySelectorAll('[role=option]')].map((x) => x.innerText.trim())`);
          if (o === 0) names.push(options.slice(0, 8).join("/"));
          if (!options.length) break;
          await page.js(`document.querySelectorAll('[role=option]')[${o}]?.click()`);
          await page.settle(900);
          const shown = await rows();
          if (!shown.length && (await pager()).includes("2")) found.push(`filter "${options[o]}" shows an empty page with page numbers`);
        }
      }
      found.push(...new Set(badCalls(start)));
      if (page.problems.length) found.push(`script error: ${page.problems[0].split("\n")[0]}`);
      t.diagnostic(`rows=${first.length} pages=${pages.join(" ")} search=${hasSearch} filters=${names.join(" || ") || "none"}`);
      assert.deepEqual(found, []);
    });
  }
});
