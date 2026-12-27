// Turns a machine export (rows as arrays) into punches: {code, date, time}.
// Machines differ, so columns are found by their headings.

const HEADINGS = {
  code: ["machineid", "userid", "enrollno", "enrollid", "acno", "pin", "employeecode", "empcode", "employeeid", "empid", "code", "id", "no"],
  date: ["date", "attendancedate", "punchdate"],
  time: ["time", "punchtime"],
  datetime: ["datetime", "timestamp", "checktime", "punchdatetime"],
  in: ["checkin", "clockin", "timein", "in"],
  out: ["checkout", "clockout", "timeout", "out"],
};

const clean = (value) => String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");
const pad = (n) => String(n).padStart(2, "0");

const findColumns = (heading) => {
  const names = heading.map(clean);
  const columns = {};
  for (const [field, aliases] of Object.entries(HEADINGS)) {
    const alias = aliases.find((a) => names.includes(a));
    if (alias) columns[field] = names.indexOf(alias);
  }
  return columns;
};

const usable = (c) => c.code !== undefined && (c.datetime !== undefined || (c.date !== undefined && (c.time !== undefined || c.in !== undefined || c.out !== undefined)));

// Excel keeps a date as days since 1899-12-30 and a time as a fraction of a day.
const fromSerial = (serial) => new Date(Math.round((serial - 25569) * 1440) * 60000);
const isoOf = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/;

const readDate = (value, order) => {
  if (typeof value === "number") return value > 1 ? isoOf(fromSerial(value)) : "";
  const text = String(value ?? "").trim();
  const iso = text.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (iso) return `${iso[1]}-${pad(iso[2])}-${pad(iso[3])}`;
  const parts = text.match(SLASHED);
  if (!parts || !order) return "";
  const [day, month] = order === "dmy" ? [parts[1], parts[2]] : [parts[2], parts[1]];
  const year = parts[3].length === 2 ? `20${parts[3]}` : parts[3];
  return `${year}-${pad(month)}-${pad(day)}`;
};

const readTime = (value) => {
  if (typeof value === "number") {
    const d = fromSerial(value);
    return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  }
  const m = String(value ?? "").trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?$/i);
  if (!m) return "";
  let hour = Number(m[1]);
  if (m[3]) hour = (hour % 12) + (m[3][0].toLowerCase() === "p" ? 12 : 0);
  return hour < 24 && Number(m[2]) < 60 ? `${pad(hour)}:${m[2]}` : "";
};

/** Splits "05/11/2026 9:02 AM" (or an Excel date-time number) into its two halves. */
const splitDateTime = (value) => {
  if (typeof value === "number") return [value, value % 1];
  const text = String(value ?? "").trim();
  const cut = text.search(/[ T]/);
  return cut < 0 ? [text, ""] : [text.slice(0, cut), text.slice(cut + 1).trim()];
};

/**
 * `order` is how to read 05/11: "dmy" or "mdy". Left empty it is taken from the
 * file when any date settles it (a part above 12); otherwise `needsOrder`.
 */
export const parsePunches = (sheet, order = "") => {
  const at = sheet.findIndex((row) => usable(findColumns(row)));
  if (at < 0) return { error: "columns", punches: [], skipped: 0, needsOrder: false, order: "" };
  const c = findColumns(sheet[at]);
  const rows = sheet.slice(at + 1).filter((row) => row.some((cell) => String(cell ?? "").trim() !== ""));
  const dateOf = (row) => (c.datetime !== undefined ? splitDateTime(row[c.datetime])[0] : row[c.date]);

  let found = order;
  let slashed = false;
  for (const row of rows) {
    const parts = String(dateOf(row) ?? "").trim().match(SLASHED);
    if (!parts || typeof dateOf(row) === "number") continue;
    slashed = true;
    if (!found && Number(parts[1]) > 12) found = "dmy";
    if (!found && Number(parts[2]) > 12) found = "mdy";
  }
  if (slashed && !found) return { error: "", punches: [], skipped: 0, needsOrder: true, order: "" };

  const punches = [];
  let skipped = 0;
  for (const row of rows) {
    const code = String(row[c.code] ?? "").trim();
    const date = readDate(dateOf(row), found);
    const values =
      c.datetime !== undefined
        ? [splitDateTime(row[c.datetime])[1]]
        : c.in !== undefined || c.out !== undefined
          ? [row[c.in], row[c.out]]
          : [row[c.time]];
    const times = values.filter((v) => String(v ?? "").trim() !== "").map(readTime).filter(Boolean);
    if (!code || !date || !times.length) skipped += 1;
    else for (const time of times) punches.push({ code, date, time });
  }
  return { error: "", punches, skipped, needsOrder: false, order: found };
};
