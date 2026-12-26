import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/env.js";
import { runInBackground } from "../background.js";
import type { RenderedEmail } from "./layout.js";

/**
 * Sends one e-mail through Resend's HTTP API (RESEND_API_KEY), or SMTP
 * (SMTP_HOST) when only that is configured. Without either it does nothing.
 *
 * It never throws: an e-mail is a side effect, and a booking or a message must
 * not fail because the provider is down. Callers await it (a Vercel function
 * may be frozen right after the response, so fire-and-forget would lose mail);
 * the timeout keeps that wait short.
 *
 * sendMailsReliably is for the e-mails that must arrive (booking news, messages):
 * a try that failed for a passing reason is repeated after the answer went out.
 *
 * Logs name the e-mail's tag and Resend's id, never the recipient or the key.
 */

export interface OutgoingMail extends RenderedEmail {
  to: string | string[];
  replyTo?: string;
  /** Resend sends a key once within 24 hours: retries and double clicks do not duplicate. */
  idempotencyKey?: string;
  /** Category shown in Resend, e.g. "booking-request". Letters, digits, "-" and "_". */
  tag: string;
}

export interface MailLogger {
  info(obj: object, msg: string): void;
  warn(obj: object, msg: string): void;
}

/** Pino-shaped lines on stdout/stderr, for callers without a request logger. */
export const consoleMailLogger: MailLogger = {
  info: (obj, msg) => console.log(JSON.stringify({ level: 30, time: Date.now(), ...obj, msg })),
  warn: (obj, msg) => console.warn(JSON.stringify({ level: 40, time: Date.now(), ...obj, msg })),
};

const SEND_TIMEOUT_MS = 6_000;
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;

export function mailProvider(): "resend" | "smtp" | null {
  if (env.RESEND_API_KEY) return "resend";
  if (env.SMTP_HOST) return "smtp";
  return null;
}

export function mailFrom(): string {
  if (env.MAIL_FROM) return env.MAIL_FROM;
  return env.SMTP_FROM.includes("<") ? env.SMTP_FROM : `AhoyBoat <${env.SMTP_FROM}>`;
}

export function isEmailAddress(value: string | null | undefined): value is string {
  return typeof value === "string" && value.length <= 254 && EMAIL.test(value.trim());
}

let transporter: Transporter | null = null;

function smtpTransport(): Transporter {
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE ?? env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: SEND_TIMEOUT_MS,
  });
  return transporter;
}

let warnedUnconfigured = false;

/** "retry": Resend was busy or unreachable, the same e-mail may go again. "failed": trying again cannot help. */
type Attempt = { state: "sent" } | { state: "failed" } | { state: "retry"; waitMs: number };

const RETRY_AFTER_CAP_MS = 10_000;

/** Resend's "retry-after" header (seconds), as milliseconds. */
function retryAfterMs(res: Response): number {
  const seconds = Number(res.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, RETRY_AFTER_CAP_MS) : 0;
}

export async function sendMail(mail: OutgoingMail, log: MailLogger = consoleMailLogger): Promise<boolean> {
  return (await attempt(mail, log, 1)).state === "sent";
}

async function attempt(mail: OutgoingMail, log: MailLogger, nth: number): Promise<Attempt> {
  const provider = mailProvider();
  if (!provider) {
    if (!warnedUnconfigured) {
      warnedUnconfigured = true;
      log.info({ tag: mail.tag }, "mail: no provider configured (RESEND_API_KEY or SMTP_HOST), e-mails are skipped");
    }
    return { state: "failed" };
  }

  const to = (Array.isArray(mail.to) ? mail.to : [mail.to]).map((address) => address.trim()).filter(isEmailAddress);
  if (to.length === 0) {
    log.warn({ tag: mail.tag }, "mail: no valid recipient, skipped");
    return { state: "failed" };
  }
  const replyTo = mail.replyTo ?? env.MAIL_REPLY_TO;

  try {
    if (provider === "smtp") {
      await smtpTransport().sendMail({ from: mailFrom(), to, replyTo, subject: mail.subject, html: mail.html, text: mail.text });
      log.info({ tag: mail.tag, provider }, "mail: sent");
      return { state: "sent" };
    }

    const res = await fetch(`${env.RESEND_API_URL.replace(/\/+$/, "")}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "User-Agent": "ahoy-api",
        ...(mail.idempotencyKey ? { "Idempotency-Key": mail.idempotencyKey.slice(0, 256) } : {}),
      },
      body: JSON.stringify({
        from: mailFrom(),
        to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        reply_to: replyTo,
        tags: [{ name: "category", value: mail.tag.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 256) }],
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => null)) as { id?: unknown; name?: unknown; message?: unknown } | null;
    if (!res.ok) {
      const name = typeof data?.name === "string" ? data.name : undefined;
      // Passing causes: too many requests in this second (not a used-up day or month quota), a
      // Resend fault, or - on a later try only - the first request still running under the same key.
      const passing =
        (res.status === 429 && !/quota/i.test(name ?? "")) || res.status >= 500 || (res.status === 409 && nth > 1);
      // Resend's error body names the cause (an unverified domain, a bad key, a limit).
      log.warn(
        {
          tag: mail.tag,
          status: res.status,
          name,
          detail: typeof data?.message === "string" ? data.message.slice(0, 300) : undefined,
          try: nth,
        },
        "mail: Resend did not accept the e-mail"
      );
      return passing ? { state: "retry", waitMs: retryAfterMs(res) } : { state: "failed" };
    }
    log.info({ tag: mail.tag, provider, id: typeof data?.id === "string" ? data.id : undefined, try: nth }, "mail: sent");
    return { state: "sent" };
  } catch (err) {
    // Timeouts, DNS and SMTP replies ("535 Authentication failed"); none carry the key.
    log.warn(
      { tag: mail.tag, provider, error: err instanceof Error ? err.name : "unknown", detail: err instanceof Error ? err.message.slice(0, 200) : undefined, try: nth },
      "mail: sending failed"
    );
    // A timeout or a dropped connection to Resend passes; an SMTP refusal ("535") does not.
    return provider === "resend" ? { state: "retry", waitMs: 0 } : { state: "failed" };
  }
}

/** Sends several e-mails at once; resolves when all are done, never rejects. */
export async function sendMails(mails: OutgoingMail[], log: MailLogger = consoleMailLogger): Promise<number> {
  const results = await Promise.all(mails.map((mail) => sendMail(mail, log)));
  return results.filter(Boolean).length;
}

/** Waits before the second, third and fourth try. With the 6 s timeout they fit the function's 60 s. */
export const mailRetry = { delaysMs: [1_000, 4_000, 12_000] };

const retrying = new Set<Promise<void>>();

/** Resolves once no e-mail is being tried again (tests wait on it). */
export async function mailRetriesSettled(): Promise<void> {
  while (retrying.size > 0) await Promise.all([...retrying]);
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function tryAgain(mail: OutgoingMail, waitMs: number, log: MailLogger): Promise<void> {
  let wait = waitMs;
  for (const [i, delay] of mailRetry.delaysMs.entries()) {
    await sleep(Math.max(delay, wait));
    const result = await attempt(mail, log, i + 2);
    if (result.state !== "retry") return;
    wait = result.waitMs;
  }
  log.warn({ tag: mail.tag, tries: mailRetry.delaysMs.length + 1 }, "mail: given up, Resend stayed unavailable");
}

/**
 * Like sendMails, for e-mails nobody may miss. Each e-mail is tried once before
 * this resolves; one that failed for a passing reason (Resend busy, down or
 * unreachable) is tried again in the background, so the caller's answer is not
 * held up. Only e-mails with an idempotency key are repeated: the key is what
 * keeps a try that did arrive after all from being delivered twice.
 */
export async function sendMailsReliably(mails: OutgoingMail[], log: MailLogger = consoleMailLogger): Promise<number> {
  const first = await Promise.all(mails.map((mail) => attempt(mail, log, 1)));
  for (const [i, result] of first.entries()) {
    const mail = mails[i]!;
    if (result.state !== "retry" || !mail.idempotencyKey) continue;
    const work = tryAgain(mail, result.waitMs, log);
    retrying.add(work);
    void work.finally(() => retrying.delete(work));
    runInBackground("mail-retry", () => work, {
      error: () => log.warn({ tag: mail.tag }, "mail: the retry itself failed"),
    });
  }
  return first.filter((result) => result.state === "sent").length;
}

/** One startup line in the logs: is e-mail on, and do its links point somewhere real? */
export function logMailConfig(log: MailLogger, deployed: boolean, links: { web: string; captain: string; local: boolean }): void {
  const provider = mailProvider();
  if (!provider) {
    log.info({}, "E-mail is off: set RESEND_API_KEY on the API to send booking, message and account e-mails");
    return;
  }
  log.info({ provider, from: mailFrom() }, "E-mail is on");
  if (process.env.WEB_APP_URL?.trim() && !env.WEB_APP_URL) {
    log.warn({}, "WEB_APP_URL is not an http(s) URL and is ignored: e-mail links use the first WEB_ORIGIN");
  }
  if (deployed && links.local) {
    log.warn(
      { web: links.web, captain: links.captain },
      "E-mail links point at localhost: set WEB_ORIGIN (or WEB_APP_URL) and CAPTAIN_ORIGIN (or CAPTAIN_APP_URL) on the API"
    );
  }
}
