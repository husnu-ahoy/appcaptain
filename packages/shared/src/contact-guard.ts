/**
 * Attempts to leave AhoyBoat in what a guest and a captain write to each other:
 * phone numbers (typed, spelled out, split up), e-mail addresses, links, social
 * handles, messaging apps, asking for a number, IBANs, asking for money and
 * offers to take the booking outside AhoyBoat.
 *
 * Until a booking stands the two sides talk only here and nobody asks for
 * money: contact cards go out by themselves at approval, and the approval mail
 * tells the two sides to settle payment and meeting details with each other.
 * So after approval a phone or an IBAN passes (the reader of an IBAN gets a
 * caution, see `asksForMoney`); only the offer to go around AhoyBoat stays
 * refused (see `blockedLeak`). The same function runs in the API (which
 * decides) and in the message boxes (which warn before sending), so both agree.
 *
 * Rules err on the side of ordinary talk: prices, dates, times, guest counts and
 * listing numbers must pass. Every rule here has a test in contact-guard.test.ts.
 */

export const CONTACT_LEAK_KINDS = ["PHONE", "EMAIL", "LINK", "HANDLE", "APP", "CONTACT_REQUEST"] as const;
/**
 * IBAN, DIRECT_PAYMENT: account details or "send it to me", refused until the booking stands.
 * OFF_PLATFORM_PAYMENT: "komisyonsuz", "AhoyBoat dışında anlaşalım", refused always.
 */
export const PAYMENT_LEAK_KINDS = ["IBAN", "DIRECT_PAYMENT", "OFF_PLATFORM_PAYMENT"] as const;
export type ContactLeakKind = (typeof CONTACT_LEAK_KINDS)[number] | (typeof PAYMENT_LEAK_KINDS)[number];

export type LeakBlockCode = "CONTACT_BLOCKED" | "PAYMENT_BLOCKED";

/** What the sender reads; the web app has its own texts per language under the same codes. */
export const LEAK_BLOCK_TEXT: Record<LeakBlockCode, string> = {
  CONTACT_BLOCKED:
    "Telefon, e-posta, sosyal medya hesabı ya da bağlantı paylaşılamaz. Rezervasyon onaylanınca iletişim bilgileri iki tarafa da otomatik gönderilir. Mesajını düzenleyip tekrar gönder.",
  PAYMENT_BLOCKED:
    "Rezervasyon onaylanmadan IBAN paylaşılamaz ve ödeme istenemez. Rezervasyonu AhoyBoat dışında yapmak da önerilemez. Mesajını düzenleyip tekrar gönder.",
};

const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD\uFE0F\u20E3'’`´]/g;

/** Lower case, full-width and keycap digits as plain digits, no invisible characters, plain a-z letters. */
function plainText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(INVISIBLE, "")
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", $: "s" };
/** "wh4ts4pp" → "whatsapp"; a plain number stays a number. */
const unleet = (word: string) => (/[a-z]/.test(word) ? word.replace(/[013457$]/g, (c) => LEET[c]!) : word);

/** Words of a message; "w h a t s a p p" and "w.h.a.t.s.a.p.p" are read as one word. */
function wordsOf(plain: string): string[] {
  const typed = plain.split(/[^a-z0-9@$]+/).filter(Boolean).map(unleet);
  return typed
    .join(" ")
    .replace(/(?<![a-z0-9])[a-z](?: [a-z]){2,}(?![a-z0-9])/g, (run) => run.replaceAll(" ", ""))
    .split(" ")
    .filter(Boolean);
}

/* ------------------------------ phone numbers ------------------------------ */

const UNITS = new Map(Object.entries({
  sifir: "0", bir: "1", iki: "2", uc: "3", dort: "4", bes: "5", alti: "6", yedi: "7", sekiz: "8", dokuz: "9",
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
}));
const TENS = new Map(Object.entries({
  on: "1", yirmi: "2", otuz: "3", kirk: "4", elli: "5", altmis: "6", yetmis: "7", seksen: "8", doksan: "9",
}));
/** One to nine: what can follow "yüz" or a ten. */
const unitAfter = (word: string) => (word === "sifir" || word === "zero" ? undefined : UNITS.get(word));

/** "sıfır beş yüz otuz iki" → "0 532": numbers that are read out become digits. */
function spelledDigits(plain: string): string {
  const parts = plain.split(/(\s+)/);
  const bare = (i: number) => (parts[i] ?? "").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
  const out: string[] = [];
  let i = 0;
  // Even indexes are words, odd ones the white space between them.
  const next = (from: number) => from + 2;
  while (i < parts.length) {
    const word = bare(i);
    const hundredNext = unitAfter(word) !== undefined && bare(next(i)) === "yuz";
    if (word === "yuz" || hundredNext) {
      let digits = hundredNext ? unitAfter(word)! : "1";
      let at = hundredNext ? next(i) : i;
      const tens = TENS.get(bare(next(at)));
      if (tens) at = next(at);
      const unit = unitAfter(bare(next(at)));
      if (unit) at = next(at);
      digits += (tens ?? "0") + (unit ?? "0");
      out.push(digits);
      i = at + 1;
    } else if (TENS.has(word)) {
      const unit = unitAfter(bare(next(i)));
      out.push(TENS.get(word)! + (unit ?? "0"));
      i = unit ? next(i) + 1 : i + 1;
    } else if (UNITS.has(word)) {
      out.push(UNITS.get(word)!);
      i += 1;
    } else {
      out.push(parts[i]!);
      i += 1;
    }
  }
  return out.join("");
}

/**
 * Dates and prices are numbers too; they are taken out before looking for a phone.
 * A price counts only when it is short and does not continue a run of digits:
 * "0532 123 45 67 TL" and "05321234567 tl" stay phones.
 */
function withoutOrdinaryNumbers(text: string): string {
  return text
    // 12.05.2027, 12/05/27; not when it continues a run of digits ("0532 12.05.27").
    .replace(/(?<!\d[\s.\-()/_*,|:]*)\b(?:0?[1-9]|[12]\d|3[01])[./](?:0?[1-9]|1[0-2])[./](?:(?:19|20)\d{2}|\d{2})\b/g, " x ")
    .replace(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g, " x ")
    .replace(/(?:₺|\$|€)\s*\d[\d.,]*/g, " x ")
    .replace(/(?<!\d[\s.\-()/_*,|:]*)\b\d[\d.,]*\s*(?:tl|try|lira|euro|eur|usd|dolar|bin)\b/g, (amount) =>
      amount.replace(/\D/g, "").length >= 9 ? amount : " x "
    );
}

/** A run of digits with only separators between them: "0532 123-45.67", "+90(532)1234567". */
const DIGIT_RUN = /\+?\d(?:[\s.\-()/_*,|:]*\d)+/g;

function looksLikePhone(run: string): boolean {
  const groups = run.match(/\d+/g) ?? [];
  const digits = groups.join("");
  if (digits.length < 10) return false;
  if (run.startsWith("+") || digits.startsWith("00")) return true;
  if (groups.some((g) => g.length >= 10)) return true;
  // Turkish mobile (5xx xxx xx xx, with or without 0 or 90) and area codes with the leading 0.
  if (/(?:^|90|0)5\d{9}/.test(digits) || /0[2348]\d{9}/.test(digits)) return true;
  return groups.some((g) => g.length >= 7);
}

function hasPhone(plain: string): boolean {
  const text = withoutOrdinaryNumbers(spelledDigits(plain))
    // "o5e2" style: the letter o standing in for a zero.
    .replace(/(?<=\d)o(?=\d)/g, "0")
    .replace(/(?<![a-z0-9])o(?=5\d)/g, "0");
  return (text.match(DIGIT_RUN) ?? []).some(looksLikePhone);
}

/* ------------------------------ e-mail, links, handles ------------------------------ */

const EMAIL_PATTERNS = [
  /[a-z0-9][a-z0-9._%+-]*\s*@\s*[a-z0-9-]+(?:\s*\.\s*[a-z0-9-]+)*\s*\.\s*[a-z]{2,}/,
  /[a-z0-9._%+-]+\s*[[({<]\s*(?:at|et)\s*[\])}>]\s*[a-z0-9-]+/,
  /\b[a-z0-9._-]{2,}\s+(?:at|et|kuyruklu a)\s+[a-z0-9-]+\s*(?:\.|\bnokta\b|\bdot\b)\s*(?:com|net|org)\b/,
  /\b(?:g-?mail|hotmail|yahoo|icloud|yandex|protonmail)/,
  /\boutlook\s*(?:\.|\bnokta\b|\bdot\b)\s*com\b/,
];

const OWN_SITE = /^(?:www\.)?ahoyboat$/;
/** "ornek.com", "ornek . com", "ornek nokta com". Words that are also Turkish ("site", "net") count only right after the dot. */
const DOMAIN = /\b([a-z0-9][a-z0-9-]+)\s*(?:\.\s*(?:com|org)|\b(?:nokta|dot)\s+(?:com|org|net))\b/g;
const ATTACHED_DOMAIN = /\b([a-z0-9][a-z0-9-]+)\.(?:com|org|net|io|app|link|info|biz|xyz|site|online|shop|store|bio|tr|me|co)\b/g;
const SHORT_LINKS = /\b(?:wa\.me|t\.me|bit\.ly|linktr\.ee|instagr\.am|fb\.me|m\.me|goo\.gl|tinyurl\.com)\b/;

function hasLink(plain: string): boolean {
  if (/\bhttps?:\/\/(?!(?:www\.)?ahoyboat\.com\b)/.test(plain)) return true;
  if (SHORT_LINKS.test(plain)) return true;
  const foreign = (pattern: RegExp) =>
    [...plain.matchAll(pattern)].some((m) => !OWN_SITE.test(m[1]!.replace(/\s+/g, "")));
  if (foreign(DOMAIN) || foreign(ATTACHED_DOMAIN)) return true;
  return /\bwww\s*\.\s*(?!ahoyboat\b)[a-z0-9-]+/.test(plain);
}

const HANDLE = /(?:^|[^a-z0-9._%+-])@\s?[a-z0-9._]{3,}/;

/* ------------------------------ apps and social networks ------------------------------ */

/** Messaging apps: there is no reason to name one before a booking stands. */
const APP_STARTS = [
  "whatsap", "watsap", "whatsup", "watsup", "vatsap", "wassap", "whatapp", "wapp", "telegram", "viber", "skype",
  "discord", "snapchat", "wechat", "messenger", "imessage", "facetime", "botim",
];
const SUFFIX = "(?:[dt][ae]n?|y[ae]|[ae]|m|n|si|miz|niz)?";
const APP_WORDS = new RegExp(`^(?:wp|dm)${SUFFIX}$`);

/** Social networks are fine to mention ("Instagram'da gördüm"); with one of the words below they are a way out. */
const SOCIAL = [
  /^instagram/, new RegExp(`^insta${SUFFIX}$`), /^facebook/, new RegExp(`^(?:face|fb|ig)${SUFFIX}$`), /^tiktok/, /^twitter/,
  /^linkedin/, /^youtube/, new RegExp(`^(?:snap|signal|bip)${SUFFIX}$`), /^medya/,
];
/** "instagramım", "instamız": my or your account is an invitation by itself. */
const SOCIAL_OWN = [/^(?:instagram|facebook|tiktok|twitter|linkedin|youtube)(?:im|in|um|un)/, /^insta(?:m|mi|miz|mizi|miza|ni|niz|nizi|niza)$/];
/** "insta: kaptanali", "ig = …": a name right after the network. */
const SOCIAL_NAMED = /\b(?:instagram|insta|ig|facebook|face|fb|tiktok|twitter|snap|telegram|tg)\s*[:=@]\s*\S/;
const SOCIAL_INTENT = [
  "yaz", "ekle", "takip", "ulas", "bul", "bak", "arat", "hesab", "hesap", "adres", "profil", "sayfa", "kullanici", "mesaj",
  "iletisim", "konus", "gorus", "adim", "ismim", "nick", "add", "follow", "find", "message", "text", "reach", "contact",
  "handle", "username", "account", "page", "write",
];

function hasApp(words: string[], plain: string): boolean {
  if (words.some((w) => APP_STARTS.some((s) => w.startsWith(s)) || APP_WORDS.test(w))) return true;
  if (` ${words.join(" ")} `.includes(" whats app")) return true;
  if (SOCIAL_NAMED.test(plain) || words.some((w) => SOCIAL_OWN.some((p) => p.test(w)))) return true;
  if (!words.some((w) => SOCIAL.some((p) => p.test(w)))) return false;
  return words.some((w) => SOCIAL_INTENT.some((s) => w.startsWith(s)));
}

/* ------------------------------ asking for a number ------------------------------ */

/** "ilan numaranız", "rezervasyon numaram": numbers that are not a phone. */
const OTHER_NUMBERS = new Set([
  "ilan", "rezervasyon", "takip", "siparis", "iskele", "kapi", "plaka", "ruhsat", "belge", "koltuk", "tekne", "bilet", "onay", "kod",
]);
const PHONE_WORDS = ["telefon", "tel", "cep", "gsm", "iletisim"];
const GIVE = ["ver", "birak", "yaz", "gonder", "ilet", "paylas", "atar", "atin", "atsan", "atay"];
const TALK = [
  "gorus", "konus", "anlas", "hallet", "ulas", "numara", "ver", "yaz", "birak", "paylas", "ilet", "alabil", "alayim", "alalim",
  "ogren", "rica",
];
const CALL = /^ara(?:$|r|y|bil|mak|ma[yz]|di)|^ariy/;
const CALL_PHRASES = [
  /\b(?:beni|bizi|sizi|seni)\s+ar(?:a(?:\b|r|y|bil|s[ai]n)|iy)/,
  /\bara(?:yin|yiniz|sana|saniz)\b/,
  /\barar\s+mi/,
  /\b(?:call me|text me|my number|your number|phone number|cell number|mobile number|give me a call|reach me at|contact me at)\b/,
];

function asksForContact(words: string[], plain: string): boolean {
  if (CALL_PHRASES.some((p) => p.test(plain))) return true;
  return words.some((word, i) => {
    const before = [words[i - 1] ?? "", words[i - 2] ?? ""];
    const afterNext = words[i + 1] ?? "";
    if (word.startsWith("numara")) {
      if (PHONE_WORDS.some((p) => before.some((b) => b.startsWith(p)))) return true;
      if (OTHER_NUMBERS.has(before[0]!)) return false;
      if (/^numara(?:m|n|niz|miz)/.test(word)) return true;
      return word === "numara" && (afterNext === "at" || GIVE.some((g) => afterNext.startsWith(g)));
    }
    if (word === "no" && ["telefon", "tel", "cep", "gsm"].some((p) => before[0]!.startsWith(p))) return true;
    // "mail adresinizi yazın", "e-posta atın"; "onay maili gelmedi" passes.
    const mail = word.startsWith("mail") || word.startsWith("email") || word.startsWith("eposta") || (word === "posta" && before[0] === "e");
    if (mail) {
      const around = words.slice(Math.max(0, i - 3), i + 4).filter((_, at) => at !== Math.min(i, 3));
      return around.some((w) => w === "at" || w.startsWith("adres") || GIVE.some((g) => w.startsWith(g)));
    }
    if (word.startsWith("telefon") || word === "gsm") {
      const around = words.slice(Math.max(0, i - 3), i + 4).filter((_, at) => at !== Math.min(i, 3));
      return around.some((w) => TALK.some((t) => w.startsWith(t)) || CALL.test(w));
    }
    return false;
  });
}

/* ------------------------------ payment outside the platform ------------------------------ */

const IBAN = /\btr\s*\d{2}(?:\s*\d){20,24}\b/;
/** Going around AhoyBoat: refused in every state of the booking. */
const OFF_PLATFORM = [
  "disaridan ode", "disaridan hallet", "disaridan anlas", "disarida anlas", "site disi", "siteden bagimsiz", "platform disi",
  "uygulama disi", "ahoy disi", "ahoyboat disi", "ahoysuz", "ahoyboatsuz", "komisyonsuz", "komisyon odeme", "komisyon verme",
  "komisyondan kurtul", "aracisiz", "off platform", "off the platform", "outside the platform", "outside ahoy",
  "avoid the fee", "avoid commission", "avoid the commission", "without ahoy",
];
/** Asking for money or naming where to send it: refused until the booking stands, when payment is settled. */
const DIRECT_PAYMENT = [
  "bana havale", "bana eft", "hesabima at", "hesabima gonder", "hesabima yolla", "hesabima yatir", "hesap numaram",
  "kaporayi bana", "kaparoyu bana", "elden kapora", "papara", "western union", "usdt", "kripto", "pay me directly",
  "pay directly", "send the deposit",
];

/* ------------------------------ the check ------------------------------ */

/** Every kind of way out found in a text, in a fixed order; empty when there is none. */
export function findContactLeaks(text: string): ContactLeakKind[] {
  const plain = plainText(text);
  if (!plain.trim()) return [];
  const words = wordsOf(plain);
  const line = ` ${words.join(" ")} `;
  const found: ContactLeakKind[] = [];

  const iban = IBAN.test(plain) || words.some((w) => w.startsWith("iban"));
  if (hasPhone(iban ? plain.replace(IBAN, " x ") : plain)) found.push("PHONE");
  if (EMAIL_PATTERNS.some((p) => p.test(plain))) found.push("EMAIL");
  if (hasLink(plain)) found.push("LINK");
  if (HANDLE.test(plain)) found.push("HANDLE");
  if (hasApp(words, plain)) found.push("APP");
  if (asksForContact(words, plain)) found.push("CONTACT_REQUEST");
  if (iban) found.push("IBAN");
  if (DIRECT_PAYMENT.some((p) => line.includes(` ${p}`))) found.push("DIRECT_PAYMENT");
  if (OFF_PLATFORM.some((p) => line.includes(` ${p}`))) found.push("OFF_PLATFORM_PAYMENT");
  return found;
}

/**
 * A delivered message that names an account or asks for money (possible only
 * once the booking stands). The reader is told to check the receiver's name first.
 */
export function asksForMoney(text: string): boolean {
  return findContactLeaks(text).some((kind) => kind === "IBAN" || kind === "DIRECT_PAYMENT");
}

const isPayment = (kind: ContactLeakKind) => (PAYMENT_LEAK_KINDS as readonly string[]).includes(kind);

/**
 * Whether a text may be sent. `contactShared` is true once the booking of the
 * conversation stands (guestContactVisible): the two sides already hold each
 * other's phone and e-mail then and settle the payment between them, so only
 * the offer to go around AhoyBoat is still refused.
 */
export function blockedLeak(text: string, opts: { contactShared: boolean }): { code: LeakBlockCode; kinds: ContactLeakKind[] } | null {
  const kinds = findContactLeaks(text);
  if (kinds.includes("OFF_PLATFORM_PAYMENT")) return { code: "PAYMENT_BLOCKED", kinds };
  if (opts.contactShared || kinds.length === 0) return null;
  return { code: kinds.some(isPayment) ? "PAYMENT_BLOCKED" : "CONTACT_BLOCKED", kinds };
}

/** A display name may not carry a phone number or an address either. */
export function safeDisplayName(name: string, fallback: string): string {
  return findContactLeaks(name).length > 0 ? fallback : name;
}
