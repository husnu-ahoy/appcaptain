import { html, multiline, raw, safeHref, type SafeHtml } from "./html.js";

/**
 * The one Ahoy e-mail layout. Templates describe content (heading, paragraphs,
 * a details table, a quoted message, one button); this file turns it into
 * table-based HTML with inline styles (what e-mail clients render reliably)
 * and a plain-text twin. No remote images: the logo is drawn with HTML, so
 * nothing breaks or tracks when a client blocks images.
 */

export const SUPPORT_EMAIL = "destek@ahoyboat.com";
export const SUPPORT_PHONE = "0850 433 9070";
export const SUPPORT_WHATSAPP = "0850 433 9071";

const C = {
  cream: "#FAF7F3",
  white: "#FFFFFF",
  navy: "#183D85",
  ink: "#0E2035",
  text: "#3F3F3F",
  muted: "#5E5E5E",
  line: "#E7E2DC",
  sky: "#50B1D4",
  quoteBg: "#F3F8FB",
};
const SANS = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

export interface EmailBody {
  subject: string;
  /** Inbox preview line, hidden in the message itself. */
  preheader?: string;
  heading: string;
  greeting?: string;
  /** Plain text; a single line break stays a line break. */
  paragraphs?: string[];
  /** A one-time code shown large (sign-in and verification e-mails). */
  code?: string;
  details?: Array<{ label: string; value: string }>;
  quote?: { label?: string; text: string };
  button?: { label: string; url: string };
  /** Small print under the button. */
  notes?: string[];
  /** Why the reader got this e-mail. */
  footer?: string;
  /** Markup written in code, appended at the very end (the broadcast open pixel). */
  trailer?: SafeHtml;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** One line, no control characters, at most 150 characters. */
export function cleanSubject(subject: string): string {
  const flat = subject.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  const chars = Array.from(flat);
  return chars.length > 150 ? `${chars.slice(0, 149).join("")}…` : flat;
}

function paragraphHtml(text: string): SafeHtml {
  return html`<p style="margin:0 0 14px;font:15px/1.6 ${raw(SANS)};color:${C.text};">${multiline(text)}</p>`;
}

function detailsHtml(details: NonNullable<EmailBody["details"]>): SafeHtml {
  const rows = details.map(
    (row) => html`<tr>
        <td style="padding:7px 12px 7px 0;font:13px/1.45 ${raw(SANS)};color:${C.muted};vertical-align:top;width:38%;">${row.label}</td>
        <td style="padding:7px 0;font:14px/1.45 ${raw(SANS)};color:${C.ink};font-weight:600;vertical-align:top;">${multiline(row.value)}</td>
      </tr>`
  );
  return html`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;border-top:1px solid ${C.line};border-bottom:1px solid ${C.line};">
      <tr><td style="padding:8px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr>
    </table>`;
}

function codeHtml(code: string): SafeHtml {
  return html`<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;">
      <tr><td style="background:${C.cream};border:1px solid ${C.line};border-radius:12px;padding:14px 22px;font:700 30px/1 'SFMono-Regular', Menlo, Consolas, monospace;letter-spacing:6px;color:${C.ink};">${code}</td></tr>
    </table>`;
}

function quoteHtml(quote: NonNullable<EmailBody["quote"]>): SafeHtml {
  return html`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;">
      <tr><td style="background:${C.quoteBg};border-left:4px solid ${C.sky};border-radius:6px;padding:12px 16px;">
        ${quote.label ? html`<div style="font:12px/1.4 ${raw(SANS)};color:${C.muted};margin-bottom:6px;">${quote.label}</div>` : ""}
        <div style="font:14px/1.6 ${raw(SANS)};color:${C.ink};">${multiline(quote.text)}</div>
      </td></tr>
    </table>`;
}

function buttonHtml(button: NonNullable<EmailBody["button"]>): SafeHtml {
  const href = safeHref(button.url);
  return html`<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;">
      <tr><td bgcolor="${C.navy}" style="border-radius:10px;">
        <a href="${href}" target="_blank" rel="noopener" style="display:inline-block;padding:13px 24px;font:700 15px/1 ${raw(SANS)};color:${C.white};text-decoration:none;border-radius:10px;">${button.label}</a>
      </td></tr>
    </table>`;
}

function renderHtml(body: EmailBody): string {
  const preheader = body.preheader
    ? html`<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${body.preheader}</div>`
    : "";
  const page = html`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${cleanSubject(body.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${C.cream};">
${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream};">
  <tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
      <tr><td style="padding:0 4px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td width="34" height="34" align="center" bgcolor="${C.navy}" style="border-radius:9px;font:800 21px/34px ${raw(SANS)};color:${C.white};">a</td>
          <td style="padding-left:10px;font:800 20px/1 ${raw(SANS)};color:${C.navy};letter-spacing:-0.3px;">Ahoy</td>
        </tr></table>
      </td></tr>
      <tr><td style="background:${C.white};border:1px solid ${C.line};border-radius:16px;padding:30px 28px 22px;">
        <h1 style="margin:0 0 16px;font:600 23px/1.3 ${raw(SERIF)};color:${C.ink};">${body.heading}</h1>
        ${body.greeting ? paragraphHtml(body.greeting) : ""}
        ${(body.paragraphs ?? []).map(paragraphHtml)}
        ${body.code ? codeHtml(body.code) : ""}
        ${body.details?.length ? detailsHtml(body.details) : ""}
        ${body.quote ? quoteHtml(body.quote) : ""}
        ${body.button ? buttonHtml(body.button) : ""}
        ${(body.notes ?? []).map(
          (note) => html`<p style="margin:0 0 10px;font:13px/1.55 ${raw(SANS)};color:${C.muted};">${multiline(note)}</p>`
        )}
      </td></tr>
      <tr><td style="padding:18px 8px 0;font:12px/1.6 ${raw(SANS)};color:${C.muted};text-align:center;">
        ${body.footer ? html`${body.footer}<br>` : ""}
        Ahoy Boats · <a href="mailto:${SUPPORT_EMAIL}" style="color:${C.muted};">${SUPPORT_EMAIL}</a> · ${SUPPORT_PHONE}
      </td></tr>
    </table>
  </td></tr>
</table>
${body.trailer ?? ""}
</body>
</html>`;
  return page.value;
}

function renderText(body: EmailBody): string {
  const out: string[] = [body.heading, ""];
  if (body.greeting) out.push(body.greeting, "");
  for (const paragraph of body.paragraphs ?? []) out.push(paragraph, "");
  if (body.code) out.push(`Kod: ${body.code}`, "");
  if (body.details?.length) {
    for (const row of body.details) out.push(`${row.label}: ${row.value}`);
    out.push("");
  }
  if (body.quote) {
    if (body.quote.label) out.push(`${body.quote.label}:`);
    out.push(...body.quote.text.split(/\r?\n/).map((line) => `> ${line}`), "");
  }
  if (body.button) out.push(`${body.button.label}: ${safeHref(body.button.url)}`, "");
  for (const note of body.notes ?? []) out.push(note, "");
  out.push("—");
  if (body.footer) out.push(body.footer);
  out.push(`Ahoy Boats · ${SUPPORT_EMAIL} · ${SUPPORT_PHONE}`);
  return out.join("\n");
}

export function renderEmail(body: EmailBody): RenderedEmail {
  return { subject: cleanSubject(body.subject), html: renderHtml(body), text: renderText(body) };
}
