"use client";

import { cn, Input } from "@ahoy/ui";

/** Binlik ayraçlı tam lira kutusu. */
export function LiraInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  error,
}: {
  value: string;
  onChange: (digits: string) => void;
  placeholder?: string;
  ariaLabel: string;
  error?: boolean;
}) {
  return (
    <div className="relative">
      <Input
        inputMode="numeric"
        autoComplete="off"
        aria-label={ariaLabel}
        error={error}
        value={value ? Number(value).toLocaleString("tr-TR") : ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 8))}
        className="pr-10 font-semibold"
      />
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-gray-400">
        ₺
      </span>
    </div>
  );
}

/** Ekranın ortasında tek, büyük fiyat ("₺5.000 saat başı"). */
export function BigPriceInput({
  id,
  label,
  unit,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  unit: string;
  value: string;
  onChange: (digits: string) => void;
  error?: string;
}) {
  const text = value ? Number(value).toLocaleString("tr-TR") : "";
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label} (₺)
      </label>
      <div
        className={cn(
          "mx-auto inline-flex max-w-full items-baseline justify-center border-b-2 pb-1 transition-colors focus-within:border-ink",
          error ? "border-danger-500" : "border-transparent"
        )}
      >
        <span className="text-[44px] font-extrabold tracking-[-0.03em] text-ink sm:text-[64px]">₺</span>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          placeholder="0"
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 8))}
          style={{ width: `${Math.max((text || "0").length, 1) + 0.4}ch` }}
          className="min-w-[1.4ch] max-w-full border-0 bg-transparent p-0 text-[64px] font-extrabold leading-none tracking-[-0.04em] text-ink placeholder:text-gray-300 focus:outline-none focus:ring-0 sm:text-[96px]"
        />
      </div>
      <p className="mt-3 text-[17px] font-medium text-gray-500">{unit}</p>
      {error ? <p className="mt-3 text-[14px] font-medium text-danger-600">{error}</p> : null}
    </>
  );
}
