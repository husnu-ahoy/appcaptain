"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
  type PhoneNumber,
} from "libphonenumber-js";
import examples from "libphonenumber-js/mobile/examples";
import { TR_PHONE_DIGITS } from "@ahoy/shared";
import { Icon } from "../ds";

/**
 * Telefon: solda bayrak + ülke kodu seçici, sağda numara. Numara seçilen ülkenin
 * kurallarına göre denetlenir (libphonenumber-js) ve uluslararası biçimde saklanır
 * ("+90 532 123 45 67"). SMS gönderilmez; yalnız biçim kontrolü.
 */

export interface PhoneValue {
  country: CountryCode;
  /** Kutuya yazılan numara (ülke kodu olmadan). */
  national: string;
}

const DEFAULT_COUNTRY: CountryCode = "TR";

/** Kutudaki yazılış. Türkiye'de başa 0 konmaz: +90 yanında yazar, numara 10 hanedir. */
const nationalText = (phone: PhoneNumber) =>
  phone.countryCallingCode === "90" ? phone.formatNational().replace(/^0/, "") : phone.formatNational();

/** Yazılanı ülkenin numara uzunluğunda keser: Türkiye'de 10 hane, ötekilerde o ülkenin en uzun numarası. */
function limitNational(text: string, country: CountryCode): string {
  let out = text.replace(/[^\d\s()/-]/g, "");
  if (country === "TR") {
    const digits = out.replace(/\D/g, "").replace(/^(00)?90(?=\d{10})/, "").replace(/^0+/, "").slice(0, TR_PHONE_DIGITS);
    if (digits.length < TR_PHONE_DIGITS && !/^[\s(]*0/.test(out)) return out;
    return digits.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4");
  }
  while (out && validatePhoneNumberLength(out, country) === "TOO_LONG") out = out.replace(/\d\D*$/, "");
  return out;
}

/** Kayıtlı numarayı (eski serbest yazılmış olanlar dahil) seçici değerine çevirir. */
export function phoneFromStored(stored: string | null | undefined): PhoneValue {
  const text = (stored ?? "").trim();
  if (!text) return { country: DEFAULT_COUNTRY, national: "" };
  const parsed = parsePhoneNumberFromString(text, DEFAULT_COUNTRY);
  if (parsed?.country) return { country: parsed.country, national: nationalText(parsed) };
  return { country: DEFAULT_COUNTRY, national: text };
}

/** Seçili ülkenin örnek cep numarası: kutunun içinde ve altındaki satırda gösterilir. */
export function phoneExample(country: CountryCode): { national: string; international: string } | null {
  if (country === "TR") return { national: "532 123 45 67", international: "+90 532 123 45 67" };
  const example = getExampleNumber(country, examples);
  return example ? { national: example.formatNational(), international: example.formatInternational() } : null;
}

export type PhoneCheck = { ok: true; value: string } | { ok: false; error: string };

/** Kaydetmeden önce: geçerliyse uluslararası biçim, değilse kutunun altına yazılacak cümle. */
export function checkPhone(phone: PhoneValue, countryName: (code: CountryCode) => string): PhoneCheck {
  const text = phone.national.trim();
  if (!text) return { ok: false, error: "Telefon numaranı yaz." };
  const parsed = parsePhoneNumberFromString(text, phone.country);
  if (!parsed || !parsed.isValid()) {
    return {
      ok: false,
      error: `Bu numara ${countryName(phone.country)} için geçerli görünmüyor. Ülke kodunu ve numarayı kontrol et.`,
    };
  }
  return { ok: true, value: parsed.formatInternational() };
}

/** Türkçe ülke adları (tarayıcının kendi listesi). */
export function useCountryNames() {
  return useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames(["tr"], { type: "region" });
    } catch {
      names = null;
    }
    return (code: CountryCode) => names?.of(code) ?? code;
  }, []);
}

const fold = (text: string) =>
  text
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");

/** Bayraklar (~47 KB) yalnız bu alan açılınca, tek parça olarak yüklenir. */
type FlagSet = Record<string, string>;
let flagSet: Promise<FlagSet> | null = null;
function loadFlags(): Promise<FlagSet> {
  flagSet ??= import("country-flag-icons/string/3x2").then((m) => m as unknown as FlagSet);
  return flagSet;
}

function Flag({ code, flags }: { code: string; flags: FlagSet | null }) {
  const svg = flags?.[code];
  if (!svg) return <span className="cp-flag" aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="cp-flag" src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} alt="" aria-hidden />;
}

export function PhoneField({
  value,
  onChange,
  onBlur,
  error,
}: {
  value: PhoneValue;
  onChange: (next: PhoneValue) => void;
  onBlur?: () => void;
  error?: boolean;
}) {
  const countryName = useCountryNames();
  const [flags, setFlags] = useState<FlagSet | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let alive = true;
    void loadFlags().then((set) => {
      if (alive) setFlags(set);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Türkiye en üstte, kalanı Türkçe alfabe sırasıyla.
  const countries = useMemo(() => {
    const collator = new Intl.Collator("tr");
    const all = getCountries().map((code) => ({
      code,
      name: countryName(code),
      dial: `+${getCountryCallingCode(code)}`,
    }));
    all.sort((a, b) => (a.code === "TR" ? -1 : b.code === "TR" ? 1 : collator.compare(a.name, b.name)));
    return all;
  }, [countryName]);

  const shown = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return countries;
    const digits = q.replace(/[^\d]/g, "");
    return countries.filter(
      (c) => fold(c.name).includes(q) || c.code.toLowerCase() === q || (digits && c.dial.slice(1).startsWith(digits))
    );
  }, [countries, query]);

  useEffect(() => {
    if (!open) return;
    setActive(0);
    requestAnimationFrame(() => searchRef.current?.focus());
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function pick(code: CountryCode) {
    onChange({ country: code, national: limitNational(value.national, code) });
    setOpen(false);
    setQuery("");
    requestAnimationFrame(() => numberRef.current?.focus());
  }

  /** "+44 7911…" yapıştırılırsa ülke de ona göre değişir. */
  function changeNumber(text: string) {
    if (text.trim().startsWith("+")) {
      const parsed = parsePhoneNumberFromString(text);
      if (parsed?.country) {
        onChange({ country: parsed.country, national: nationalText(parsed) });
        return;
      }
    }
    onChange({ ...value, national: limitNational(text, value.country) });
  }

  function tidy() {
    const parsed = parsePhoneNumberFromString(value.national, value.country);
    if (parsed?.isValid()) {
      const country = parsed.country ?? value.country;
      const national = nationalText(parsed);
      if (country !== value.country || national !== value.national) onChange({ country, national });
    }
    onBlur?.();
  }

  const current = countries.find((c) => c.code === value.country);

  return (
    <div className="cp-phone" ref={boxRef}>
      <button
        type="button"
        className="cp-input cp-phone-country"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Ülke kodu: ${current?.name ?? value.country} ${current?.dial ?? ""}`}
        aria-invalid={error || undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <Flag code={value.country} flags={flags} />
        <span>{current?.dial}</span>
        <Icon name="chevron-down" className="cp-icon--sm" />
      </button>
      <input
        ref={numberRef}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        className="cp-input"
        aria-invalid={error || undefined}
        aria-label="Telefon numarası"
        placeholder={phoneExample(value.country)?.national}
        maxLength={30}
        value={value.national}
        onChange={(e) => changeNumber(e.target.value)}
        onBlur={tidy}
      />
      {open ? (
        <div className="cp-menu cp-picker">
          <div className="cp-picker-search">
            <Icon name="search" className="cp-icon--sm" />
            <input
              ref={searchRef}
              className="cp-input"
              placeholder="Ülke ya da kod ara"
              aria-label="Ülke ya da kod ara"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={shown[active] ? `${listId}-${shown[active]!.code}` : undefined}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((i) => Math.min(i + 1, shown.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  const hit = shown[active];
                  if (hit) pick(hit.code);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setOpen(false);
                }
              }}
            />
          </div>
          <ul className="cp-picker-list" role="listbox" id={listId} ref={listRef} aria-label="Ülkeler">
            {shown.length === 0 ? <li className="cp-picker-empty">Sonuç yok</li> : null}
            {shown.map((c, i) => (
              <li
                key={c.code}
                id={`${listId}-${c.code}`}
                data-index={i}
                role="option"
                aria-selected={c.code === value.country}
                className={i === active ? "cp-picker-item is-active" : "cp-picker-item"}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c.code)}
              >
                <Flag code={c.code} flags={flags} />
                <span className="cp-picker-name">{c.name}</span>
                <span className="cp-picker-meta">{c.dial}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
