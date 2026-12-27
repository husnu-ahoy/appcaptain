/**
 * "Tekne Özellikleri" sayıları açılır listeden seçilir. Bu dosya o
 * listelerin seçeneklerini üretir. Kayıtlı değer listede yoksa (eski kayıt, ondalıklı
 * boy) en üste kendi seçeneği olarak eklenir, böylece hiçbir değer kaybolmaz.
 */

export interface NumberOption {
  value: string;
  label: string;
}

/** Açılır listeyle sorulan alanlar ve sırası. */
export const SELECT_NUMBER_FIELD_KEYS = [
  "capacity",
  "year_of_manufacture",
  "year_of_refit",
  "length_ft_m",
  "beam_width",
  "draft",
  "number_of_engines",
] as const;

export function isSelectNumberFieldKey(key: string): boolean {
  return (SELECT_NUMBER_FIELD_KEYS as readonly string[]).includes(key);
}

const range = (from: number, to: number, step: number): number[] => {
  const out: number[] = [];
  // Ondalık adımlarda birikme hatası olmasın diye onda bire yuvarlanır.
  for (let i = 0; from + i * step <= to + 1e-9; i++) out.push(Math.round((from + i * step) * 10) / 10);
  return out;
};

const metre = (n: number) => `${String(n).replace(".", ",")} m`;

export const EARLIEST_BOAT_YEAR = 1950;

export function numberOptionsFor(
  key: string,
  values: Record<string, string>,
  /** İstanbul ilanında tekne boyu buçuksuz, tam metre seçilir. */
  { wholeLength = false, now = new Date() }: { wholeLength?: boolean; now?: Date } = {}
): NumberOption[] {
  const thisYear = now.getFullYear();
  switch (key) {
    case "capacity":
      return [...range(1, 50, 1), ...range(55, 100, 5), ...range(110, 300, 10)].map((n) => ({
        value: String(n),
        label: `${n} kişi`,
      }));
    case "year_of_manufacture":
      return range(EARLIEST_BOAT_YEAR, thisYear, 1)
        .reverse()
        .map((n) => ({ value: String(n), label: String(n) }));
    case "year_of_refit": {
      const built = Number(values.year_of_manufacture);
      const from = Number.isFinite(built) && built >= EARLIEST_BOAT_YEAR && built <= thisYear ? built : EARLIEST_BOAT_YEAR;
      return range(from, thisYear, 1)
        .reverse()
        .map((n) => ({ value: String(n), label: String(n) }));
    }
    case "length_ft_m":
      return (wholeLength ? range(4, 80, 1) : [...range(4, 30, 0.5), ...range(31, 80, 1)]).map((n) => ({ value: String(n), label: metre(n) }));
    case "beam_width":
      return range(1.5, 15, 0.5).map((n) => ({ value: String(n), label: metre(n) }));
    case "draft":
      return range(0.3, 5, 0.1).map((n) => ({ value: String(n), label: metre(n) }));
    case "number_of_engines":
      return range(1, 6, 1).map((n) => ({ value: String(n), label: String(n) }));
    default:
      return [];
  }
}

/** Seçili değeri listedeki seçeneğe eşler ("12.50" → "12.5"); listede yoksa kendi seçeneğini ekler. */
export function withStoredValue(
  key: string,
  options: NumberOption[],
  stored: string
): { options: NumberOption[]; selected: string } {
  const raw = stored.trim();
  if (!raw) return { options, selected: "" };
  const n = Number(raw.replace(",", "."));
  const match = Number.isFinite(n) ? options.find((o) => Number(o.value) === n) : undefined;
  if (match) return { options, selected: match.value };
  const isLength = key === "length_ft_m" || key === "beam_width" || key === "draft";
  const label = Number.isFinite(n) ? (isLength ? metre(Math.round(n * 100) / 100) : String(n)) : raw;
  return { options: [{ value: raw, label }, ...options], selected: raw };
}
