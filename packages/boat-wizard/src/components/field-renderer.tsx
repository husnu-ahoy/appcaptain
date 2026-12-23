"use client";

import {
  FUEL_EXCLUDED_NOTE,
  FUEL_INCLUDED_NOTE,
  getFieldBehavior,
  getFieldLabel,
  getFieldsForWizardStep,
  getIncludedFeeGroup,
  INCLUDED_FEE_SKIP_KEYS,
  OnboardingStep,
  PRICING_FIELD_PLACEHOLDERS,
  readFuelMode,
  type FieldErrorsMap,
  type FieldValueMap,
  type OnboardingFieldDTO,
  type ResolvedOnboardingConfigDTO,
} from "@ahoy/shared";
import { Checkbox, Field, Input, Textarea } from "@ahoy/ui";
import type { OnboardingConfig } from "../types";
import { OptionRows } from "./focus";

export { FeatureFieldsGrid, CrewFieldsSection } from "./FeatureFieldsGrid";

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

/** İstanbul akışı: yakıt "Dahil" ya da "Dahil değil" (ücret yazılmaz). Ege ve Akdeniz: coastal-pricing. */
export function FuelField({
  fieldKey,
  value,
  contactForFuelCost,
  onChange,
  onContactForFuelCostChange,
  fieldError,
}: {
  fieldKey: string;
  value: string;
  contactForFuelCost: boolean;
  onChange: (key: string, value: string | boolean) => void;
  onContactForFuelCostChange: (value: boolean) => void;
  fieldError?: string;
}) {
  const mode = readFuelMode(value, contactForFuelCost);
  return (
    <div data-field={fieldKey} className="space-y-3">
      <OptionRows<"included" | "excluded">
        ariaLabel="Yakıt"
        error={!!fieldError}
        columns={2}
        selected={mode === "" ? [] : [mode === "included" ? "included" : "excluded"]}
        onSelect={(next) => {
          onContactForFuelCostChange(false);
          onChange(fieldKey, next === "included" ? FUEL_INCLUDED_NOTE : FUEL_EXCLUDED_NOTE);
        }}
        options={[
          { value: "included", label: "Dahil", description: "Misafir yakıt için ayrıca ödeme yapmaz." },
          { value: "excluded", label: "Dahil değil", description: "Yakıt ücreti fiyata eklenmez; ilanda “dahil değil” yazar." },
        ]}
      />
      {fieldError ? <p className="text-caption text-danger-600">Yakıt için bir seçenek işaretle.</p> : null}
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

/** Fiyat adımında kendi ekran parçası olmayan alanlar (düz yazı, evet/hayır). */
export function DynamicOnboardingFields({
  fields,
  values,
  onChange,
  fieldErrors,
  requiredKeys,
}: {
  fields: OnboardingFieldDTO[];
  values: FieldValueMap;
  onChange: (key: string, value: string | boolean) => void;
  fieldErrors?: FieldErrorsMap;
  requiredKeys?: ReadonlySet<string>;
}) {
  if (fields.length === 0) return null;

  return (
    <div className="space-y-5">
      {fields.map((field) => {
        const behavior = getFieldBehavior(field.key);
        if (!behavior.ownerInput) return null;

        const label = getFieldLabel(field);
        const required = isRequiredKey(field.key, requiredKeys);
        const fieldError = fieldErrors?.[field.key];
        const stringValue = String(values[field.key] ?? "");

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
