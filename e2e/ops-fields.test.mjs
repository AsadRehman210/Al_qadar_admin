// Field by field: a bad value must be blocked (not typed, cut short or given a
// message) and a good value must go in untouched without a complaint.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startPortal } from "./harness.mjs";
import { OPS_FORMS as FORMS } from "./ops-field-rules.mjs";

const short = (v) => (v.length > 30 ? `${v[0]}×${v.length}` : JSON.stringify(v));

describe("Operations and Finance forms, field by field", { concurrency: false }, () => {
  let app;
  let cash;
  before(async () => {
    app = await startPortal();
    cash = (await app.ok("GET", "/finance/bank-account")).find((b) => b.type === "Cash").id;
  });
  after(async () => {
    await app?.stop();
  });

  // A key may end in "#label" so one screen can be listed once per tab.
  const show = async (route) => {
    const { open, next = 0 } = FORMS[route];
    await app.open(route.split("#")[0].replace("{cash}", cash));
    for (let step = 0; step < next; step++) await app.page.submit();
    for (const label of [open || []].flat()) assert.ok(await app.page.click(label), `no "${label}" button on ${route}`);
  };

  for (const [route, { open: _button, next: _next, submit, ...fields }] of Object.entries(FORMS)) {
    const send = () => (submit ? app.page.click(submit) : app.page.submit());
    it(`${route}: bad values are blocked`, async () => {
      const wrong = [];
      const rounds = Math.max(...Object.values(fields).map((f) => f.bad.length));
      for (let round = 0; round < rounds; round++) {
        await show(route);
        const pending = [];
        for (const [name, rule] of Object.entries(fields)) {
          if (round >= rule.bad.length) continue;
          const value = rule.bad[round];
          await app.page.type(name, value);
          const kept = (await app.page.state(name)).value;
          // "" must be reported; anything else may also simply not be typeable
          if (value === "" || kept === value) pending.push([name, value]);
        }
        if (!pending.length) continue;
        await send();
        const silent = [];
        for (const [name, value] of pending) {
          const state = await app.page.state(name);
          if (!state) wrong.push(`${name}=${short(value)} was saved`);
          else if (!state.error && state.value === value) silent.push([name, value]);
        }
        // One field's browser message can stop the form before the others are
        // checked, so anything that stayed silent is tried again on its own.
        for (const [name, value] of silent) {
          await show(route);
          await app.page.type(name, value);
          await send();
          const state = await app.page.state(name);
          if (!state) wrong.push(`${name}=${short(value)} was saved`);
          else if (!state.error && state.value === value) wrong.push(`${name}=${short(value)} got no message`);
        }
      }
      assert.deepEqual(wrong, []);
    });

    it(`${route}: good values are accepted`, async () => {
      const wrong = [];
      const rounds = Math.max(...Object.values(fields).map((f) => f.good.length));
      for (let round = 0; round < rounds; round++) {
        await show(route);
        const typed = [];
        for (const [name, rule] of Object.entries(fields)) {
          const value = rule.good[round] ?? rule.good[0];
          await app.page.type(name, value);
          const kept = (await app.page.state(name)).value;
          if (kept !== value) wrong.push(`${name}=${short(value)} became ${short(kept)}`);
          else typed.push([name, value]);
        }
        await send();
        for (const [name, value] of typed) {
          const state = await app.page.state(name);
          if (state?.error) wrong.push(`${name}=${short(value)} refused: ${state.error}`);
        }
      }
      assert.deepEqual(wrong, []);
    });
  }
});
