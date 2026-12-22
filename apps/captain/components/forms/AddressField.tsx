"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { useGoogleMapsAuthFailed, usePlaceAutocomplete, type PlaceSuggestion } from "@ahoy/ui";
import { Icon } from "../ds";
import { api, type PublicDestination } from "../../lib/api";

/**
 * Adres / konum: yazarken önce sitenin popüler lokasyonları, altında Google Maps
 * önerileri çıkar. Seçilen yerin adı kutuya yazılır ve öyle kaydedilir (veritabanı
 * değişmez); kaptan isterse elle düzeltebilir ya da serbest yazabilir.
 * Google anahtarı yoksa ya da Google reddederse yalnız bizim öneriler kalır.
 */

interface OurPlace {
  key: string;
  name: string;
  sub: string;
  /** Kutuya yazılacak metin, ör. "Bebek, Beşiktaş, İstanbul". */
  label: string;
  folded: string;
}

interface GoogleResults {
  suggestions: PlaceSuggestion[];
  loading: boolean;
}

/** Boş kutuya tıklanınca gösterilen popüler yer sayısı. */
const FIRST_LOOK = 8;
const OUR_MAX = 6;
const GOOGLE_MAX = 5;

const fold = (text: string) =>
  text
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");

function toPlace(d: PublicDestination): OurPlace {
  // "Beşiktaş, İstanbul (Boğaz)" → "Beşiktaş, İstanbul"; il kartının alt yazısı ("Boğaz ve Adalar") adres değildir.
  const subtitle = (d.subtitle ?? "").replace(/\s*\([^)]*\)\s*/g, " ").trim();
  const sub = d.kind === "PROVINCE" ? "" : subtitle || d.parent?.name || "";
  const label = sub ? `${d.name}, ${sub}` : d.name;
  return { key: d.slug, name: d.name, sub, label, folded: fold(`${d.name} ${sub}`) };
}

let ourPlaces: Promise<OurPlace[]> | null = null;
function loadOurPlaces(): Promise<OurPlace[]> {
  ourPlaces ??= api
    .getPublicDestinations()
    .then((res) => res.items.map(toPlace))
    .catch(() => {
      ourPlaces = null;
      return [];
    });
  return ourPlaces;
}

export interface AddressFieldProps {
  value: string;
  onChange: (text: string) => void;
  error?: boolean;
  maxLength?: number;
}

export function AddressField(props: AddressFieldProps) {
  // Google yalnız kaptan yazmaya başlayınca aranır; kayıtlı adres açılışta aranmaz.
  const [query, setQuery] = useState("");
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const render = (google: GoogleResults | null) => (
    <AddressCombo {...props} query={query} setQuery={setQuery} google={google} />
  );
  if (!apiKey) return render(null);
  return (
    <APIProvider apiKey={apiKey} language="tr" region="TR">
      <WithGoogle query={query}>{render}</WithGoogle>
    </APIProvider>
  );
}

function WithGoogle({ query, children }: { query: string; children: (google: GoogleResults | null) => ReactNode }) {
  const failed = useGoogleMapsAuthFailed();
  const { ready, suggestions, loading } = usePlaceAutocomplete(query);
  return <>{children(failed || !ready ? null : { suggestions, loading })}</>;
}

type Option =
  | { kind: "ours"; key: string; place: OurPlace }
  | { kind: "google"; key: string; suggestion: PlaceSuggestion };

function AddressCombo({
  value,
  onChange,
  error,
  maxLength = 300,
  query,
  setQuery,
  google,
}: AddressFieldProps & { query: string; setQuery: (q: string) => void; google: GoogleResults | null }) {
  const [places, setPlaces] = useState<OurPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    void loadOurPlaces().then((list) => {
      if (alive) setPlaces(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const ours = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return places.slice(0, FIRST_LOOK);
    const starts = places.filter((p) => fold(p.name).startsWith(q));
    const contains = places.filter((p) => !starts.includes(p) && p.folded.includes(q));
    return [...starts, ...contains].slice(0, OUR_MAX);
  }, [places, query]);

  const googleItems = query.trim() && google ? google.suggestions.slice(0, GOOGLE_MAX) : [];

  const options: Option[] = [
    ...ours.map((place) => ({ kind: "ours" as const, key: `o-${place.key}`, place })),
    ...googleItems.map((suggestion) => ({ kind: "google" as const, key: `g-${suggestion.placeId}`, suggestion })),
  ];

  const searchingGoogle = !!google && !!query.trim() && google.loading;
  const showList = open && (options.length > 0 || searchingGoogle);

  function pick(option: Option) {
    const text =
      option.kind === "ours"
        ? option.place.label
        : option.suggestion.prediction.text?.text ??
          [option.suggestion.primaryText, option.suggestion.secondaryText].filter(Boolean).join(", ");
    onChange(text.slice(0, maxLength));
    setQuery("");
    setOpen(false);
    setActive(-1);
  }

  const optionId = (o: Option) => `${listId}-${o.key}`;

  return (
    <div className="cp-combo" ref={boxRef}>
      <input
        className="cp-input"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && options[active] ? optionId(options[active]!) : undefined}
        aria-invalid={error || undefined}
        autoComplete="off"
        maxLength={maxLength}
        placeholder="Marina, ilçe ya da adres ara"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setQuery(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, options.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, -1));
          } else if (e.key === "Enter" && showList && options[active]) {
            e.preventDefault();
            pick(options[active]!);
          } else if (e.key === "Escape" || e.key === "Tab") {
            setOpen(false);
          }
        }}
      />
      {showList ? (
        <div className="cp-menu cp-picker">
          <ul className="cp-picker-list" role="listbox" id={listId} aria-label="Önerilen yerler">
            {ours.length > 0 ? (
              <li className="cp-picker-group" role="presentation">
                Popüler lokasyonlar
              </li>
            ) : null}
            {options.map((option, i) => {
              const first = option.kind === "google" && (i === 0 || options[i - 1]!.kind !== "google");
              const name = option.kind === "ours" ? option.place.name : option.suggestion.primaryText;
              const sub = option.kind === "ours" ? option.place.sub : option.suggestion.secondaryText;
              return (
                <GroupedItem key={option.key} googleHeader={first}>
                  <li
                    id={optionId(option)}
                    role="option"
                    aria-selected={i === active}
                    className={i === active ? "cp-picker-item is-active" : "cp-picker-item"}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(option)}
                  >
                    <Icon name={option.kind === "ours" ? "anchor" : "map-pin"} className="cp-icon--sm" />
                    <span className="cp-picker-text">
                      <span className="cp-picker-name">{name}</span>
                      {sub ? <span className="cp-picker-sub">{sub}</span> : null}
                    </span>
                  </li>
                </GroupedItem>
              );
            })}
            {searchingGoogle && googleItems.length === 0 ? (
              <li className="cp-picker-empty" role="presentation">
                Aranıyor…
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Google sonuçlarının başına "Google Maps" başlığı (Google'ın haritasız gösterim kuralı). */
function GroupedItem({ googleHeader, children }: { googleHeader: boolean; children: ReactNode }) {
  return (
    <>
      {googleHeader ? (
        <li className="cp-picker-group" role="presentation">
          Google Maps
        </li>
      ) : null}
      {children}
    </>
  );
}
