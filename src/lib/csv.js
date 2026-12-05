// CSV export helpers (7.8) with formula-injection escaping.

// Escape one CSV cell. Quotes, commas and newlines are wrapped in quotes.
// Cells starting with = + - @ or tab are prefixed with a single quote so
// spreadsheets never treat them as formulas (CSV injection).
export function escapeCsvCell(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** rows: Array<Array<any>> → CSV text with \r\n line endings. */
export function toCsv(rows) {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

/** Trigger a browser download of CSV text. */
export function downloadCsv(filename, csvText) {
  const blob = new Blob([`\uFEFF${csvText}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
