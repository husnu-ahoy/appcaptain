/**
 * How many digits a phone field takes. The website and the captain panel check
 * numbers with libphonenumber; this is the plain rule for the API and simple fields.
 */

/** Digits of a Turkish number without the country code and the leading zero: 532 123 45 67. */
export const TR_PHONE_DIGITS = 10;
/** The longest number in the world, country code included (E.164). */
export const MAX_PHONE_DIGITS = 15;

/** The most digits this text may hold, by how it starts: "+90…", "90…"/"0…"/"5…" or another country. */
function maxDigits(text: string): number {
  const digits = text.replace(/\D/g, "");
  if (/^\s*(\+|00)/.test(text)) return /^(00)?90/.test(digits) ? TR_PHONE_DIGITS + digits.indexOf("90") + 2 : MAX_PHONE_DIGITS;
  return digits.startsWith("0") ? TR_PHONE_DIGITS + 1 : digits.startsWith("90") ? TR_PHONE_DIGITS + 2 : TR_PHONE_DIGITS;
}

/** What may stand in a phone box: digits and their separators, cut where the number is full. */
export function limitPhoneText(text: string): string {
  const max = maxDigits(text);
  let seen = 0;
  return [...text]
    .filter((c) => (/\d/.test(c) ? ++seen <= max : /[+\s()-]/.test(c) && seen < max))
    .join("");
}

/** Not longer than a phone number can be. */
export const phoneFits = (text: string): boolean => text.replace(/\D/g, "").length <= maxDigits(text);
