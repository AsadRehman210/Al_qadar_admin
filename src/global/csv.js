/**
 * Builds and downloads a CSV that Excel opens correctly:
 * - every cell is quoted (commas / quotes / line breaks in names no longer
 *   break the columns);
 * - a UTF-8 BOM, so Arabic text is not garbled;
 * - text starting with = + - @ is prefixed with ' so Excel never runs it as
 *   a formula (numbers stay numbers).
 */
const cell = (value) => {
  if (value === null || value === undefined) return '""';
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : '""';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const toCsv = (rows) => rows.map((r) => r.map(cell).join(",")).join("\r\n");

export const downloadCsv = (filename, rows) => {
  const blob = new Blob(["﻿", toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = String(filename || "export.csv").replace(/[\\/:*?"<>|]+/g, "_");
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
