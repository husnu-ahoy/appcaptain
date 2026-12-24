"use client";

import { FontAwesomeIcon, faChevronDown } from "@ahoy/ui";

/** Saat seçenekleri: yarım saatlik adımlar. Kayıtlı başka bir saat varsa listeye eklenir. */
const HALF_HOURS = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`
);

/** Airbnb'deki giriş/çıkış kutusu gibi: iki yarım, büyük saat, altında görünmez açılır liste. */
export function TimeHalf({
  label,
  value,
  onChange,
  note,
  choices = HALF_HOURS,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  note?: string;
  /** Seçilebilecek saatler, bu sırayla; verilmezse bütün gün. */
  choices?: readonly string[];
}) {
  const options = choices.includes(value) ? choices : [...choices, value].sort();
  return (
    <label className="relative block cursor-pointer px-5 py-4 transition hover:bg-gray-50 focus-within:bg-gray-50">
      <span className="block text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink">{label}</span>
      <span className="mt-1 flex items-baseline gap-2">
        <span className="text-[26px] font-semibold tabular-nums leading-tight text-ink">{value}</span>
        {note ? <span className="hidden text-[13px] font-medium text-gray-500 sm:inline">{note}</span> : null}
      </span>
      <FontAwesomeIcon
        icon={faChevronDown}
        className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-[13px] text-gray-400"
        aria-hidden
      />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {options.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}
