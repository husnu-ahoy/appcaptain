"use client";

import {
  formatDailyAcUsage,
  formatMinRentalDuration,
  FUEL_EXCLUDED_NOTE,
  FUEL_INCLUDED_NOTE,
  readFuelMode,
  type FuelMode,
  getFieldBehavior,
  getFieldLabel,
  getFieldsForWizardStep,
  getIncludedFeeGroup,
  INCLUDED_FEE_SKIP_KEYS,
  OnboardingStep,
  parseDailyAcUsage,
  parseMinRentalDuration,
  PRICING_FIELD_PLACEHOLDERS,
  readIncludedFeePair,
  CHECK_TIME_SKIP_KEYS,
  getCheckTimeGroup,
  timeToMinutes,
  type CheckTimeGroup,
  WEEKDAY_OPTIONS,
  writeIncludedFeePair,
  type FieldValueMap,
  type FieldErrorsMap,
  type OnboardingFieldDTO,
  type ResolvedOnboardingConfigDTO,
} from "@ahoy/shared";
import { FontAwesomeIcon, faClock } from "@ahoy/ui";
import { useState } from "react";
import type { OnboardingConfig } from "../types";
import { Checkbox, Field, Input, Select, Textarea } from "@ahoy/ui";
import { OptionRows } from "./focus";
import { TimePicker } from "./TimePicker";

export {
  FeatureFieldsGrid,
  CrewFieldsSection,
  SPECS_NUMERIC_HINT,
  CABINS_OPTIONAL_HINT,
  CABINS_REQUIRED_HINT,
} from "./FeatureFieldsGrid";

export function isResolvedConfig(
  config: OnboardingConfig
): config is ResolvedOnboardingConfigDTO {
  return "fields" in config && Array.isArray((config as ResolvedOnboardingConfigDTO).fields);
}

export function getConfigFieldsForStep(
  config: OnboardingConfig,
  step: OnboardingStep
): OnboardingFieldDTO[] {
  if (!isResolvedConfig(config)) return [];
  return getFieldsForWizardStep(config.fields, step);
}

/** İptal politikası seçenekleri + kaptana gösterilen açıklama metinleri. */
export const CANCELLATION_POLICY_OPTIONS = [
  {
    value: "flexible",
    label: "Esnek",
    description:
      "Başlangıç tarihinden 1 gün öncesine kadar ücretsiz iptal. 1 günden az kaldığında ücretin %50'si iade edilir.",
  },
  {
    value: "moderate",
    label: "Orta",
    description:
      "Başlangıç tarihinden 5 gün öncesine kadar ücretsiz iptal. 5 günden az kaldığında ücretin %50'si iade edilir.",
  },
  {
    value: "strict",
    label: "Katı",
    description:
      "Başlangıç tarihinden 14 gün öncesine kadar ücretsiz iptal. 14 günden az kaldığında iade yapılmaz.",
  },
] as const;

function isBooleanField(field: OnboardingFieldDTO): boolean {
  return (
    field.type === "rule" ||
    (field.type === "booking_rule" &&
      ["alcohol_allowed", "outside_food_drink_allowed"].includes(field.key))
  );
}

function isLongTextField(field: OnboardingFieldDTO): boolean {
  return (
    field.key === "boat_rules_and_policies" ||
    field.key === "services_dj_photoshoot_decoration_birthday_laser_show_etc"
  );
}

function IncludedFeeField({
  group,
  values,
  onChange,
  fieldErrors,
  requiredKeys,
}: {
  group: NonNullable<ReturnType<typeof getIncludedFeeGroup>>;
  values: FieldValueMap;
  onChange: (key: string, value: string | boolean) => void;
  fieldErrors?: FieldErrorsMap;
  requiredKeys?: ReadonlySet<string>;
}) {
  const { mode, fee } = readIncludedFeePair(
    values,
    group.includedKey,
    group.notIncludedKey
  );
  const includedError = fieldErrors?.[group.includedKey];
  const notIncludedError = fieldErrors?.[group.notIncludedKey];
  const fieldError = includedError ?? notIncludedError;

  function setMode(next: "included" | "not_included" | "") {
    if (!next) {
      onChange(group.includedKey, "");
      onChange(group.notIncludedKey, "");
      return;
    }
    const patch = writeIncludedFeePair(next, fee, group.includedKey, group.notIncludedKey);
    onChange(group.includedKey, patch[group.includedKey] ?? "");
    onChange(group.notIncludedKey, patch[group.notIncludedKey] ?? "");
  }

  function setFee(nextFee: string) {
    const patch = writeIncludedFeePair(
      "not_included",
      nextFee,
      group.includedKey,
      group.notIncludedKey
    );
    onChange(group.includedKey, patch[group.includedKey] ?? "");
    onChange(group.notIncludedKey, patch[group.notIncludedKey] ?? "");
  }

  return (
    <div key={group.includedKey} data-field={group.includedKey} className="space-y-3">
      <Field
        label={group.label}
        hint={group.description}
        required={requiredKeys?.has(group.includedKey) ?? false}
        error={fieldError}
      >
        <Select
          value={mode}
          error={!!fieldError}
          onChange={(e) => setMode(e.target.value as "included" | "not_included" | "")}
        >
          <option value="">Seçiniz…</option>
          <option value="included">Fiyata dahil</option>
          <option value="not_included">Dahil değil (müşteri ayrıca öder)</option>
        </Select>
      </Field>
      {mode === "not_included" ? (
        <div data-field={group.notIncludedKey}>
          <Field label="Tahmini tutar (opsiyonel)" error={notIncludedError}>
            <Input
              value={fee}
              error={!!notIncludedError}
              onChange={(e) => setFee(e.target.value)}
              placeholder={group.feePlaceholder}
            />
          </Field>
        </div>
      ) : null}
    </div>
  );
}

function CheckInOutGroup({
  group,
  values,
  onChange,
  fieldErrors,
  requiredKeys,
}: {
  group: CheckTimeGroup;
  values: FieldValueMap;
  onChange: (key: string, value: string | boolean) => void;
  fieldErrors?: FieldErrorsMap;
  requiredKeys?: ReadonlySet<string>;
}) {
  const inValue = String(values[group.inKey] ?? "");
  const outValue = String(values[group.outKey] ?? "");
  const inError = fieldErrors?.[group.inKey];
  const outError = fieldErrors?.[group.outKey];

  const inMin = timeToMinutes(inValue);
  const outMin = timeToMinutes(outValue);
  const orderInvalid =
    group.enforceOrder && inMin != null && outMin != null && outMin <= inMin;

  return (
    <div className="rounded-card border border-gray-200/70 bg-white p-5 shadow-card" data-field={group.inKey}>
      <div className="flex items-center gap-2">
        <FontAwesomeIcon icon={faClock} className="text-[16px] text-gray-400" aria-hidden />
        <h4 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-gray-700">
          {group.title}
        </h4>
      </div>
      <p className="mt-1 text-[13px] text-gray-500">{group.subtitle}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field
          label="Giriş Saati"
          required={requiredKeys?.has(group.inKey) ?? false}
          error={inError}
        >
          <TimePicker
            value={inValue}
            defaultValue={group.inDefault}
            error={!!inError || orderInvalid}
            ariaLabel="Giriş saati"
            onChange={(v) => onChange(group.inKey, v)}
          />
        </Field>
        <div data-field={group.outKey}>
          <Field
            label="Çıkış Saati"
            required={requiredKeys?.has(group.outKey) ?? false}
            error={outError}
          >
            <TimePicker
              value={outValue}
              defaultValue={group.outDefault}
              error={!!outError || orderInvalid}
              ariaLabel="Çıkış saati"
              onChange={(v) => onChange(group.outKey, v)}
            />
          </Field>
        </div>
      </div>
      {orderInvalid ? (
        <p className="mt-2 text-[12px] text-danger-600">
          Çıkış saati giriş saatinden sonra olmalıdır.
        </p>
      ) : null}
    </div>
  );
}

function MinRentalDurationField({
  field,
  label,
  required,
  value,
  onChange,
  fieldError,
}: {
  field: OnboardingFieldDTO;
  label: string;
  required?: boolean;
  value: string;
  onChange: (key: string, value: string | boolean) => void;
  fieldError?: string;
}) {
  const parsed = parseMinRentalDuration(value);

  return (
    <div key={field.key} data-field={field.key}>
      <Field label={label} required={required} error={fieldError}>
        <div className="flex max-w-md items-center gap-2">
          <Input
            type="number"
            min={1}
            value={parsed.amount}
            error={!!fieldError}
            onChange={(e) =>
              onChange(field.key, formatMinRentalDuration(e.target.value, parsed.unit))
            }
            placeholder="3"
            className="w-24"
          />
          <Select
            value={parsed.unit}
            error={!!fieldError}
            onChange={(e) =>
              onChange(
                field.key,
                formatMinRentalDuration(parsed.amount, e.target.value as "gece" | "gün")
              )
            }
            className="w-28"
          >
            <option value="gece">gece</option>
            <option value="gün">gün</option>
          </Select>
        </div>
      </Field>
    </div>
  );
}

function DailyAcUsageField({
  field,
  label,
  required,
  value,
  onChange,
  fieldError,
}: {
  field: OnboardingFieldDTO;
  label: string;
  required?: boolean;
  value: string;
  onChange: (key: string, value: string | boolean) => void;
  fieldError?: string;
}) {
  const parsed = parseDailyAcUsage(value);

  return (
    <div key={field.key} data-field={field.key}>
      <Field label={label} required={required} error={fieldError}>
        <div className="flex max-w-md items-center gap-2">
          <Input
            type="number"
            min={0}
            value={parsed.hours}
            error={!!fieldError}
            onChange={(e) => onChange(field.key, formatDailyAcUsage(e.target.value))}
            placeholder="4"
            className="w-24"
          />
          <span className="text-sm text-slate-500">saat/gün</span>
        </div>
      </Field>
    </div>
  );
}

/**
 * Yakıt: üç açık cevap. Önceki tek kutucuk ("dahil değil, iletişime geçsin") yakıtı
 * fiyata dahil olan kaptana seçenek bırakmıyor, onu bir açıklama yazmaya zorluyordu.
 */
export function FuelField({
  fieldKey,
  label,
  required,
  value,
  contactForFuelCost,
  onChange,
  onContactForFuelCostChange,
  fieldError,
  hideLabel,
  binary,
}: {
  /** İstanbul akışı: yalnız "Dahil" / "Dahil değil" (ücret yazılmaz). */
  binary?: boolean;
  fieldKey: string;
  label: string;
  required?: boolean;
  value: string;
  contactForFuelCost: boolean;
  onChange: (key: string, value: string | boolean) => void;
  onContactForFuelCostChange?: (value: boolean) => void;
  fieldError?: string;
  /** Bölüm başlığı zaten "Yakıt" ise alan etiketi tekrar yazılmaz. */
  hideLabel?: boolean;
}) {
  // "Ücreti belli" seçilip henüz bir şey yazılmamışken kayıtlı değerden okunamaz; yerelde tutulur.
  const [mode, setMode] = useState<FuelMode>(() => readFuelMode(value, contactForFuelCost));

  function choose(next: Exclude<FuelMode, "">) {
    setMode(next);
    onContactForFuelCostChange?.(next === "ask");
    if (next === "included") onChange(fieldKey, FUEL_INCLUDED_NOTE);
    else if (next === "ask") onChange(fieldKey, "");
    else if (readFuelMode(value, false) !== "priced") onChange(fieldKey, "");
  }

  if (binary) {
    const current = mode === "included" ? "included" : mode === "" ? "" : "excluded";
    const pick = (next: "included" | "excluded") => {
      setMode(next === "included" ? "included" : "priced");
      onContactForFuelCostChange?.(false);
      onChange(fieldKey, next === "included" ? FUEL_INCLUDED_NOTE : FUEL_EXCLUDED_NOTE);
    };
    return (
      <div data-field={fieldKey} className="space-y-3">
        <OptionRows
          ariaLabel={label}
          error={!!fieldError}
          columns={2}
          selected={current ? [current] : []}
          onSelect={pick}
          options={[
            { value: "included", label: "Dahil", description: "Misafir yakıt için ayrıca ödeme yapmaz." },
            { value: "excluded", label: "Dahil değil", description: "Yakıt ücreti fiyata eklenmez; ilanda “dahil değil” yazar." },
          ]}
        />
        {fieldError ? <p className="text-caption text-danger-600">Yakıt için bir seçenek işaretle.</p> : null}
      </div>
    );
  }

  const rows = (
    <OptionRows
      ariaLabel={label}
      error={!!fieldError && mode !== "priced"}
      selected={mode ? [mode] : []}
      onSelect={choose}
      options={[
        {
          value: "included",
          label: "Yakıt fiyata dahil",
          description: "Misafir yakıt için ayrıca ödeme yapmaz.",
        },
        {
          value: "priced",
          label: "Dahil değil, ücreti belli",
          description: "Yakıt ücretini sen yazarsın; ilanda görünür.",
        },
        {
          value: "ask",
          label: "Dahil değil, tura göre değişir",
          description: "İlanda “yakıt kaptanla netleştirilir” yazar.",
        },
      ]}
    />
  );

  return (
    <div data-field={fieldKey} className="space-y-3">
      {hideLabel ? (
        <>
          {rows}
          {fieldError && mode !== "priced" ? <p className="text-caption text-danger-600">Yakıt için bir seçenek işaretle.</p> : null}
        </>
      ) : (
        <Field label={label} required={required} error={mode !== "priced" && fieldError ? "Yakıt için bir seçenek işaretle." : undefined}>
          {rows}
        </Field>
      )}
      {mode === "priced" ? (
        <Field
          label="Yakıt ücreti"
          required
          hint="Misafirin göreceği biçimde yaz. Örn. “Saat başı ₺1.500” ya da “Seyir saati başına 60 litre”."
          error={fieldError ? "Yakıt ücretini yaz." : undefined}
        >
          <Input
            value={value === FUEL_INCLUDED_NOTE ? "" : value}
            error={!!fieldError}
            maxLength={120}
            onChange={(e) => onChange(fieldKey, e.target.value)}
            placeholder="Örn. Saat başı ₺1.500"
            className="max-w-[420px]"
          />
        </Field>
      ) : null}
    </div>
  );
}

function isRequiredKey(key: string, requiredKeys?: ReadonlySet<string>): boolean {
  return requiredKeys?.has(key) ?? false;
}

/**
 * Extra services / fees (port fee, cleaning, transit log, fuel, daily A/C) that
 * belong in the Pricing step's "Ek Hizmetler ve Ücretler" section. Everything
 * else is base pricing.
 */
export function isExtraServicePricingField(field: OnboardingFieldDTO): boolean {
  if (getIncludedFeeGroup(field.key)) return true;
  if (INCLUDED_FEE_SKIP_KEYS.has(field.key)) return true;
  if (field.key === "fuel_cost" || field.key === "daily_a_c_usage") return true;
  if (getFieldBehavior(field.key).special === "fuel_contact_flag") return true;
  return false;
}

export function DynamicOnboardingFields({
  fields,
  values,
  onChange,
  contactForFuelCost,
  onContactForFuelCostChange,
  fieldErrors,
  requiredKeys,
}: {
  fields: OnboardingFieldDTO[];
  values: FieldValueMap;
  onChange: (key: string, value: string | boolean) => void;
  contactForFuelCost?: boolean;
  onContactForFuelCostChange?: (value: boolean) => void;
  fieldErrors?: FieldErrorsMap;
  requiredKeys?: ReadonlySet<string>;
}) {
  if (fields.length === 0) return null;

  return (
    <div className="space-y-5">
      {fields.map((field) => {
        const behavior = getFieldBehavior(field.key);
        if (!behavior.ownerInput) return null;
        if (INCLUDED_FEE_SKIP_KEYS.has(field.key)) return null;

        const includedFeeGroup = getIncludedFeeGroup(field.key);
        if (includedFeeGroup) {
          return (
            <IncludedFeeField
              key={field.key}
              group={includedFeeGroup}
              values={values}
              onChange={onChange}
              fieldErrors={fieldErrors}
              requiredKeys={requiredKeys}
            />
          );
        }

        const label = getFieldLabel(field);
        const required = isRequiredKey(field.key, requiredKeys);
        const fieldError = fieldErrors?.[field.key];
        const stringValue = String(values[field.key] ?? "");

        if (behavior.special === "fuel_contact_flag") {
          return (
            <FuelField
              key={field.key}
              fieldKey={field.key}
              label={label}
              required={required}
              value={stringValue}
              contactForFuelCost={contactForFuelCost ?? false}
              onChange={onChange}
              onContactForFuelCostChange={onContactForFuelCostChange}
              fieldError={fieldError}
            />
          );
        }

        if (isBooleanField(field)) {
          const checked = values[field.key] === true || values[field.key] === "true";
          return (
            <div key={field.key} data-field={field.key}>
              <Field label={label} required={required} error={fieldError}>
                <Checkbox
                  label="Evet"
                  checked={checked}
                  onChange={(e) => onChange(field.key, e.target.checked)}
                />
              </Field>
            </div>
          );
        }

        if (
          field.key === "description" ||
          (field.type === "media_description" && field.key === "description")
        ) {
          return (
            <div key={field.key} data-field={field.key}>
              <Field label={label} required={required} error={fieldError}>
                <Textarea
                  rows={5}
                  value={stringValue}
                  error={!!fieldError}
                  onChange={(e) => onChange(field.key, e.target.value)}
                />
              </Field>
            </div>
          );
        }

        if (isLongTextField(field)) {
          return (
            <div key={field.key} data-field={field.key}>
              <Field label={label} required={required} error={fieldError}>
                <Textarea
                  rows={4}
                  value={stringValue}
                  error={!!fieldError}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  placeholder={PRICING_FIELD_PLACEHOLDERS[field.key]}
                />
              </Field>
            </div>
          );
        }

        if (field.key === "cancellation_policy" || field.key === "deposit_type_payment_before") {
          const isCancellation = field.key === "cancellation_policy";
          const depositIsOther = !isCancellation && stringValue === "other";
          return (
            <div key={field.key} data-field={field.key}>
              <Field label={label} required={required} error={fieldError}>
                <Select
                  value={stringValue}
                  error={!!fieldError}
                  onChange={(e) => onChange(field.key, e.target.value)}
                >
                  <option value="">Seçiniz…</option>
                  {isCancellation ? (
                    CANCELLATION_POLICY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="percent_20">%20 ön ödeme</option>
                      <option value="percent_50">%50 ön ödeme</option>
                      <option value="full">Tam ödeme</option>
                      <option value="other">Diğer (özel oran girin)</option>
                    </>
                  )}
                </Select>
              </Field>
              {depositIsOther ? (
                <div className="mt-2" data-field="customDepositNote">
                  <Input
                    value={String(values.customDepositNote ?? "")}
                    onChange={(e) => onChange("customDepositNote", e.target.value)}
                    placeholder="Örn. %15 veya ₺5.000 sabit depozito"
                    className="max-w-[300px]"
                  />
                </div>
              ) : null}
              {isCancellation ? (
                <ul className="mt-2 space-y-1 text-[12px] leading-relaxed text-gray-500">
                  {CANCELLATION_POLICY_OPTIONS.map((o) => (
                    <li
                      key={o.value}
                      className={stringValue === o.value ? "text-gray-700" : undefined}
                    >
                      <span className="font-medium text-gray-600">{o.label}:</span>{" "}
                      {o.description}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          );
        }

        if (CHECK_TIME_SKIP_KEYS.has(field.key)) {
          return null;
        }

        const checkTimeGroup = getCheckTimeGroup(field.key);
        if (checkTimeGroup && checkTimeGroup.inKey === field.key) {
          return (
            <CheckInOutGroup
              key={field.key}
              group={checkTimeGroup}
              values={values}
              onChange={onChange}
              fieldErrors={fieldErrors}
              requiredKeys={requiredKeys}
            />
          );
        }

        if (field.key === "min_rental_duration") {
          return (
            <MinRentalDurationField
              key={field.key}
              field={field}
              label={label}
              required={required}
              value={stringValue}
              onChange={onChange}
              fieldError={fieldError}
            />
          );
        }

        if (field.key === "weekly_check_in_out_day") {
          return (
            <div key={field.key} data-field={field.key}>
              <Field label={label} required={required} error={fieldError}>
                <Select
                  value={stringValue}
                  error={!!fieldError}
                  onChange={(e) => onChange(field.key, e.target.value)}
                >
                  <option value="">Seçiniz…</option>
                  {WEEKDAY_OPTIONS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          );
        }

        if (field.key === "daily_a_c_usage") {
          return (
            <DailyAcUsageField
              key={field.key}
              field={field}
              label={label}
              required={required}
              value={stringValue}
              onChange={onChange}
              fieldError={fieldError}
            />
          );
        }

        return (
          <div key={field.key} data-field={field.key}>
            <Field label={label} required={required} error={fieldError}>
              <Input
                value={stringValue}
                error={!!fieldError}
                onChange={(e) => onChange(field.key, e.target.value)}
                placeholder={PRICING_FIELD_PLACEHOLDERS[field.key]}
              />
            </Field>
          </div>
        );
      })}
    </div>
  );
}
