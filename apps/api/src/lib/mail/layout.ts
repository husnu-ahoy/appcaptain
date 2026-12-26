import { html, multiline, raw, safeHref, type SafeHtml } from "./html.js";

/**
 * The one AhoyBoat e-mail layout. Templates describe content (a mascot, heading,
 * paragraphs, a boat card, detail rows with icons, steps, a message bubble, one
 * or two buttons); this file turns it into table-based HTML with inline styles
 * (what e-mail clients render reliably) and a plain-text twin.
 *
 * The logo, icons and mascot are PNGs in apps/web/public/mail: Gmail and Outlook
 * do not show SVG. They only decorate. With images blocked, the e-mail still
 * reads in full: the logo has its name as alt text, the rest an empty alt.
 */

export const SUPPORT_EMAIL = "destek@ahoyboat.com";
export const SUPPORT_PHONE = "0850 433 9070";
export const SUPPORT_WHATSAPP = "0850 433 9071";

/** E-mail images must be public whatever the environment, so this is always the live site. */
const SITE = "https://www.ahoyboat.com";
const asset = (name: string) => `${SITE}/mail/${name}.png`;

const C = {
  white: "#FFFFFF",
  navy: "#183D85",
  navyDeep: "#0F2A5F",
  ink: "#222830",
  text: "#3F454D",
  muted: "#5E5E5E",
  line: "#E4E8EC",
  soft: "#F3F8FB",
  photo: "#DCEBF4",
};
const SANS = "Manrope, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const font = raw(SANS);

/** Files named icon-<name>.png in apps/web/public/mail. */
export type MailIcon =
  | "boat" | "captain" | "chat" | "check" | "date" | "edit" | "flag" | "gift" | "guests" | "link"
  | "mail" | "pay" | "phone" | "pin" | "ref" | "safe" | "tag" | "time" | "user";
/** Files named ahoy-<name>.png: the dolphin captain. */
export type MailArt = "wave" | "happy" | "sad" | "search" | "help";

export interface MailRow {
  label: string;
  value: string;
  icon?: MailIcon;
}

export interface EmailBody {
  subject: string;
  /** Inbox preview line, hidden in the message itself. */
  preheader?: string;
  /** Small label next to the logo: which side of AhoyBoat is writing. */
  side?: "Kaptan" | "Ekip";
  art?: MailArt;
  heading: string;
  greeting?: string;
  /** Plain text; a single line break stays a line break. */
  paragraphs?: string[];
  /** A one-time code shown large (sign-in and verification e-mails). */
  code?: string;
  /** The boat (or gift card) the e-mail is about: photo on top, name under it, then `details`. */
  card?: { label: string; title: string; photoUrl?: string | null };
  details?: MailRow[];
  /** The last, larger line of the card. */
  total?: { label: string; value: string };
  quote?: { label?: string; text: string };
  /**
   * How to reach the other side of a booking that stands: a second card with a
   * name, a number to call and an address to write to. Lines without a value
   * are left out; with neither a phone nor an e-mail there is no card.
   */
  contact?: MailContact;
  /** What happens next, one line each. */
  steps?: { title: string; items: Array<{ icon: MailIcon; text: string }> };
  button?: { label: string; url: string };
  /** A quieter second choice next to the button. */
  secondary?: { label: string; url: string };
  /** One line with a link in it, under the buttons: "Takviminde görmüyorsan: Google Takvim'e ekle". */
  link?: { text: string; label: string; url: string };
  /** Small print under the button. */
  notes?: string[];
  /** Why the reader got this e-mail. */
  footer?: string;
  /** Markup written in code, appended at the very end (the broadcast open pixel). */
  trailer?: SafeHtml;
}

export interface MailContact {
  title: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  note?: string;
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

/**
 * A boat photo as the website's image service serves it: 1200 px wide and JPEG
 * for clients that cannot show WebP. Only our own photos (public storage and
 * the site's own pictures) are accepted; anything else gives null, so nobody
 * can put a foreign picture into an e-mail.
 */
export function mailPhoto(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const stored = u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/");
    const ours = u.origin === SITE && /^\/(home|pages)\//.test(u.pathname);
    if (u.protocol !== "https:" || (!stored && !ours)) return null;
    // encodeURIComponent leaves ' ( ) as they are; inside CSS url('…') they must be encoded too.
    const encoded = encodeURIComponent(u.toString()).replace(/['()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    return `${SITE}/_next/image?url=${encoded}&w=1200&q=75`;
  } catch {
    return null;
  }
}

const table = raw('role="presentation" cellpadding="0" cellspacing="0" border="0"');

function iconHtml(name: MailIcon): SafeHtml {
  return html`<img src="${asset(`icon-${name}`)}" width="22" height="22" alt="" style="display:block;border:0;width:22px;height:22px;">`;
}

function paragraphHtml(text: string): SafeHtml {
  return html`<p style="margin:0 0 16px;font:16px/1.6 ${font};color:${C.text};">${multiline(text)}</p>`;
}

function rowHtml(row: MailRow, first: boolean): SafeHtml {
  // An address or a link breaks badly in a narrow right-hand column on a phone: it goes under its label.
  if (row.value.split(/\s+/).some((word) => word.length > 14)) {
    const line = raw(`padding:13px 0;${first ? "" : `border-top:1px solid ${C.line};`}vertical-align:top;`);
    return html`<tr>
        ${row.icon ? html`<td width="34" style="${line}">${iconHtml(row.icon)}</td>` : ""}
        <td colspan="${row.icon ? 2 : 3}" style="${line}font:600 15px/22px ${font};color:${C.ink};word-break:break-word;"><span style="font-weight:400;font-size:14px;color:${C.muted};">${row.label}</span><br>${multiline(row.value)}</td>
      </tr>`;
  }
  const cell = raw(`padding:13px 0;${first ? "" : `border-top:1px solid ${C.line};`}vertical-align:top;`);
  return html`<tr>
        ${row.icon ? html`<td width="34" style="${cell}">${iconHtml(row.icon)}</td>` : ""}
        <td${row.icon ? "" : raw(' colspan="2"')} style="${cell}padding-right:14px;font:14px/22px ${font};color:${C.muted};">${row.label}</td>
        <td align="right" style="${cell}font:600 15px/22px ${font};color:${C.ink};text-align:right;">${multiline(row.value)}</td>
      </tr>`;
}

/** Photo, name, rows and total in one rounded card. */
function cardHtml(body: EmailBody): SafeHtml | "" {
  const { card, details = [], total } = body;
  if (!card && !details.length && !total) return "";
  const photo = mailPhoto(card?.photoUrl);
  return html`<table ${table} width="100%" style="margin:8px 0 24px;border:1px solid ${C.line};border-radius:16px;border-collapse:separate;overflow:hidden;">
      ${photo
        ? html`<tr><td height="240" bgcolor="${C.photo}" background="${photo}" style="height:240px;background:${C.photo} url('${photo}') center/cover no-repeat;border-radius:15px 15px 0 0;font-size:0;line-height:0;">&nbsp;</td></tr>`
        : ""}
      <tr><td style="padding:${card ? "20px" : "8px"} 22px 8px;">
        ${card
          ? html`<div style="font:13px/1.4 ${font};color:${C.muted};">${card.label}</div>
        <div style="margin:2px 0 ${details.length || total ? "8px" : "14px"};font:700 19px/1.35 ${font};color:${C.ink};word-break:break-word;">${card.title}</div>`
          : ""}
        <table ${table} width="100%">
          ${details.map((row, i) => rowHtml(row, i === 0))}
        </table>
        ${total
          ? html`<table ${table} width="100%"><tr>
        <td style="padding:16px 14px 14px 0;border-top:1px solid ${C.line};font:700 16px/24px ${font};color:${C.ink};white-space:nowrap;">${total.label}</td>
        <td align="right" style="padding:16px 0 14px;border-top:1px solid ${C.line};font:800 19px/24px ${font};color:${C.ink};text-align:right;">${total.value}</td>
      </tr></table>`
          : ""}
      </td></tr>
    </table>`;
}

/** A number as people type it ("0532 123 45 67", "+90 (532) …") → the target of a call link, or null. */
export function telHref(phone: string): string | null {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15 ? `tel:${trimmed.startsWith("+") ? "+" : ""}${digits}` : null;
}

/** Only a plain address becomes a link; anything else stays text. */
export function mailtoHref(email: string): string | null {
  const address = email.trim();
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(address) ? `mailto:${address}` : null;
}

function contactRows(contact: MailContact): Array<{ icon: MailIcon; label: string; value: string; href: string | null }> {
  const clean = (value: string | null | undefined) => value?.trim() || null;
  const name = clean(contact.name);
  const phone = clean(contact.phone);
  const email = clean(contact.email);
  if (!phone && !email) return [];
  return [
    ...(name ? [{ icon: "user" as const, label: "Ad", value: name, href: null }] : []),
    ...(phone ? [{ icon: "phone" as const, label: "Telefon", value: phone, href: telHref(phone) }] : []),
    ...(email ? [{ icon: "mail" as const, label: "E-posta", value: email, href: mailtoHref(email) }] : []),
  ];
}

/** The other side's name, phone and e-mail in a card of their own; the last two are links. */
function contactHtml(contact: MailContact): SafeHtml | "" {
  const rows = contactRows(contact);
  if (!rows.length) return "";
  return html`<table ${table} width="100%" style="margin:0 0 24px;border:1px solid ${C.line};border-radius:16px;border-collapse:separate;overflow:hidden;">
      <tr><td bgcolor="${C.soft}" style="background:${C.soft};padding:18px 22px 8px;">
        <div style="margin:0 0 6px;font:700 17px/1.35 ${font};color:${C.ink};">${contact.title}</div>
        <table ${table} width="100%">
          ${rows.map((row, i) => {
            const cell = raw(`padding:11px 0;${i === 0 ? "" : `border-top:1px solid ${C.line};`}vertical-align:top;`);
            return html`<tr>
            <td width="34" style="${cell}">${iconHtml(row.icon)}</td>
            <td style="${cell}font:600 16px/22px ${font};color:${C.ink};word-break:break-word;"><span style="font-weight:400;font-size:14px;color:${C.muted};">${row.label}</span><br>${
              row.href ? html`<a href="${row.href}" style="color:${C.navy};font-weight:700;text-decoration:underline;">${row.value}</a>` : row.value
            }</td>
          </tr>`;
          })}
        </table>
        ${contact.note ? html`<p style="margin:6px 0 10px;font:14px/1.6 ${font};color:${C.muted};">${contact.note}</p>` : ""}
      </td></tr>
    </table>`;
}

function codeHtml(code: string): SafeHtml {
  return html`<table ${table} width="100%" style="margin:8px 0 24px;">
      <tr><td align="center" bgcolor="${C.soft}" style="background:${C.soft};border-radius:16px;padding:24px 12px;font:800 36px/1.1 ${font};letter-spacing:8px;color:${C.navy};">${code}</td></tr>
    </table>`;
}

/** What somebody wrote, as a chat bubble. */
function quoteHtml(quote: NonNullable<EmailBody["quote"]>): SafeHtml {
  return html`<table ${table} width="100%" style="margin:8px 0 24px;">
      <tr><td bgcolor="${C.soft}" style="background:${C.soft};border-radius:18px 18px 18px 4px;padding:18px 20px;">
        ${quote.label ? html`<div style="font:700 14px/1.4 ${font};color:${C.ink};margin-bottom:6px;">${quote.label}</div>` : ""}
        <div style="font:16px/1.6 ${font};color:${C.text};word-break:break-word;">${multiline(quote.text)}</div>
      </td></tr>
    </table>`;
}

function stepsHtml(steps: NonNullable<EmailBody["steps"]>): SafeHtml {
  return html`<h2 style="margin:4px 0 14px;font:700 18px/1.35 ${font};color:${C.ink};">${steps.title}</h2>
    <table ${table} width="100%" style="margin:0 0 20px;">
      ${steps.items.map(
        (step) => html`<tr>
        <td width="36" style="padding:1px 0 14px;vertical-align:top;">${iconHtml(step.icon)}</td>
        <td style="padding:0 0 14px;font:15px/1.6 ${font};color:${C.text};vertical-align:top;">${step.text}</td>
      </tr>`
      )}
    </table>`;
}

/** The website's pill with its 3 px bottom edge; the edge is the cell showing under the link. */
function buttonHtml(button: { label: string; url: string }, look: "main" | "quiet"): SafeHtml {
  const main = look === "main";
  const edge = main ? C.navyDeep : "#CDD8E3";
  const face = main ? C.navy : C.white;
  return html`<table ${table} class="btn" align="left" style="margin:0 12px 14px 0;">
      <tr><td align="center" bgcolor="${edge}" style="background:${edge};border-radius:999px;padding:${main ? "0 0 3px" : "1px 1px 3px"};">
        <a href="${safeHref(button.url)}" target="_blank" rel="noopener" style="display:block;background:${face};border-radius:999px;border:${main ? "16px" : "15px"} solid ${face};border-left-width:28px;border-right-width:28px;font:700 16px/20px ${font};color:${main ? C.white : C.navy};text-decoration:none;">${button.label}</a>
      </td></tr>
    </table>`;
}

function buttonsHtml(body: EmailBody): SafeHtml | "" {
  if (!body.button) return "";
  return html`<table ${table} width="100%" style="margin:4px 0 8px;"><tr><td>
      ${buttonHtml(body.button, "main")}
      ${body.secondary ? buttonHtml(body.secondary, "quiet") : ""}
    </td></tr></table>`;
}

function footerHtml(body: EmailBody): SafeHtml {
  const link = raw(`display:inline-block;margin-right:20px;white-space:nowrap;color:${C.navy};text-decoration:none;font-weight:600;`);
  // The team answers these questions itself, so its e-mails carry no help block.
  const help = html`<p style="margin:0 0 6px;font:700 15px/1.5 ${font};color:${C.ink};">Yardım gerekirse buradayız</p>
        <p style="margin:0 0 18px;font:14px/1.9 ${font};color:${C.muted};">
          <a href="${SITE}/yardim-merkezi" style="${link}">Yardım Merkezi</a>
          <a href="mailto:${SUPPORT_EMAIL}" style="${link}">${SUPPORT_EMAIL}</a>
          <a href="tel:+9${SUPPORT_PHONE.replace(/\D/g, "")}" style="${link}">${SUPPORT_PHONE}</a>
        </p>`;
  return html`${body.side === "Ekip" ? "" : help}
        <p style="margin:0;font:12px/1.6 ${font};color:${C.muted};">
          ${body.footer ? html`${body.footer}<br>` : ""}AhoyBoat · <a href="${SITE}" style="color:${C.muted};">www.ahoyboat.com</a>
        </p>`;
}

/** Phones: full-width buttons, tighter sides, a smaller heading. Everything else is inline. */
const PHONE_CSS = raw(`<style>
  @media (max-width:520px) {
    .page { padding:20px 20px 32px !important; }
    .title { font-size:25px !important; }
    .btn { width:100% !important; margin-right:0 !important; }
  }
</style>`);

function renderHtml(body: EmailBody): string {
  // The blanks after the preview line keep the inbox from adding the greeting to it.
  const preheader = body.preheader
    ? html`<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${body.preheader}${raw("&#8199;&#847; ".repeat(60))}</div>`
    : "";
  const page = html`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${cleanSubject(body.subject)}</title>
${PHONE_CSS}
</head>
<body style="margin:0;padding:0;background:${C.white};-webkit-text-size-adjust:100%;">
${preheader}
<table ${table} width="100%" bgcolor="${C.white}" style="background:${C.white};">
  <tr><td align="center">
    <table ${table} width="100%" style="max-width:600px;text-align:left;">
      <tr><td class="page" style="padding:32px 32px 40px;">
        <table ${table} width="100%" style="margin:0 0 28px;"><tr>
          <td><a href="${SITE}" target="_blank" rel="noopener" style="text-decoration:none;font:800 22px/1 ${font};color:${C.navy};"><img src="${asset("logo")}" width="150" height="42" alt="ahoy! boat" style="display:block;border:0;width:150px;height:42px;"></a></td>
          ${body.side ? html`<td align="right" style="font:600 14px/1 ${font};color:${C.muted};">${body.side}</td>` : ""}
        </tr></table>
        ${body.art ? html`<img src="${asset(`ahoy-${body.art}`)}" width="132" height="120" alt="" style="display:block;border:0;width:132px;height:120px;margin:0 0 16px -8px;">` : ""}
        <h1 class="title" style="margin:0 0 18px;font-family:${font};font-size:30px;line-height:1.22;font-weight:800;letter-spacing:-0.5px;color:${C.ink};word-break:break-word;">${body.heading}</h1>
        ${body.greeting ? paragraphHtml(body.greeting) : ""}
        ${(body.paragraphs ?? []).map(paragraphHtml)}
        ${body.code ? codeHtml(body.code) : ""}
        ${cardHtml(body)}
        ${body.contact ? contactHtml(body.contact) : ""}
        ${body.quote ? quoteHtml(body.quote) : ""}
        ${body.steps ? stepsHtml(body.steps) : ""}
        ${buttonsHtml(body)}
        ${
          body.link
            ? html`<p style="margin:0 0 10px;font:14px/1.6 ${font};color:${C.muted};">${body.link.text} <a href="${safeHref(body.link.url)}" target="_blank" rel="noopener" style="color:${C.navy};font-weight:600;">${body.link.label}</a></p>`
            : ""
        }
        ${(body.notes ?? []).map(
          (note) => html`<p style="margin:0 0 10px;font:14px/1.6 ${font};color:${C.muted};">${multiline(note)}</p>`
        )}
        <table ${table} width="100%" style="margin:26px 0 0;"><tr><td style="border-top:1px solid ${C.line};padding:24px 0 0;">
        ${footerHtml(body)}
        </td></tr></table>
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
  const rows: MailRow[] = [
    ...(body.card ? [{ label: body.card.label, value: body.card.title }] : []),
    ...(body.details ?? []),
    ...(body.total ? [body.total] : []),
  ];
  if (rows.length) {
    for (const row of rows) out.push(`${row.label}: ${row.value}`);
    out.push("");
  }
  const contact = body.contact ? contactRows(body.contact) : [];
  if (body.contact && contact.length) {
    out.push(`${body.contact.title}:`, ...contact.map((row) => `${row.label}: ${row.value}`));
    if (body.contact.note) out.push(body.contact.note);
    out.push("");
  }
  if (body.quote) {
    if (body.quote.label) out.push(`${body.quote.label}:`);
    out.push(...body.quote.text.split(/\r?\n/).map((line) => `> ${line}`), "");
  }
  if (body.steps) out.push(`${body.steps.title}:`, ...body.steps.items.map((step) => `- ${step.text}`), "");
  if (body.button) out.push(`${body.button.label}: ${safeHref(body.button.url)}`, "");
  if (body.button && body.secondary) out.push(`${body.secondary.label}: ${safeHref(body.secondary.url)}`, "");
  if (body.link) out.push(`${body.link.text} ${body.link.label}: ${safeHref(body.link.url)}`, "");
  for (const note of body.notes ?? []) out.push(note, "");
  out.push("—");
  if (body.footer) out.push(body.footer);
  out.push(`AhoyBoat · ${SUPPORT_EMAIL} · ${SUPPORT_PHONE}`);
  return out.join("\n");
}

export function renderEmail(body: EmailBody): RenderedEmail {
  return { subject: cleanSubject(body.subject), html: renderHtml(body), text: renderText(body) };
}
