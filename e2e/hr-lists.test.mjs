// Every HR list with a second page: paging, search and each filter option.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";
import { seedLists } from "./lists-seed.mjs";

const LISTS = [
  "departments", "designations", "employees", "holiday-calendar", "announcements", "leave-management",
  "leave-management/leave-types", "leave-management/manager-approvals", "leave-management/hr-approvals", "loans", "expenses",
  "requests", "requests/manager-approvals", "requests/hr-approvals", "recruitment", "compliance", "offboarding", "onboarding",
  "performance", "provident-fund", "special-payments", "payroll-batch", "attendance",
];

describe("HR lists", { concurrency: false }, () => {
  let app;
  let page;
  before(async () => {
    app = await startPortal();
    page = app.page;
    const { problems } = await seedLists(app);
    assert.deepEqual(problems, [], "the lists could not be filled");
  });
  after(async () => {
    await app?.stop();
  });

  const ROWS = String.raw`/Zed(?:[A-N] Worker| (?:Dept|Title|Holiday|News|Leave|task|laptop|Gift) [A-N])(?![a-z])|JOB-\d{4}-\d+|PR-\d{4}|APR-\d{4}-\d+/g`;
  const shown = () => page.js(`(() => { const m = document.querySelector('main') || document.body; const next = location.pathname.endsWith('holiday-calendar') ? 'Zed Holiday A' : null; const found = [...new Set(m.innerText.match(${ROWS}) || [])]; return next && m.innerText.split(next).length === 2 && /Next Holiday|Upcoming/i.test(m.innerText) ? found.filter((x) => x !== next) : found; })()`);
  const pager = () => page.js(`(document.querySelector('.custom-pagination')?.innerText || '').split(/\\s+/).filter(Boolean)`);
  const turn = async (which) => {
    await page.js(`document.querySelector('.custom-pagination li.${which} a').click()`);
    await page.settle(700);
  };
  const search = async (text) => {
    await page.js(`(() => { const box = [...document.querySelectorAll('input')].find((e) => __visible(e) && /search|\\.\\.\\./i.test(e.placeholder)); __type(box, ${JSON.stringify(text)}); })()`);
    await page.settle(1300);
  };
  const FILTERS = `[...(document.querySelector('main') || document.body).querySelectorAll('button[aria-haspopup=listbox]')].filter((b) => __visible(b) && !b.closest('header') && !/^(\\d*|English|Arabic|Urdu)$/.test(b.innerText.trim()))`;
  const openFilter = async (i) => {
    await page.js(`${FILTERS}[${i}].click()`);
    await page.settle(500);
    return page.js(`[...document.querySelectorAll('[role=option]')].map((o) => o.innerText.trim())`);
  };
  const pickOption = async (i) => {
    await page.js(`document.querySelectorAll('[role=option]')[${i}].click()`);
    await page.settle(900);
  };

  for (const route of LISTS) {
    it(route, async (t) => {
      const found = [];
      await app.open(route);
      await page.settle(600);
      const first = await shown();
      const pages = await pager();
      assert.ok(first.length, "nothing is listed");
      if (!pages.includes("2")) found.push(`no second page (${first.length} shown, pager: ${pages.join(" ") || "none"})`);
      else {
        await turn("next");
        const second = await shown();
        if (!second.length) found.push("page 2 is empty");
        if (second.length && second.every((x) => first.includes(x))) found.push(`page 2 shows the same records: ${second.join()}`);
        await turn("previous");
        if ((await shown()).join() !== first.join()) found.push("going back does not show page 1 again");
      }

      const hasSearch = await page.js(`[...document.querySelectorAll('input')].some((e) => __visible(e) && /search/i.test(e.placeholder))`);
      if (hasSearch) {
        const word = first.find((x) => /Worker/.test(x)) || first[first.length - 1];
        if ((await pager()).includes("2")) await turn("next");
        await search(word);
        const hits = await shown();
        if (!hits.includes(word)) found.push(`searching "${word}" from page 2 shows [${hits.join()}]`);
        const extra = hits.filter((x) => x !== word && first.includes(x) && /Worker/.test(x) === /Worker/.test(word));
        if (extra.length) found.push(`searching "${word}" also shows ${extra.join()}`);
        await search("qqzzxx");
        const none = await shown();
        if (none.length) found.push(`a search for nonsense still shows ${none.slice(0, 3).join()}`);
        if ((await pager()).includes("2")) found.push("a search for nonsense still offers page 2");
        await search("");
        if (!(await shown()).length) found.push("clearing the search shows nothing");
      }

      const count = await page.js(`${FILTERS}.length`);
      const names = [];
      for (let f = 0; f < count; f++) {
        await app.open(route);
        await page.settle(400);
        const options = await openFilter(f);
        names.push(options.join("/"));
        await page.js(`document.body.click()`);
        for (let o = 1; o < Math.min(options.length, 8); o++) {
          await app.open(route);
          await page.settle(300);
          if ((await pager()).includes("2")) await turn("next");
          await openFilter(f);
          const callsBefore = page.calls.length;
          await pickOption(o);
          const rows = await page.js(`[...document.querySelectorAll('tbody tr')].filter((r) => r.querySelectorAll('td').length > 1).map((r) => r.innerText)`);
          const failed = page.calls.slice(callsBefore).filter((c) => !c.success && !/No Record Found/i.test(c.message || ""));
          if (failed.length) found.push(`filter "${options[o]}" failed: ${failed[0].request} ${failed[0].message}`);
          const wrong = rows.filter((r) => !r.toLowerCase().includes(options[o].toLowerCase()));
          if (rows.length && wrong.length === rows.length) found.push(`filter "${options[o]}": no row mentions it, e.g. ${wrong[0].replace(/\s+/g, " ").slice(0, 80)}`);
          else if (wrong.length) found.push(`filter "${options[o]}": ${wrong.length} of ${rows.length} rows are something else`);
          if (!rows.length && !(await shown()).length && (await pager()).includes("2")) found.push(`filter "${options[o]}" shows an empty page with page numbers`);
        }
      }
      t.diagnostic(`search=${hasSearch} filters=${names.join(" || ") || "none"} problems=${JSON.stringify(page.problems?.splice?.(0) || [])}`);
      assert.deepEqual(found, []);
    });
  }
});
