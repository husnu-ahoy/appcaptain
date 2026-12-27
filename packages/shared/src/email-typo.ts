/**
 * "gmial.com → gmail.com": a likely typo in the domain of an e-mail address.
 *
 * Only a suggestion for the sign-up form; the address is never changed without
 * the person's click, and an unknown domain (a company address) is never an error.
 */

/** Mail providers people sign up with most often. */
const COMMON_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.co.uk",
  "outlook.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.co.uk",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "yandex.com",
  "yandex.ru",
  "mail.ru",
  "proton.me",
  "protonmail.com",
  "gmx.de",
  "gmx.net",
  "web.de",
  "aol.com",
  "mynet.com",
];

const KNOWN = new Set(COMMON_DOMAINS);

/** Two-letter endings that are almost always a mistyped ".com" ("gmail.co"). */
const COM_TYPOS = new Set(["co", "cm", "om"]);

/** Edit distance where swapping two neighbouring letters counts as one edit. */
function distance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}

const splitDomain = (domain: string) => {
  const dot = domain.indexOf(".");
  const ending = dot < 0 ? "" : domain.slice(dot + 1);
  return { name: dot < 0 ? domain : domain.slice(0, dot), ending, last: ending.slice(ending.lastIndexOf(".") + 1) };
};

/**
 * The address with its domain corrected, or null when the domain looks right
 * (or is simply not one of the common providers).
 */
export function suggestEmailCorrection(email: string): string | null {
  const value = email.trim();
  const at = value.lastIndexOf("@");
  if (at < 1 || at === value.length - 1) return null;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1).toLowerCase();
  if (KNOWN.has(domain)) return null;

  const typed = splitDomain(domain);
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const candidate of COMMON_DOMAINS) {
    const known = splitDomain(candidate);
    // The same provider in another country ("yandex.ua", "hotmail.de", "yahoo.co.jp",
    // "outlook.com.tr") is a real address: only endings that are a mistyped ".com" count.
    const otherCountry = typed.last.length === 2 && typed.last !== known.last;
    if (typed.name === known.name && otherCountry && !(known.ending === "com" && COM_TYPOS.has(typed.ending))) {
      continue;
    }
    const d = distance(domain, candidate);
    const limit = candidate.length <= 8 ? 1 : 2;
    if (d <= limit && d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best ? `${local}@${best}` : null;
}

/**
 * Apple's "Hide My Email" address. It works for our mail, but its first half is
 * random letters, so it must never stand in for a person's name.
 */
export function isPrivateRelayEmail(email: string | null | undefined): boolean {
  return /@privaterelay\.appleid\.com$/i.test(email?.trim() ?? "");
}
