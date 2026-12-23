"use client";

/**
 * Ege ve Akdeniz ilanlarının "Fiyat ve ödeme" adımı. İstanbul ekranlarıyla aynı parçaları
 * kullanır (büyük fiyat, saat kutuları, açılır liste, yan yana cevaplar, seçenek satırları);
 * kayıt biçimi değişmez, sunucunun istediği alanların tamamı buradan dolar.
 */

import {
  CHECK_TIME_GROUPS,
  FUEL_EXCLUDED_NOTE,
  FUEL_INCLUDED_NOTE,
  INCLUDED_FEE_FIELD_GROUPS,
  WEEKDAY_OPTIONS,
  formatDailyAcUsage,
  formatMinRentalDuration,
  parseDailyAcUsage,
  parseMinRentalDuration,
  readFuelMode,
  readIncludedFeePair,
  timeToMinutes,
  toTimeInputValue,
  writeIncludedFeePair,
  type DurationUnit,
  type FieldErrorsMap,
  type FieldValueMap,
} from "@ahoy/shared";
import { Field, Input, Textarea } from "@ahoy/ui";
import { useState, type ReactNode } from "react";
import { OptionRows, SectionTitle } from "./focus";
import { ListPicker, type ListPickerOption } from "./ListPicker";
import { BigPriceInput, LiraInput } from "./money-inputs";
import { SegmentedChoice } from "./segmented-choice";
import { TimeHalf } from "./TimeHalf";

const MIN_DURATION_KEY = "min_rental_duration";
const WEEKLY_DAY_KEY = "weekly_check_in_out_day";
const DAILY_AC_KEY = "daily_a_c_usage";
const FUEL_KEY = "fuel_cost";
const SERVICES_KEY = "services_dj_photoshoot_decoration_birthday_laser_show_etc";
const DEPOSIT_KEY = "deposit_type_payment_before";
const CANCELLATION_KEY = "cancellation_policy";
/** Kaptan ek hizmet sunmuyorsa yazılan cevap (sunucu bu alanı boş kabul etmez). */
const NO_SERVICES = "Yok";

const PRICE_LABELS: Record<string, { label: string; unit: string }> = {
  hourly: { label: "Saatlik", unit: "saat başı" },
  daily: { label: "Günlük", unit: "gün başı" },
  overnight: { label: "Gecelik", unit: "gece başı" },
  weekly_charter: { label: "Haftalık", unit: "hafta başı" },
};

const TIME_TITLES: Record<string, { title: string; start: string; end: string }> = {
  check_in: { title: "Konaklamalı kiralama saatleri", start: "Giriş", end: "Çıkış" },
  check_in_time_day_rental: { title: "Günlük kiralama saatleri", start: "Başlangıç", end: "Bitiş" },
};

const FEE_LABELS: Record<string, string> = {
  mooring_fees_included: "Liman ücreti",
  final_cleaning_included: "Son temizlik",
  transit_log_included: "Transit log",
};

const DEPOSIT_OPTIONS = [
  { value: "percent_20", label: "%20 ön ödeme" },
  { value: "percent_50", label: "%50 ön ödeme" },
  { value: "full", label: "Tam ödeme" },
  { value: "other", label: "Başka bir tutar" },
] as const;

const CANCELLATION_OPTIONS = [
  {
    value: "flexible",
    label: "Esnek",
    description: "1 gün öncesine kadar ücretsiz iptal. Daha geç iptalde ücretin %50’si iade edilir.",
  },
  {
    value: "moderate",
    label: "Orta",
    description: "5 gün öncesine kadar ücretsiz iptal. Daha geç iptalde ücretin %50’si iade edilir.",
  },
  {
    value: "strict",
    label: "Katı",
    description: "14 gün öncesine kadar ücretsiz iptal. Daha geç iptalde iade yapılmaz.",
  },
] as const;

const INCLUDED_OPTIONS = [
  { value: "included", label: "Dahil" },
  { value: "not_included", label: "Dahil değil" },
] as const;

const count = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const AC_OPTIONS: ListPickerOption[] = count(24).map((n) => ({
  value: formatDailyAcUsage(String(n)),
  label: `Günde ${n} saat`,
}));
const DAY_OPTIONS: ListPickerOption[] = WEEKDAY_OPTIONS.map((d) => ({ value: d, label: d }));

/** Seçilen kiralama şekillerine uyan en kısa süreler: saatlikte saat, günlükte gün, konaklamalıda gece. */
function durationOptions(modelKeys: string[]): ListPickerOption[] {
  const list = (n: number, unit: DurationUnit) =>
    count(n).map((i) => formatMinRentalDuration(String(i), unit)).map((v) => ({ value: v, label: v }));
  return [
    ...(modelKeys.includes("hourly") ? list(12, "saat") : []),
    ...(modelKeys.includes("daily") ? list(7, "gün") : []),
    ...(modelKeys.includes("overnight") || modelKeys.includes("weekly_charter") ? list(14, "gece") : []),
  ];
}

/** Kayıtlı değer listede yoksa (eski kayıt) kendi seçeneği olarak başa eklenir. */
const withStored = (options: ListPickerOption[], stored: string) =>
  !stored || options.some((o) => o.value === stored) ? options : [{ value: stored, label: stored }, ...options];

/** Saat alanları boşsa alışılmış saatlerle açılır; eski kayıtlar "SS:DD" biçimine çevrilir. */
export function withDefaultTimes(values: FieldValueMap, fieldKeys: ReadonlySet<string>): FieldValueMap {
  const next = { ...values };
  for (const group of CHECK_TIME_GROUPS) {
    for (const [key, fallback] of [
      [group.inKey, group.inDefault],
      [group.outKey, group.outDefault],
    ] as const) {
      if (!fieldKeys.has(key)) continue;
      const text = toTimeInputValue(String(next[key] ?? ""));
      next[key] = timeToMinutes(text) === null ? fallback : text;
    }
  }
  return next;
}

export interface CoastalPricingProps {
  modelKeys: string[];
  /** Bu kiralama şekillerinde sorulan alanlar. */
  fieldKeys: ReadonlySet<string>;
  prices: Record<string, string>;
  onPriceChange: (modelKey: string, digits: string) => void;
  values: FieldValueMap;
  onChange: (key: string, value: string | boolean) => void;
  contactForFuelCost: boolean;
  onContactForFuelCostChange: (value: boolean) => void;
  fieldErrors: FieldErrorsMap;
}

function Section({ children, fieldKey }: { children: ReactNode; fieldKey?: string }) {
  return (
    <section className="border-t border-gray-200 pt-10" data-field={fieldKey}>
      {children}
    </section>
  );
}

function ErrorText({ children }: { children?: string }) {
  return children ? <p className="mt-2 text-[14px] font-medium text-danger-600">{children}</p> : null;
}

/** "Liman ücreti [Dahil | Dahil değil]"; dahil değilse altında isteğe bağlı tutar. */
function FeeRow({
  fieldKey,
  label,
  mode,
  fee,
  placeholder,
  onMode,
  onFee,
  error,
}: {
  fieldKey: string;
  label: string;
  mode: "included" | "not_included" | "";
  fee: string;
  placeholder: string;
  onMode: (mode: "included" | "not_included") => void;
  onFee: (fee: string) => void;
  error?: string;
}) {
  return (
    <div data-field={fieldKey} className="py-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <p className="text-[16px] font-medium leading-snug text-ink">{label}</p>
        <SegmentedChoice ariaLabel={label} options={INCLUDED_OPTIONS} value={mode} onChange={onMode} error={!!error} />
      </div>
      {mode === "not_included" ? (
        <div className="mt-4">
          <Input
            aria-label={`${label} tutarı (isteğe bağlı)`}
            value={fee}
            maxLength={120}
            onChange={(e) => onFee(e.target.value)}
            placeholder={placeholder}
          />
        </div>
      ) : null}
      <ErrorText>{error ? `${label} için bir seçenek işaretle.` : undefined}</ErrorText>
    </div>
  );
}

export function CoastalPricing({
  modelKeys,
  fieldKeys,
  prices,
  onPriceChange,
  values,
  onChange,
  contactForFuelCost,
  onContactForFuelCostChange,
  fieldErrors,
}: CoastalPricingProps) {
  const text = (key: string) => String(values[key] ?? "").trim();
  const single = modelKeys.length === 1 ? (modelKeys[0] as string) : null;
  const nameOf = (key: string) => PRICE_LABELS[key] ?? { label: "Fiyat", unit: "" };

  const timeGroups = CHECK_TIME_GROUPS.filter((g) => fieldKeys.has(g.inKey) && fieldKeys.has(g.outKey));
  const feeGroups = INCLUDED_FEE_FIELD_GROUPS.filter((g) => fieldKeys.has(g.includedKey));

  const parsedMin = parseMinRentalDuration(text(MIN_DURATION_KEY));
  const minDuration = formatMinRentalDuration(parsedMin.amount, parsedMin.unit);
  const acUsage = formatDailyAcUsage(parseDailyAcUsage(text(DAILY_AC_KEY)).hours);

  // Yakıt: tutar yazılırsa o görünür, yazılmazsa ilanda "kaptanla netleştirilir" yazar.
  const fuelText = text(FUEL_KEY);
  const fuelMode = readFuelMode(fuelText, contactForFuelCost);
  const setFuelFee = (fee: string) => {
    onChange(FUEL_KEY, fee);
    onContactForFuelCostChange(fee.trim() === "");
  };

  const services = text(SERVICES_KEY);
  const [servicesOn, setServicesOn] = useState<"yes" | "no" | "">(
    services === "" ? "" : services === NO_SERVICES ? "no" : "yes"
  );

  const deposit = text(DEPOSIT_KEY);
  const policy = text(CANCELLATION_KEY);
  const pickers = [MIN_DURATION_KEY, WEEKLY_DAY_KEY, DAILY_AC_KEY].filter((k) => fieldKeys.has(k));

  return (
    <>
      {single ? (
        <section data-field={single} className="pt-2 text-center sm:pt-6">
          <BigPriceInput
            id={`${single}-price`}
            label={`${nameOf(single).label} fiyat`}
            unit={nameOf(single).unit}
            value={prices[single] ?? ""}
            onChange={(v) => onPriceChange(single, v)}
            error={fieldErrors[single] ? "Fiyatı gir; 0’dan büyük olmalı." : undefined}
          />
        </section>
      ) : (
        <section className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          {modelKeys.map((key) => (
            <div key={key} data-field={key}>
              <Field label={nameOf(key).label} required error={fieldErrors[key] ? "Fiyatı gir; 0’dan büyük olmalı." : undefined}>
                <LiraInput
                  ariaLabel={`${nameOf(key).label} fiyat (₺)`}
                  value={prices[key] ?? ""}
                  placeholder="0"
                  error={!!fieldErrors[key]}
                  onChange={(v) => onPriceChange(key, v)}
                />
              </Field>
            </div>
          ))}
        </section>
      )}

      {timeGroups.map((g) => {
        const names = TIME_TITLES[g.inKey] ?? { title: g.title, start: "Giriş", end: "Çıkış" };
        const start = text(g.inKey) || g.inDefault;
        const end = text(g.outKey) || g.outDefault;
        const wrongOrder = g.enforceOrder && (timeToMinutes(end) ?? 0) <= (timeToMinutes(start) ?? 0);
        return (
          <Section key={g.inKey} fieldKey={g.inKey}>
            <SectionTitle>{names.title}</SectionTitle>
            <div className="grid grid-cols-2 divide-x divide-gray-300 overflow-hidden rounded-2xl border border-gray-300">
              <TimeHalf label={names.start} value={start} onChange={(v) => onChange(g.inKey, v)} />
              <TimeHalf label={names.end} value={end} onChange={(v) => onChange(g.outKey, v)} />
            </div>
            <ErrorText>{wrongOrder ? "Bitiş saati başlangıçtan sonra olmalı." : (fieldErrors[g.inKey] ?? fieldErrors[g.outKey])}</ErrorText>
          </Section>
        );
      })}

      {pickers.length > 0 ? (
        <Section>
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            {fieldKeys.has(MIN_DURATION_KEY) ? (
              <div data-field={MIN_DURATION_KEY}>
                <Field label="En kısa kiralama" required error={fieldErrors[MIN_DURATION_KEY] ? "Bir seçenek seç." : undefined}>
                  <ListPicker
                    aria-label="En kısa kiralama"
                    value={minDuration}
                    options={withStored(durationOptions(modelKeys), minDuration)}
                    error={!!fieldErrors[MIN_DURATION_KEY]}
                    onChange={(v) => onChange(MIN_DURATION_KEY, v)}
                  />
                </Field>
              </div>
            ) : null}
            {fieldKeys.has(WEEKLY_DAY_KEY) ? (
              <div data-field={WEEKLY_DAY_KEY}>
                <Field label="Haftalık teslim günü" required error={fieldErrors[WEEKLY_DAY_KEY] ? "Bir seçenek seç." : undefined}>
                  <ListPicker
                    aria-label="Haftalık teslim günü"
                    value={text(WEEKLY_DAY_KEY)}
                    options={withStored(DAY_OPTIONS, text(WEEKLY_DAY_KEY))}
                    error={!!fieldErrors[WEEKLY_DAY_KEY]}
                    onChange={(v) => onChange(WEEKLY_DAY_KEY, v)}
                  />
                </Field>
              </div>
            ) : null}
            {fieldKeys.has(DAILY_AC_KEY) ? (
              <div data-field={DAILY_AC_KEY}>
                <Field label="Klima kullanımı" required error={fieldErrors[DAILY_AC_KEY] ? "Bir seçenek seç." : undefined}>
                  <ListPicker
                    aria-label="Klima kullanımı"
                    value={acUsage}
                    options={withStored(AC_OPTIONS, acUsage)}
                    error={!!fieldErrors[DAILY_AC_KEY]}
                    onChange={(v) => onChange(DAILY_AC_KEY, v)}
                  />
                </Field>
              </div>
            ) : null}
          </div>
        </Section>
      ) : null}

      {fieldKeys.has(FUEL_KEY) || feeGroups.length > 0 ? (
        <Section>
          <SectionTitle>Fiyata neler dahil?</SectionTitle>
          <div className="-mb-5 divide-y divide-gray-200 border-t border-gray-200">
            {fieldKeys.has(FUEL_KEY) ? (
              <FeeRow
                fieldKey={FUEL_KEY}
                label="Yakıt"
                mode={fuelMode === "" ? "" : fuelMode === "included" ? "included" : "not_included"}
                fee={fuelMode === "priced" && fuelText !== FUEL_EXCLUDED_NOTE ? String(values[FUEL_KEY]) : ""}
                placeholder="Tutarı (isteğe bağlı). Örn. Saat başı ₺1.500"
                onMode={(m) => {
                  if (m === "not_included") setFuelFee("");
                  else {
                    onContactForFuelCostChange(false);
                    onChange(FUEL_KEY, FUEL_INCLUDED_NOTE);
                  }
                }}
                onFee={setFuelFee}
                error={fieldErrors[FUEL_KEY]}
              />
            ) : null}
            {feeGroups.map((g) => {
              const { mode, fee } = readIncludedFeePair(values, g.includedKey, g.notIncludedKey);
              // Tutar yazılmadan da "dahil değil" kalabilsin: boşken bu not saklanır, ilanda o görünür.
              const write = (next: "included" | "not_included", amount: string) => {
                const patch = writeIncludedFeePair(next, amount.trim() || FUEL_EXCLUDED_NOTE, g.includedKey, g.notIncludedKey);
                onChange(g.includedKey, patch[g.includedKey] ?? "");
                onChange(g.notIncludedKey, next === "not_included" && amount.trim() ? amount : (patch[g.notIncludedKey] ?? ""));
              };
              return (
                <FeeRow
                  key={g.includedKey}
                  fieldKey={g.includedKey}
                  label={FEE_LABELS[g.includedKey] ?? g.label}
                  mode={mode}
                  fee={fee === FUEL_EXCLUDED_NOTE ? "" : String(values[g.notIncludedKey] ?? "")}
                  placeholder={`Tutarı (isteğe bağlı). ${g.feePlaceholder}`}
                  onMode={(m) => write(m, "")}
                  onFee={(v) => write("not_included", v)}
                  error={fieldErrors[g.includedKey] ?? fieldErrors[g.notIncludedKey]}
                />
              );
            })}
          </div>
        </Section>
      ) : null}

      {fieldKeys.has(SERVICES_KEY) ? (
        <Section fieldKey={SERVICES_KEY}>
          <SectionTitle>Ek hizmet sunuyor musun?</SectionTitle>
          <SegmentedChoice
            ariaLabel="Ek hizmet sunuyor musun?"
            options={[
              { value: "yes", label: "Evet" },
              { value: "no", label: "Hayır" },
            ]}
            value={servicesOn}
            error={!!fieldErrors[SERVICES_KEY] && servicesOn === ""}
            onChange={(v) => {
              setServicesOn(v);
              onChange(SERVICES_KEY, v === "no" ? NO_SERVICES : services === NO_SERVICES ? "" : String(values[SERVICES_KEY] ?? ""));
            }}
          />
          {servicesOn === "yes" ? (
            <div className="mt-4">
              <Textarea
                rows={3}
                aria-label="Sunduğun ek hizmetler"
                value={String(values[SERVICES_KEY] ?? "")}
                error={!!fieldErrors[SERVICES_KEY]}
                onChange={(e) => onChange(SERVICES_KEY, e.target.value)}
                placeholder="Örn. DJ, fotoğraf çekimi, doğum günü süslemesi"
              />
            </div>
          ) : null}
          <ErrorText>
            {fieldErrors[SERVICES_KEY] ? (servicesOn === "yes" ? "Sunduğun hizmetleri yaz." : "Bir seçenek işaretle.") : undefined}
          </ErrorText>
        </Section>
      ) : null}

      {fieldKeys.has(DEPOSIT_KEY) ? (
        <Section fieldKey={DEPOSIT_KEY}>
          <SectionTitle>Misafir nasıl ödesin?</SectionTitle>
          <OptionRows
            ariaLabel="Ödeme şekli"
            columns={2}
            error={!!fieldErrors[DEPOSIT_KEY]}
            selected={deposit ? [deposit] : []}
            onSelect={(v) => onChange(DEPOSIT_KEY, v)}
            options={DEPOSIT_OPTIONS as unknown as { value: string; label: string }[]}
          />
          {deposit === "other" ? (
            <div className="mt-4" data-field="customDepositNote">
              <Input
                aria-label="Ön ödeme tutarı"
                value={String(values.customDepositNote ?? "")}
                onChange={(e) => onChange("customDepositNote", e.target.value)}
                placeholder="Örn. %15 ya da ₺5.000"
              />
            </div>
          ) : null}
          <ErrorText>{fieldErrors[DEPOSIT_KEY] ? "Ödeme şeklini seç." : undefined}</ErrorText>
        </Section>
      ) : null}

      {fieldKeys.has(CANCELLATION_KEY) ? (
        <Section fieldKey={CANCELLATION_KEY}>
          <SectionTitle>İptal koşulun hangisi?</SectionTitle>
          <OptionRows
            ariaLabel="İptal koşulu"
            error={!!fieldErrors[CANCELLATION_KEY]}
            selected={policy ? [policy] : []}
            onSelect={(v) => onChange(CANCELLATION_KEY, v)}
            options={CANCELLATION_OPTIONS as unknown as { value: string; label: string; description: string }[]}
          />
          <ErrorText>{fieldErrors[CANCELLATION_KEY] ? "İptal koşulunu seç." : undefined}</ErrorText>
        </Section>
      ) : null}
    </>
  );
}
