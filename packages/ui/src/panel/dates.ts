/** Panel takvimlerinin tarih yardımcıları: "YYYY-MM-DD" metinleri üzerinde, saat dilimi kayması yok. */

export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
export const WEEKDAYS_LONG = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m, d));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};
export function todayYmd(): string {
  const n = new Date();
  return ymd(n.getFullYear(), n.getMonth(), n.getDate());
}
export const parts = (s: string) => s.split("-").map(Number) as [number, number, number];
export const addDays = (s: string, n: number) => {
  const [y, m, d] = parts(s);
  return ymd(y, m - 1, d + n);
};
export const dayCount = (a: string, b: string) => {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000) + 1;
};
/** 0 = Pazartesi */
export const weekdayIndex = (s: string) => {
  const [y, m, d] = parts(s);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
};
export const dayLabel = (s: string) => {
  const [, m, d] = parts(s);
  return `${d} ${MONTHS[m - 1]}`;
};
export function rangeLabel(start: string, end: string): string {
  if (start === end) return `${dayLabel(start)} ${WEEKDAYS_LONG[weekdayIndex(start)]}`;
  const [, m1, d1] = parts(start);
  const [, m2, d2] = parts(end);
  return m1 === m2 ? `${d1}–${d2} ${MONTHS[m2 - 1]}` : `${dayLabel(start)} – ${dayLabel(end)}`;
}
export const dateOnly = (v: string | Date) => (typeof v === "string" ? v.slice(0, 10) : v.toISOString().slice(0, 10));
