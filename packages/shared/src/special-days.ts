/**
 * Türkiye'nin özel günleri: milli ve resmi bayramlar, dini bayramlar, yılbaşı, Sevgililer Günü gibi günler.
 * İstanbul teknelerinin kaptanı bu günlere takvimden ayrı fiyat verir; fiyatın kendisi gün fiyatı
 * olarak saklanır (boat_seasonal_prices), burada yalnız günlerin adı ve tarihi durur.
 */

export interface SpecialDay {
  /** "2027-kurban-bayrami" */
  id: string;
  name: string;
  /** "2027-05-16"; tek günlüklerde start === end. */
  start: string;
  end: string;
}

const FIXED: Array<[slug: string, name: string, monthDay: string]> = [
  ["yeni-yil", "Yeni yılın ilk günü", "01-01"],
  ["sevgililer-gunu", "Sevgililer Günü", "02-14"],
  ["kadinlar-gunu", "Dünya Kadınlar Günü", "03-08"],
  ["23-nisan", "Ulusal Egemenlik ve Çocuk Bayramı", "04-23"],
  ["1-mayis", "Emek ve Dayanışma Günü", "05-01"],
  ["19-mayis", "Atatürk'ü Anma, Gençlik ve Spor Bayramı", "05-19"],
  ["15-temmuz", "Demokrasi ve Milli Birlik Günü", "07-15"],
  ["30-agustos", "Zafer Bayramı", "08-30"],
  ["29-ekim", "Cumhuriyet Bayramı", "10-29"],
  ["yilbasi-gecesi", "Yılbaşı gecesi", "12-31"],
];

/**
 * Dini bayramların ilk günü, Diyanet'in dini günler listelerinden (vakithesaplama.diyanet.gov.tr, 2026-12-26'da bakıldı).
 * Listede olmayan yıl için bayram gösterilmez, tahmin yürütülmez: 2030'dan önce yeni yıllar eklenmeli.
 */
const RELIGIOUS: Record<number, { ramazan: string; kurban: string }> = {
  2026: { ramazan: "2026-03-20", kurban: "2026-05-27" },
  2027: { ramazan: "2027-03-09", kurban: "2027-05-16" },
  2028: { ramazan: "2028-02-26", kurban: "2028-05-05" },
  2029: { ramazan: "2029-02-14", kurban: "2029-04-24" },
  2030: { ramazan: "2030-02-04", kurban: "2030-04-13" },
};

const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const plusDays = (day: string, n: number) => iso(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000);

/** Ayın n'inci pazarı (month: 1-12). */
function nthSunday(year: number, month: number, n: number): string {
  const weekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return iso(Date.UTC(year, month - 1, 1 + ((7 - weekday) % 7) + (n - 1) * 7));
}

/** Bir takvim yılının özel günleri, tarih sırasıyla. */
export function specialDaysOf(year: number): SpecialDay[] {
  const one = (slug: string, name: string, day: string, length = 1): SpecialDay => ({
    id: `${year}-${slug}`,
    name,
    start: day,
    end: plusDays(day, length - 1),
  });
  const religious = RELIGIOUS[year];
  return [
    ...FIXED.map(([slug, name, monthDay]) => one(slug, name, `${year}-${monthDay}`)),
    one("anneler-gunu", "Anneler Günü", nthSunday(year, 5, 2)),
    one("babalar-gunu", "Babalar Günü", nthSunday(year, 6, 3)),
    ...(religious
      ? [one("ramazan-bayrami", "Ramazan Bayramı", religious.ramazan, 3), one("kurban-bayrami", "Kurban Bayramı", religious.kurban, 4)]
      : []),
  ].sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end));
}

/** `today`den başlayarak bir yıl içindeki özel günler; sürmekte olan bayram da listededir. */
export function upcomingSpecialDays(today: string): SpecialDay[] {
  const year = Number(today.slice(0, 4));
  const limit = `${year + 1}${today.slice(4)}`;
  return [...specialDaysOf(year), ...specialDaysOf(year + 1)].filter((d) => d.end >= today && d.start < limit);
}
