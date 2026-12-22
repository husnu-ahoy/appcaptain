/**
 * One CSV cell. Guest names, e-mails and boat titles are typed by strangers and
 * the file is opened in Excel, where a cell starting with = + - @ (or a tab or
 * carriage return) is a formula. A leading apostrophe makes it plain text
 * (OWASP "CSV Injection", audit A-23). Numbers the API formats itself keep
 * their minus sign.
 */
export function csvCell(value: unknown): string {
  let s = String(value ?? "");
  const isNumber = /^-?\d+(\.\d+)?$/.test(s);
  if (!isNumber && /^[\s\uFEFF]*[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
