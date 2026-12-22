import { promises as dns } from "node:dns";

/**
 * Can the domain of an e-mail address receive mail at all? A DNS lookup only:
 * no mail is sent and no mailbox is probed.
 *
 * - "ok": the domain has mail servers (MX), or an address record that mail
 *   falls back to when there is no MX (RFC 5321 §5.1).
 * - "no-mail": the domain does not exist, or says it takes no mail (null MX,
 *   RFC 7505), or has neither MX nor address records.
 * - "unknown": DNS did not answer in time or failed; callers must let the
 *   address through.
 */
export type MailDomainStatus = "ok" | "no-mail" | "unknown";

export interface MailDnsResolver {
  resolveMx(domain: string): Promise<Array<{ exchange: string; priority: number }>>;
  resolve4(domain: string): Promise<string[]>;
  resolve6(domain: string): Promise<string[]>;
}

const LOOKUP_TIMEOUT_MS = 3000;
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;

/** Lower-case host name with at least one dot and a letter-first ending. */
const DOMAIN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

export function mailDomainOf(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const domain = email.slice(at + 1).trim().toLowerCase().replace(/\.$/, "");
  return DOMAIN.test(domain) ? domain : null;
}

/** "Domain does not exist" vs "exists but has no records of this type". */
const NOT_FOUND = new Set(["ENOTFOUND", "NXDOMAIN"]);
const NO_DATA = new Set(["ENODATA"]);

const codeOf = (err: unknown) => (err as { code?: string } | null)?.code ?? "";

function withTimeout<T>(step: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(Object.assign(new Error("dns timeout"), { code: "ETIMEOUT" })), LOOKUP_TIMEOUT_MS);
    step.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function hasAddressRecord(resolver: MailDnsResolver, domain: string): Promise<boolean | null> {
  const results = await Promise.allSettled([withTimeout(resolver.resolve4(domain)), withTimeout(resolver.resolve6(domain))]);
  if (results.some((r) => r.status === "fulfilled" && r.value.length > 0)) return true;
  const quiet = results.every(
    (r) => r.status === "fulfilled" || NOT_FOUND.has(codeOf(r.reason)) || NO_DATA.has(codeOf(r.reason))
  );
  return quiet ? false : null;
}

export async function lookupMailDomain(domain: string, resolver: MailDnsResolver = dns): Promise<MailDomainStatus> {
  try {
    const records = await withTimeout(resolver.resolveMx(domain));
    // A null MX ("0 .", shown as an empty exchange) means "this domain takes no mail".
    const usable = records.filter((r) => r.exchange !== "" && r.exchange !== ".");
    if (usable.length > 0) return "ok";
    if (records.length > 0) return "no-mail";
  } catch (err) {
    const code = codeOf(err);
    if (NOT_FOUND.has(code)) return "no-mail";
    if (!NO_DATA.has(code)) return "unknown";
  }
  // The domain exists but lists no MX: mail goes to its address record, if any.
  const address = await hasAddressRecord(resolver, domain);
  return address === null ? "unknown" : address ? "ok" : "no-mail";
}

/** The resolver the route uses; tests swap it for a fake one (no network in tests). */
export const mailDns: { resolver: MailDnsResolver } = { resolver: dns };

const cache = new Map<string, { status: MailDomainStatus; at: number }>();

/** lookupMailDomain with a short per-instance cache; "unknown" is never cached. */
export async function checkMailDomain(domain: string): Promise<MailDomainStatus> {
  const hit = cache.get(domain);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.status;
  const status = await lookupMailDomain(domain, mailDns.resolver);
  if (status !== "unknown") {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(domain, { status, at: Date.now() });
  }
  return status;
}

/** Tests only: forget cached answers. */
export function clearMailDomainCache() {
  cache.clear();
}
