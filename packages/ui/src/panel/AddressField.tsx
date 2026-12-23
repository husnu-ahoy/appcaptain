"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { isSpecificSpot, useGoogleMapsAuthFailed, usePlaceAutocomplete, type PlaceSuggestion, type ResolvedPlace } from "../hooks/use-place-autocomplete";
import { matchOurPlaces, toOurPlace, type OurPlace, type PickedPlace, type PublicDestination } from "../lib/our-places";
import { Icon } from "./icons";

/**
 * Adres / konum: yazarken önce sitenin popüler lokasyonları, altında Google Maps
 * önerileri çıkar. Seçilen yerin adı kutuya yazılır ve öyle kaydedilir; elle düzeltilebilir
 * ya da serbest yazılabilir. `onPick` verilirse yerin koordinatı da gelir.
 * Google anahtarı yoksa ya da Google reddederse yalnız bizim öneriler kalır.
 */

interface GoogleResults {
  suggestions: PlaceSuggestion[];
  loading: boolean;
  resolve: (suggestion: PlaceSuggestion) => Promise<ResolvedPlace | null>;
}

const GOOGLE_MAX = 5;

export interface AddressFieldProps {
  value: string;
  onChange: (text: string) => void;
  error?: boolean;
  maxLength?: number;
  /** Google Maps browser key; without it only our own places are offered. */
  apiKey?: string;
  /** GET /public/destinations of the app this field sits in. */
  loadPlaces: () => Promise<{ items: PublicDestination[] }>;
  /** The picked place with its position; null once the text is edited by hand. */
  onPick?: (place: PickedPlace | null) => void;
}

/** A Google result as our own shape; no position for a whole province. */
function fromGoogle(p: ResolvedPlace, text: string): PickedPlace {
  const wide = p.types.some((t) => t === "administrative_area_level_1" || t === "country");
  return {
    name: p.name,
    address: text,
    latitude: wide ? null : p.lat,
    longitude: wide ? null : p.lng,
    marina: isSpecificSpot(p.types) ? p.name : null,
    city: p.city,
    region: p.region,
    country: p.country,
    placeId: wide ? null : p.placeId,
  };
}

export function AddressField(props: AddressFieldProps) {
  // Google yalnız kaptan yazmaya başlayınca aranır; kayıtlı adres açılışta aranmaz.
  const [query, setQuery] = useState("");
  const { apiKey } = props;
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
  const { ready, suggestions, loading, resolve } = usePlaceAutocomplete(query);
  return <>{children(failed || !ready ? null : { suggestions, loading, resolve })}</>;
}

type Option =
  | { kind: "ours"; key: string; place: OurPlace }
  | { kind: "google"; key: string; suggestion: PlaceSuggestion };

function AddressCombo({
  value,
  onChange,
  error,
  maxLength = 300,
  loadPlaces,
  onPick,
  query,
  setQuery,
  google,
}: AddressFieldProps & { query: string; setQuery: (q: string) => void; google: GoogleResults | null }) {
  const [places, setPlaces] = useState<OurPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  // Counts picks and edits: a slow answer from Google must not overwrite a later choice.
  const turn = useRef(0);

  useEffect(() => {
    let alive = true;
    loadPlaces()
      .then((res) => {
        if (alive) setPlaces(res.items.map(toOurPlace));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const ours = useMemo(() => matchOurPlaces(places, query), [places, query]);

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
    const mine = ++turn.current;
    if (!onPick) return;
    if (option.kind === "ours") onPick(option.place.place);
    else {
      onPick(null);
      void google?.resolve(option.suggestion).then((p) => {
        if (p && turn.current === mine) onPick(fromGoogle(p, text));
      });
    }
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
          turn.current++;
          onPick?.(null);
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
