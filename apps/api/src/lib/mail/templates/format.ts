/** Turkish formatting shared by the e-mail templates. */

export const RENTAL_TYPE_LABEL: Record<string, string> = {
  HOURLY: "Saatlik",
  DAILY: "Günlük",
  WEEKLY: "Haftalık",
  STAY: "Konaklamalı",
};

// Booking days are stored as midnight UTC, so they are formatted in UTC: a
// server or reader in another zone must not move the day.
const LONG_DAY = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SHORT_DAY = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });
// A deadline is a real moment, so it is shown on the Turkish clock.
const MOMENT = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
const TURKISH_DAY = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
/** "16 Ocak 14:30" */
export const deadline = (d: Date): string => MOMENT.format(d);
/** "26 Ocak 2027": the Turkish calendar day of a real moment. */
export const day = (d: Date): string => TURKISH_DAY.format(d);
const AMOUNT = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

const sameDay = (a: Date, b: Date) => a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
const HHMM = /^\d{1,2}:\d{2}$/;

/** "12 Haziran 2027 Cumartesi, 10:00–14:00" or "12 Haziran 2027 → 15 Haziran 2027". */
export function bookingWhen(b: { startDate: Date; endDate: Date; startTime?: string | null; endTime?: string | null }): string {
  if (sameDay(b.startDate, b.endDate)) {
    const hours =
      b.startTime && HHMM.test(b.startTime) ? `, ${b.startTime}${b.endTime && HHMM.test(b.endTime) ? `–${b.endTime}${b.endTime <= b.startTime ? " (ertesi gün)" : ""}` : ""}` : "";
    return `${LONG_DAY.format(b.startDate)}${hours}`;
  }
  return `${DAY.format(b.startDate)} → ${DAY.format(b.endDate)}`;
}

/** "12 Haziran" or "12 Haziran – 15 Haziran", for subjects and preview lines. */
export function bookingWhenShort(b: { startDate: Date; endDate: Date }): string {
  return sameDay(b.startDate, b.endDate) ? SHORT_DAY.format(b.startDate) : `${SHORT_DAY.format(b.startDate)} – ${SHORT_DAY.format(b.endDate)}`;
}

export function money(amount: number | null | undefined, currency: string | null | undefined): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount) || amount <= 0) return null;
  const code = (currency || "TRY").toUpperCase();
  return `${AMOUNT.format(amount)} ${code === "TRY" ? "TL" : code}`;
}

/** The short reference shown to people: the last 8 characters, upper case. */
export function reference(id: string): string {
  return `#${id.slice(-8).toUpperCase()}`;
}

/** "Ayşe" from "Ayşe Yılmaz"; null when there is no usable name. */
export function firstName(name: string | null | undefined): string | null {
  const first = name?.trim().split(/\s+/)[0];
  return first && first.length <= 40 ? first : null;
}

/** "Merhaba Ayşe," / "Merhaba kaptan," / "Merhaba,". */
export function hello(name: string | null | undefined, fallback?: string): string {
  const who = firstName(name) ?? fallback;
  return who ? `Merhaba ${who},` : "Merhaba,";
}

/** At most `max` characters, cut on a word where possible. */
export function excerpt(text: string, max: number): string {
  const flat = text.trim();
  const chars = Array.from(flat);
  if (chars.length <= max) return flat;
  const cut = chars.slice(0, max).join("");
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
