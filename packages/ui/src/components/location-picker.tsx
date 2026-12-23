"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  Map,
  useApiLoadingStatus,
  useMap,
  type MapMouseEvent,
} from "@vis.gl/react-google-maps";
import {
  faAnchor,
  faLocationCrosshairs,
  faLocationDot,
  faSatellite,
  faMapLocationDot,
  FontAwesomeIcon,
} from "../icons";
import { cn } from "../lib/cn";
import { foldPlace, matchOurPlaces, type OurPlace } from "../lib/our-places";
import { Button } from "./button";
import { Field, Input } from "./form";
import { Spinner } from "./feedback";
import {
  isSpecificSpot,
  useGoogleMapsAuthFailed,
  usePlaceAutocomplete,
  useReverseGeocode,
  type PlaceSuggestion,
} from "../hooks/use-place-autocomplete";

export type LocationPickerValue = {
  latitude: number | null;
  longitude: number | null;
  address?: string | null;
  marina?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  /** Google Places id of the picked marina/harbour; null after a free pin. */
  placeId?: string | null;
};

export type LocationPickerProps = {
  /** Browser key for the Maps JavaScript API and Places API (New), restricted to our domains. */
  apiKey?: string;
  /** Map ID from the Google Cloud console (needed for the pin); Google's demo id when missing. */
  mapId?: string;
  value: LocationPickerValue;
  onChange: (value: LocationPickerValue) => void;
  className?: string;
  /** Marina/city names already used by other listings, offered first while typing. */
  knownLocations?: string[];
  /** The site's popular locations, offered before everything else; picking one moves the pin. */
  popularPlaces?: OurPlace[];
};

/** Google's id for trying advanced markers; production should set its own Map ID. */
export const DEMO_MAP_ID = "DEMO_MAP_ID";
const DEFAULT_CENTER = { lat: 38.32, lng: 26.3 };
const DEFAULT_ZOOM = 6;
const PIN_ZOOM = 15;
/** Our locations are towns and shores: close enough to place the pin by hand. */
const AREA_ZOOM = 13;

function formatCoord(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toFixed(5);
}

function ManualCoordinateFallback({
  value,
  onChange,
}: {
  value: LocationPickerValue;
  onChange: (value: LocationPickerValue) => void;
}) {
  const set = (key: "latitude" | "longitude", raw: string) =>
    onChange({ ...value, [key]: raw === "" ? null : Number.parseFloat(raw), placeId: null });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Enlem (latitude)">
        <Input type="number" step="any" placeholder="38.322" value={value.latitude ?? ""} onChange={(e) => set("latitude", e.target.value)} />
      </Field>
      <Field label="Boylam (longitude)">
        <Input type="number" step="any" placeholder="26.305" value={value.longitude ?? ""} onChange={(e) => set("longitude", e.target.value)} />
      </Field>
    </div>
  );
}

function MapUnavailable({ value, onChange, className, reason }: LocationPickerProps & { reason: string }) {
  return (
    <div className={cn("space-y-3 rounded-card border border-warning-200 bg-warning-50 p-4", className)}>
      <p className="text-body-sm text-warning-800">{reason} Enlem ve boylamı elle girebilirsin.</p>
      <ManualCoordinateFallback value={value} onChange={onChange} />
    </div>
  );
}

export function LocationPicker(props: LocationPickerProps) {
  if (!props.apiKey) {
    return <MapUnavailable {...props} reason="Harita şu an yüklenemiyor (Google Maps anahtarı tanımlı değil)." />;
  }
  return (
    <APIProvider apiKey={props.apiKey} language="tr" region="TR">
      <GoogleLocationPicker {...props} />
    </APIProvider>
  );
}

function GoogleLocationPicker(props: LocationPickerProps) {
  const { mapId, value, onChange, className, knownLocations = [], popularPlaces = [] } = props;
  const status = useApiLoadingStatus();
  const authFailed = useGoogleMapsAuthFailed();
  const map = useMap();
  const [query, setQuery] = useState(value.marina || value.address || "");
  const [open, setOpen] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [busy, setBusy] = useState(false);
  const { suggestions, loading, error, resolve } = usePlaceAutocomplete(open ? query : "");
  const reverseGeocode = useReverseGeocode();
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasPin =
    value.latitude != null && !Number.isNaN(value.latitude) && value.longitude != null && !Number.isNaN(value.longitude);

  // Where the map opens; later moves come from searches, clicks and drags.
  const [initialCenter] = useState(() =>
    hasPin ? { lat: value.latitude as number, lng: value.longitude as number } : DEFAULT_CENTER
  );

  useEffect(() => () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
  }, []);

  const matchingKnown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    const filtered = q ? knownLocations.filter((n) => n.toLocaleLowerCase("tr").includes(q)) : knownLocations;
    return filtered.slice(0, 6);
  }, [knownLocations, query]);

  // The saved text is not a search: until something is typed the field offers the popular ones.
  const popular = useMemo(
    () => matchOurPlaces(popularPlaces, query === (value.marina || value.address || "") ? "" : query),
    [popularPlaces, query, value.marina, value.address]
  );
  const popularNames = new Set(popular.map((p) => foldPlace(p.name)));
  const otherKnown = matchingKnown.filter((name) => !popularNames.has(foldPlace(name)));

  if (authFailed || status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
    return (
      <MapUnavailable
        {...props}
        reason="Google Haritalar açılmadı (anahtar bu adrese izin vermiyor ya da Maps JavaScript API kapalı)."
      />
    );
  }

  function applyKnownLocation(name: string) {
    // Only a name: the captain still places the pin. Both fields are set because the
    // boat wizard reads `marina` and the experience meeting point reads `address`.
    onChange({ ...value, marina: name, address: name });
    setQuery(name);
    setOpen(false);
  }

  function pickPopular(p: OurPlace) {
    setOpen(false);
    setQuery(p.name);
    const { latitude, longitude, ...rest } = p.place;
    // A whole province has no point of its own: the search goes on inside it.
    if (latitude == null || longitude == null) return;
    onChange({
      latitude,
      longitude,
      address: rest.address,
      marina: rest.marina ?? "",
      city: rest.city ?? "",
      region: rest.region ?? "",
      country: rest.country,
      placeId: null,
    });
    map?.panTo({ lat: latitude, lng: longitude });
    map?.setZoom(AREA_ZOOM);
  }

  async function pick(suggestion: PlaceSuggestion) {
    setOpen(false);
    setQuery(suggestion.primaryText);
    setBusy(true);
    const place = await resolve(suggestion);
    setBusy(false);
    if (!place) return;
    const spot = isSpecificSpot(place.types);
    onChange({
      latitude: place.lat,
      longitude: place.lng,
      address: place.address ?? value.address ?? null,
      marina: spot ? place.name : (value.marina ?? null),
      city: place.city ?? value.city ?? null,
      region: place.region ?? value.region ?? null,
      country: place.country ?? value.country ?? null,
      placeId: place.placeId,
    });
    if (map) {
      if (!spot && place.viewport) map.fitBounds(place.viewport);
      else {
        map.panTo({ lat: place.lat, lng: place.lng });
        map.setZoom(PIN_ZOOM);
      }
    }
    setQuery(place.name);
  }

  /** `placeId`: the Google place the pin now marks, or null for a free pin. */
  async function movePin(lat: number, lng: number, placeId: string | null) {
    const moved: LocationPickerValue = { ...value, latitude: lat, longitude: lng, placeId };
    onChange(moved);
    setBusy(true);
    const found = await reverseGeocode(lat, lng);
    setBusy(false);
    if (found) {
      onChange({
        ...moved,
        address: found.address ?? moved.address ?? null,
        city: found.city ?? moved.city ?? null,
        region: found.region ?? moved.region ?? null,
        country: found.country ?? moved.country ?? null,
      });
    }
  }

  function onMapClick(event: MapMouseEvent) {
    const point = event.detail.latLng;
    if (!point) return;
    // A click on a Google place icon (a marina, a harbour) adopts that place.
    if (event.detail.placeId) event.stop();
    void movePin(point.lat, point.lng, event.detail.placeId ?? null);
  }

  function goToMyLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude, longitude } = pos.coords;
      map?.panTo({ lat: latitude, lng: longitude });
      map?.setZoom(PIN_ZOOM);
      void movePin(latitude, longitude, null);
    });
  }

  const showList = open && (query.trim().length >= 2 || popular.length > 0 || matchingKnown.length > 0);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="relative">
        <Field label="Marina, liman veya şehir ara">
          <Input
            value={query}
            placeholder="Marina, liman veya şehir ara…"
            autoComplete="off"
            role="combobox"
            aria-expanded={showList}
            aria-autocomplete="list"
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              blurTimer.current = setTimeout(() => setOpen(false), 150);
            }}
          />
        </Field>
        {showList ? (
          <div
            role="listbox"
            className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
            onMouseDown={(e) => e.preventDefault()}
          >
            {popular.length > 0 ? (
              <div className="border-b border-gray-100 pb-1">
                <p className="px-3 pb-1 pt-2 text-caption font-semibold text-gray-500">Popüler lokasyonlar</p>
                {popular.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-gray-50"
                    onClick={() => pickPopular(p)}
                  >
                    <FontAwesomeIcon icon={faAnchor} className="mt-1 text-[12px] text-gray-400" aria-hidden />
                    <span>
                      <span className="block text-body-sm font-medium text-gray-900">{p.name}</span>
                      {p.sub ? <span className="block text-caption text-gray-500">{p.sub}</span> : null}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
            {otherKnown.length > 0 ? (
              <div className="border-b border-gray-100 pb-1">
                <p className="px-3 pb-1 pt-2 text-caption font-semibold uppercase tracking-wide text-gray-400">Daha önce kullanılan</p>
                {otherKnown.map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-body-sm text-gray-800 hover:bg-gray-50"
                    onClick={() => applyKnownLocation(name)}
                  >
                    <FontAwesomeIcon icon={faAnchor} className="text-[12px] text-gray-400" aria-hidden />
                    {name}
                  </button>
                ))}
              </div>
            ) : null}
            {query.trim().length >= 2 && loading && suggestions.length === 0 ? (
              <div className="flex items-center gap-2 px-3 py-2 text-body-sm text-gray-500">
                <Spinner className="h-4 w-4" /> Aranıyor…
              </div>
            ) : null}
            {query.trim().length >= 2 && !loading && !error && suggestions.length === 0 ? (
              <p className="px-3 py-2 text-body-sm text-gray-500">Sonuç bulunamadı. Haritaya tıklayarak da işaretleyebilirsin.</p>
            ) : null}
            {suggestions.map((s) => (
              <button
                key={s.placeId}
                type="button"
                role="option"
                aria-selected={false}
                className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-gray-50"
                onClick={() => void pick(s)}
              >
                <FontAwesomeIcon icon={faLocationDot} className="mt-1 text-[12px] text-gray-400" aria-hidden />
                <span>
                  <span className="block text-body-sm font-medium text-gray-900">{s.primaryText}</span>
                  {s.secondaryText ? <span className="block text-caption text-gray-500">{s.secondaryText}</span> : null}
                </span>
              </button>
            ))}
            {error ? <p className="px-3 py-2 text-caption text-danger-600">{error}</p> : null}
            {suggestions.length > 0 ? (
              <p className="px-3 pb-1 pt-2 text-right text-[11px] text-gray-400">Google Maps</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="relative overflow-hidden rounded-card border border-gray-200">
        <Map
          mapId={mapId || DEMO_MAP_ID}
          defaultCenter={initialCenter}
          defaultZoom={hasPin ? PIN_ZOOM : DEFAULT_ZOOM}
          mapTypeId={satellite ? "hybrid" : "roadmap"}
          gestureHandling="cooperative"
          disableDefaultUI
          zoomControl
          clickableIcons
          onClick={onMapClick}
          style={{ width: "100%", height: 420 }}
        >
          {hasPin ? (
            <AdvancedMarker
              position={{ lat: value.latitude as number, lng: value.longitude as number }}
              draggable
              title="Kalkış noktası"
              onDragEnd={(e) => {
                const point = e.latLng;
                // Fine-tuning the pin keeps the picked marina.
                if (point) void movePin(point.lat(), point.lng(), value.placeId ?? null);
              }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 text-white shadow-lg ring-4 ring-white">
                <FontAwesomeIcon icon={faAnchor} className="text-[18px]" />
              </div>
            </AdvancedMarker>
          ) : null}
        </Map>

        <div className="absolute left-3 top-3 flex gap-2">
          <Button type="button" size="sm" variant="outline" className="bg-white/95" onClick={() => setSatellite((v) => !v)}>
            <FontAwesomeIcon icon={satellite ? faMapLocationDot : faSatellite} className="mr-1" />
            {satellite ? "Harita" : "Uydu"}
          </Button>
          <Button type="button" size="sm" variant="outline" className="bg-white/95" onClick={goToMyLocation}>
            <FontAwesomeIcon icon={faLocationCrosshairs} className="mr-1" />
            Konumum
          </Button>
        </div>
      </div>

      {!hasPin ? (
        <p className="text-body-sm text-gray-600">
          Teknenin kalktığı yeri haritada işaretle: arama yapabilir, haritaya tıklayabilir ya da iğneyi sürükleyebilirsin.
        </p>
      ) : (
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-body-sm text-gray-700">
          <div className="font-medium text-ink">
            Seçilen konum: {formatCoord(value.latitude)}, {formatCoord(value.longitude)}
          </div>
          {value.address ? <div className="mt-1 text-gray-600">{value.address}</div> : null}
          {busy ? <div className="mt-1 text-caption text-gray-500">Adres güncelleniyor…</div> : null}
        </div>
      )}
    </div>
  );
}
