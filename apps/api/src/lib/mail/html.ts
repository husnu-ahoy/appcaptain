/**
 * HTML building blocks for e-mail templates.
 *
 * Every value interpolated with the `html` tag is escaped unless it is itself
 * the result of `html` (or `raw`). Names, boat titles, messages and reasons
 * come from users, so a template can never pass them into the markup as HTML.
 */

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ESCAPES[char]!);
}

/** Markup that is already safe (built by `html` or written in code). */
export class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

/** Marks markup written in code as safe. Never pass user input here. */
export const raw = (markup: string) => new SafeHtml(markup);

function render(value: unknown): string {
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  if (value === null || value === undefined || value === false) return "";
  return esc(value);
}

export function html(strings: TemplateStringsArray, ...values: unknown[]): SafeHtml {
  let out = strings[0] ?? "";
  values.forEach((value, index) => {
    out += render(value) + (strings[index + 1] ?? "");
  });
  return new SafeHtml(out);
}

/** User text as HTML: escaped, line breaks kept. */
export function multiline(text: string): SafeHtml {
  return raw(
    text
      .split(/\r?\n/)
      .map((line) => esc(line))
      .join("<br>")
  );
}

/**
 * A link target for a button or anchor: http(s) only, so no `javascript:`
 * or `data:` URL can end up in an e-mail. Anything else becomes "#".
 */
export function safeHref(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "#";
  } catch {
    return "#";
  }
}
