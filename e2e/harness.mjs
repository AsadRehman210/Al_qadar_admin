// Browser tests without extra packages: node:test drives Edge or Chrome over
// the DevTools protocol, against the real backend on a throwaway database.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PORTAL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const IS_MERCHANT = path.basename(PORTAL) === "merchant";
const BACKEND = path.resolve(PORTAL, process.env.E2E_BACKEND_DIR || "../Backend");
const DB = process.env.E2E_DB_ADDRESS || `mongodb://127.0.0.1:27017/erp_e2e_${path.basename(PORTAL)}_autotest`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const password = `Aa1!${randomBytes(9).toString("hex")}`;

const browserPath = () => {
  const found = [
    process.env.BROWSER_PATH,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => p && existsSync(p));
  if (!found) throw new Error("No Edge or Chrome found. Set BROWSER_PATH.");
  return found;
};

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.on("error", reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const waitFor = async (check, what, ms = 120000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const value = await check();
      if (value) return value;
    } catch {
      /* not up yet */
    }
    await sleep(300);
  }
  throw new Error(`Timed out waiting for ${what}`);
};

const children = [];
const start = (args, options) => {
  const child = spawn(process.execPath, args, { stdio: "ignore", ...options });
  children.push(child);
  return child;
};

let apiUrl = "";

export const api = async (method, url, token, body) => {
  const res = await fetch(`${apiUrl}/api${url}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
};
const ok = async (method, url, token, body) => {
  const reply = await api(method, url, token, body);
  if (!reply.success) throw new Error(`${method} ${url}: ${reply.message}`);
  return reply.result;
};
const signIn = async (email) => (await ok("POST", "/auth/login", null, { email, password })).token;

// The database is dropped on every run, so only a name ending "_autotest" is used.
const resetDatabase = async () => {
  if (!/_autotest$/.test(new URL(DB).pathname.slice(1))) throw new Error(`Refusing to drop "${DB}": the name must end in _autotest.`);
  const require = createRequire(path.join(BACKEND, "package.json"));
  const mongoose = require("mongoose");
  const bcrypt = require("bcrypt");
  const connection = await mongoose.createConnection(DB, { serverSelectionTimeoutMS: 5000 }).asPromise();
  await connection.dropDatabase();
  await connection.collection("account").insertOne({
    name: "E2E Super Admin", email: "root@autotest.local", password: await bcrypt.hash(password, 4),
    role: "super_admin", status: "active", code: "SA-0001", createdBy: null, adminId: null,
  });
  await connection.close();
};

const today = () => new Date().toISOString().slice(0, 10);

// One company (and, for the merchant portal, one shop) with the basics an HR
// screen needs: a department, a designation and two salaried employees.
const seed = async () => {
  const root = await signIn("root@autotest.local");
  await ok("POST", "/admin", root, {
    name: "E2E Owner", companyName: "E2E Company", email: "owner@autotest.local", password, currency: "SAR",
    country: "Saudi Arabia", portalExpiryDate: `${new Date().getFullYear() + 1}-12-31`,
  });
  const setup = { openingDate: today(), cashOpeningBalance: 10000, bankOpeningBalance: 50000, vat: { vatRegistered: false } };
  const owner = await signIn("owner@autotest.local");
  await ok("POST", "/setup/complete", owner, setup);
  let email = "owner@autotest.local";
  let token = owner;
  if (IS_MERCHANT) {
    email = "shop@autotest.local";
    await ok("POST", "/merchant", owner, { name: "E2E Shop", companyName: "E2E Shop", email, password, portalExpiryDate: `${new Date().getFullYear() + 1}-12-31` });
    token = await signIn(email);
    const status = await api("GET", "/setup", token);
    if (status.success && !status.result?.setupCompletedAt) await api("POST", "/setup/complete", token, setup);
  }
  const department = await ok("POST", "/department", token, { name: "Operations", departmentCode: "OPS" });
  const designation = await ok("POST", "/designation", token, { title: "Clerk", code: "CLK", level: "Staff", grade: "G-1", departmentId: department.id });
  const employees = [];
  for (const [i, first] of ["Bilal", "Sami"].entries()) {
    // Sami has every required field, so the edit screen can step through its tabs.
    const full = i === 1 ? {
      gender: "male", dob: "1995-05-05", email: "sami@autotest.local", phone: "+966500000011", emergency_contact: "+966500000012",
      address: "House 5, Street 2", nationality: "Saudi", national_id: "1234567890", managerEmployeeId: employees[0],
      status: "active", employment_type: "permanent",
    } : {};
    const employee = await ok("POST", "/employee", token, {
      first_name: first, last_name: "Tester", departmentId: department.id, designationId: designation.id, joining_date: "2025-01-01", ...full,
    });
    await ok("POST", "/salary", token, { employeeId: employee.id, basic_salary: 3000, pf_percentage: 5, effective_from: "2025-01-01" });
    employees.push(employee.id);
  }
  return { email, token, department, designation, employees };
};

const openBrowser = async () => {
  const port = await freePort();
  const profile = mkdtempSync(path.join(tmpdir(), "e2e-"));
  const browser = spawn(browserPath(), ["--headless=new", "--disable-gpu", `--remote-debugging-port=${port}`, "--window-size=1366,900", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  children.push(browser);
  const pageTarget = await waitFor(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"), "the browser");
  const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((r) => (socket.onopen = r));

  let id = 0;
  const waiting = new Map();
  const open = new Map();
  const problems = [];
  const calls = [];
  const send = (method, params = {}) =>
    new Promise((r) => {
      waiting.set(++id, r);
      socket.send(JSON.stringify({ id, method, params }));
    });
  socket.onmessage = async (event) => {
    const message = JSON.parse(event.data);
    if (message.id) return waiting.get(message.id)?.(message);
    const p = message.params;
    if (message.method === "Runtime.exceptionThrown") problems.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (message.method === "Network.requestWillBeSent" && p.request.url.startsWith(apiUrl) && p.request.method !== "OPTIONS") {
      open.set(p.requestId, `${p.request.method} ${p.request.url.slice(apiUrl.length + 4)}`);
    }
    if (message.method === "Network.loadingFailed") open.delete(p.requestId);
    if (message.method === "Network.loadingFinished" && open.has(p.requestId)) {
      const request = open.get(p.requestId);
      const body = await send("Network.getResponseBody", { requestId: p.requestId });
      let reply = {};
      try {
        reply = JSON.parse(body.result.body);
      } catch {
        /* a file, not JSON */
      }
      calls.push({ request, success: reply.success !== false, message: reply.message });
      open.delete(p.requestId);
    }
  };
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Page.enable");

  const js = async (expression) => {
    const reply = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (reply.result?.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description || "script failed");
    return reply.result?.result?.value;
  };
  const settle = async (min = 500) => {
    await sleep(min);
    for (let quiet = 0, i = 0; i < 100 && quiet < 3; i++) {
      quiet = open.size === 0 ? quiet + 1 : 0;
      await sleep(150);
    }
  };
  // Helpers that run inside the page.
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      window.__visible = (e) => !!(e && e.getClientRects().length);
      window.__field = (name) => [...document.querySelectorAll('input,textarea')].filter((e) => e.name === name && __visible(e))[0];
      window.__type = (e, value) => {
        const proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
        e.focus();
        Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(e, value);
        e.dispatchEvent(new Event('input', { bubbles: true }));
        e.dispatchEvent(new Event('change', { bubbles: true }));
        e.blur();
      };
      // The message printed under a field, if any.
      // The calendar widget shows DD/MM/YYYY and hands the form a hidden DD-MM-YYYY.
      window.__picker = (e) => e.classList.contains('custom-date-input');
      window.__shown = (e, v) => (__picker(e) ? v.replace(/^(\\d{4})-(\\d\\d)-(\\d\\d)$/, '$3/$2/$1') : v);
      window.__value = (e) => {
        if (!__picker(e)) return e.value;
        const hidden = [...document.querySelectorAll('input[type=hidden]')].find((h) => h.name === e.name);
        return (hidden ? hidden.value : e.value).replace(/^(\\d\\d)[-/](\\d\\d)[-/](\\d{4})$/, '$3-$2-$1');
      };
      window.__error = (e) => {
        // min / max / type: the browser blocks the submit and says why itself
        if (e.willValidate && !e.validity.valid && e.form && !e.form.noValidate) return e.validationMessage;
        for (let box = e.parentElement, i = 0; box && i < 4; box = box.parentElement, i++) {
          if (box.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea').length > 1) return '';
          // FormInput prints <p class="text-[#EF4444]"><svg/>message</p>
          const note = [...box.querySelectorAll('p,span,small,div')].find((n) => /text-(red|rose)|text-\\[#EF4444\\]/i.test(n.getAttribute('class') || '') && [...n.children].every((c) => ['svg', 'img'].includes(c.tagName.toLowerCase())) && n.innerText.trim().length > 2);
          if (note) return note.innerText.trim();
        }
        return '';
      };`,
  });

  const button = (label) => `[...document.querySelectorAll('button')].filter((b) => __visible(b) && !b.disabled && !b.closest('aside') && b.innerText.trim().startsWith(${JSON.stringify(label)})).pop()`;
  return {
    send, js, settle, calls, problems,
    async go(url) {
      open.clear();
      await send("Page.navigate", { url });
      await settle(700);
      await waitFor(() => js("document.body.innerText.trim().length > 30 && !document.querySelector('[class*=animate-pulse]')"), `page ${url}`, 30000);
    },
    async click(label) {
      const found = await js(`(() => { const b = ${button(label)}; if (!b) return false; b.click(); return true; })()`);
      await settle();
      return found;
    },
    // Opens the dropdown called `name` and picks the option containing `text`.
    async choose(name, text) {
      const opened = await js(`(() => { const b = document.getElementById(${JSON.stringify(name)}); if (!b) return false; b.click(); return true; })()`);
      if (!opened) throw new Error(`No dropdown named "${name}" on this screen`);
      await settle(600);
      const picked = await js(`(() => { const o = [...document.querySelectorAll('[role=option]')].find((x) => x.innerText.includes(${JSON.stringify(text)})); if (!o) return false; o.click(); return true; })()`);
      if (!picked) throw new Error(`"${text}" is not offered by "${name}"`);
      await sleep(250);
    },
    // Answers an "are you sure?" popup, if one opened.
    async confirm() {
      await js(`[...document.querySelectorAll('button')].filter((b) => __visible(b) && !b.disabled && /^(Yes|Confirm|OK)\\b/i.test(b.innerText.trim())).pop()?.click()`);
      await settle(900);
    },
    buttons: () => js(`[...document.querySelectorAll('button')].filter((b) => __visible(b) && !b.closest('aside') && b.innerText.trim()).map((b) => b.innerText.trim() + (b.disabled ? ' (off)' : '')).join(' / ')`),
    async submit() {
      await js(`[...document.querySelectorAll('button[type=submit]')].filter(__visible).pop()?.click()`);
      await settle(900);
    },
    // Types a value and reports what the form kept and what it said about it.
    async type(name, value) {
      const found = await js(`(() => { const e = __field(${JSON.stringify(name)}); if (!e) return false; __type(e, __shown(e, ${JSON.stringify(value)})); return true; })()`);
      if (!found) throw new Error(`No field named "${name}" on this screen`);
      await sleep(120);
    },
    state: (name) => js(`(() => { const e = __field(${JSON.stringify(name)}); return e ? { value: __value(e), error: __error(e) } : null; })()`),
    fields: () => js(`[...new Set([...document.querySelectorAll('input,textarea')].filter((e) => __visible(e) && e.name && !['checkbox', 'radio', 'file'].includes(e.type)).map((e) => e.name))]`),
    text: () => js(`document.body.innerText`),
    toasts: () => js(`[...document.querySelectorAll('.Toastify__toast')].map((t) => t.innerText.trim()).join(' / ')`),
  };
};

export const startPortal = async () => {
  await resetDatabase();
  const apiPort = await freePort();
  const webPort = await freePort();
  apiUrl = `http://localhost:${apiPort}`;
  const webUrl = `http://localhost:${webPort}`;
  start(["-r", "ts-node/register", "app.ts"], {
    cwd: BACKEND,
    env: {
      ...process.env, PORT: String(apiPort), DB_ADDRESS: DB, PRODUCTION: "FALSE", ALLOWED_ORIGINS: webUrl,
      TOKEN_KEY: randomBytes(32).toString("hex"), TOKEN_TIME: "2h", SMTP_USER: "", SMTP_PASS: "", SMTP_FROM: "", TS_NODE_TRANSPILE_ONLY: "true",
    },
  });
  start([path.join(PORTAL, "node_modules/vite/bin/vite.js"), "--port", String(webPort), "--strictPort"], {
    cwd: PORTAL,
    env: { ...process.env, VITE_ERP_BASE_URL: apiUrl },
  });
  await waitFor(async () => (await fetch(`${apiUrl}/ready`)).status === 200, "the backend");
  await waitFor(async () => (await fetch(webUrl)).ok, "the portal");
  const data = await seed();
  const page = await openBrowser();

  await page.go(`${webUrl}/`);
  await page.js(`(() => { __type(document.querySelector('input[type=email]'), ${JSON.stringify(data.email)}); __type(document.querySelector('input[type=password]'), ${JSON.stringify(password)}); })()`);
  await sleep(300);
  await page.js(`document.querySelector('button[type=submit]').click()`);
  await page.settle(2500);
  await waitFor(() => page.js(`!document.querySelector('input[type=password]')`), "sign in", 30000);

  return {
    ...data,
    page,
    open: (route) => page.go(`${webUrl}/${route}`),
    ok: (method, url, body) => ok(method, url, data.token, body),
    async stop() {
      for (const child of children.reverse()) child.kill();
      await sleep(500);
    },
  };
};
