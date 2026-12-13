/** CSV cell escaping incl. spreadsheet formula-injection guard. */
export function csvCell(value: unknown): string {
  let s = String(value ?? "");
  // Neutralise formulas (=, +, -, @, tab/CR-prefixed) when opened in Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replaceAll('"', '""')}"`;
}
export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  return [cols.map(csvCell).join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");
}
