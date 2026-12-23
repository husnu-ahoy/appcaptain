"use client";

import { cn } from "@ahoy/ui";

/** Yan yana iki üç cevap ("Dahil / Dahil değil"). `onClear` verilirse seçili cevaba yeniden basmak onu kaldırır. */
export function SegmentedChoice<V extends string>({
  options,
  value,
  onChange,
  onClear,
  ariaLabel,
  error,
}: {
  options: readonly { value: V; label: string }[];
  value: V | "";
  onChange: (value: V) => void;
  onClear?: () => void;
  ariaLabel: string;
  error?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-invalid={error || undefined}
      className={cn("inline-flex shrink-0 gap-1 self-start rounded-full p-1 sm:self-auto", error ? "bg-danger-50" : "bg-gray-100")}
    >
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => (on && onClear ? onClear() : onChange(o.value))}
            className={cn(
              "h-10 min-w-[76px] whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition",
              on ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
