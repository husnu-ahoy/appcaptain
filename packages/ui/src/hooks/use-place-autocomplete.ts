/// <reference types="google.maps" />
// (google.maps types, resolved from this package even when an app compiles its source;
// a triple-slash directive only works before the first statement, so it precedes "use client".)
"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";

/**
 * Google Places API (New) through the Maps JavaScript API: autocomplete while
 * typing, details of the picked place, and an optional reverse lookup for a
 * pin. Must render inside @vis.gl/react-google-maps' <APIProvider>.
 *
 * Billing: keystrokes and the final details call share one session token, so
 * one search costs one session. A new session starts after each pick.
 *
 * Storage (Google Maps Platform terms): callers may keep `placeId` for good.
 * Names, addresses and coordinates returned here are shown to the person, who
 * confirms or edits them; only what they confirm is saved, never a cache of
 * Google's data.
 */

export interface PlaceSuggestion {
  placeId: string;
  /** e.g. "Bebek" */
  primaryText: string;
  /** e.g. "Beşiktaş/İstanbul, Türkiye": tells same-named places apart. */
  secondaryText: string;
  types: string[];
  prediction: google.maps.places.PlacePrediction;
}

export interface AddressParts {
  /** Town or district ("Bodrum", "Göcek", "Beşiktaş"). */
  city: string | null;
  /** Province ("Muğla", "İstanbul"). */
  region: string | null;
  country: string | null;
}

export interface ResolvedPlace extends AddressParts {
  placeId: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  viewport: google.maps.LatLngBoundsLiteral | null;
  types: string[];
}

export interface ReverseGeocodeResult extends AddressParts {
  address: string | null;
}

type Component = { types: string[]; longText?: string | null; long_name?: string };

const componentText = (c: Component) => c.longText ?? c.long_name ?? null;

/** Town/district, province and country from Places or Geocoder address components. */
export function addressPartsFrom(components: Component[] | null | undefined): AddressParts {
  const list = components ?? [];
  const pick = (...types: string[]) => {
    for (const type of types) {
      const hit = list.find((c) => c.types.includes(type));
      const text = hit ? componentText(hit) : null;
      if (text) return text;
    }
    return null;
  };
  return {
    city: pick("locality", "postal_town", "administrative_area_level_2"),
    region: pick("administrative_area_level_1"),
    country: pick("country"),
  };
}

/** Place types that are a specific spot (a marina, a harbour), not an area. */
export function isSpecificSpot(types: string[]): boolean {
  return types.some((t) => t === "marina" || t === "establishment" || t === "point_of_interest" || t === "premise");
}

/** How far around `near` counts as close; Google's limit for a bias circle. */
const NEAR_METRES = 50_000;
/** Türkiye's coasts. Without a hint Google favours the visitor's own address, so "Çeşme" gave a café around the corner. */
const COASTS = { west: 25.6, south: 35.8, east: 36.6, north: 41.9 };

/** For searches about where a boat leaves from: towns, neighbourhoods, districts, marinas and islands; no shops or streets. */
export const HARBOUR_PLACE_TYPES = ["locality", "administrative_area_level_4", "administrative_area_level_2", "marina", "island"];

const NO_SUGGESTIONS: PlaceSuggestion[] = [];

export function usePlaceAutocomplete(
  query: string,
  options: {
    regionCodes?: string[];
    minLength?: number;
    debounceMs?: number;
    /** Only places whose primary type is one of these (Google allows five). Pass a constant. */
    primaryTypes?: string[];
    /** Places around this point come first; others are still found. */
    near?: { lat: number; lng: number } | null;
    /** Language of the names; Turkish unless the page is in another one. */
    language?: string;
  } = {}
) {
  const places = useMapsLibrary("places");
  // Results remember the text they were fetched for: while a newer text is still
  // loading, the old list is hidden, so nobody clicks a stale suggestion.
  const [result, setResult] = useState<{ input: string; items: PlaceSuggestion[] }>({ input: "", items: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const regions = (options.regionCodes ?? ["tr"]).join(",");
  const minLength = options.minLength ?? 2;
  const debounceMs = options.debounceMs ?? 250;
  const { primaryTypes, language = "tr" } = options;
  const nearLat = options.near?.lat;
  const nearLng = options.near?.lng;

  useEffect(() => {
    const input = query.trim();
    if (!places || input.length < minLength) {
      setResult({ input: "", items: [] });
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        sessionRef.current ??= new places.AutocompleteSessionToken();
        const { suggestions: raw } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          sessionToken: sessionRef.current,
          includedRegionCodes: regions.split(","),
          language,
          region: "tr",
          ...(primaryTypes ? { includedPrimaryTypes: primaryTypes } : {}),
          locationBias:
            nearLat !== undefined && nearLng !== undefined ? { center: { lat: nearLat, lng: nearLng }, radius: NEAR_METRES } : COASTS,
        });
        if (!alive) return;
        setResult({
          input,
          items: raw.flatMap((s) => {
            const p = s.placePrediction;
            if (!p) return [];
            return [
              {
                placeId: p.placeId,
                primaryText: p.mainText?.text ?? p.text.text,
                secondaryText: p.secondaryText?.text ?? "",
                types: p.types ?? [],
                prediction: p,
              },
            ];
          }),
        });
        setError(null);
      } catch {
        if (alive) {
          setResult({ input, items: [] });
          setError("Yer araması şu an yanıt vermiyor. Haritaya tıklayarak da seçebilirsin.");
        }
      } finally {
        if (alive) setLoading(false);
      }
    }, debounceMs);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [places, query, regions, minLength, debounceMs, primaryTypes, nearLat, nearLng, language]);

  /** Details of the picked suggestion. Ends the billing session. */
  const resolve = useCallback(async (suggestion: PlaceSuggestion): Promise<ResolvedPlace | null> => {
    try {
      const place = suggestion.prediction.toPlace();
      await place.fetchFields({
        fields: ["id", "displayName", "formattedAddress", "location", "viewport", "addressComponents", "types"],
      });
      sessionRef.current = null;
      if (!place.location) return null;
      return {
        placeId: place.id,
        name: place.displayName ?? suggestion.primaryText,
        address: place.formattedAddress ?? null,
        lat: place.location.lat(),
        lng: place.location.lng(),
        viewport: place.viewport ? place.viewport.toJSON() : null,
        types: place.types ?? suggestion.types,
        ...addressPartsFrom(place.addressComponents as Component[] | undefined),
      };
    } catch {
      sessionRef.current = null;
      return null;
    }
  }, []);

  /** The person picked a suggestion by name only: the next search is a new session. */
  const endSession = useCallback(() => {
    sessionRef.current = null;
  }, []);

  const current = query.trim();
  const suggestions = result.input === current ? result.items : NO_SUGGESTIONS;
  // Typed text whose results have not arrived yet counts as loading (debounce included).
  const pending = !!places && current.length >= minLength && result.input !== current;
  return { ready: !!places, suggestions, loading: loading || pending, error, resolve, endSession };
}

/**
 * Address for a pin (Geocoding API). Returns null when the Geocoding API is not
 * enabled for the key or finds nothing; the pin itself is never affected.
 */
export function useReverseGeocode() {
  const geocoding = useMapsLibrary("geocoding");
  return useCallback(
    async (lat: number, lng: number): Promise<ReverseGeocodeResult | null> => {
      if (!geocoding) return null;
      try {
        const { results } = await new geocoding.Geocoder().geocode({ location: { lat, lng }, language: "tr", region: "tr" });
        const best = results[0];
        if (!best) return null;
        return { address: best.formatted_address ?? null, ...addressPartsFrom(best.address_components as Component[]) };
      } catch {
        return null;
      }
    },
    [geocoding]
  );
}

/* ------------------------- rejected keys ------------------------- */

let authFailed = false;
const authListeners = new Set<() => void>();

/**
 * Google calls window.gm_authFailure() when it rejects the key (invalid key, a
 * domain the key does not allow, an API that is off). The React library does
 * not report this, so we listen ourselves; the previous handler, if any, still runs.
 */
function installAuthFailureHook() {
  if (typeof window === "undefined") return;
  const w = window as unknown as { gm_authFailure?: () => void; __ahoyAuthHook?: boolean };
  if (w.__ahoyAuthHook) return;
  w.__ahoyAuthHook = true;
  const previous = w.gm_authFailure;
  w.gm_authFailure = () => {
    authFailed = true;
    authListeners.forEach((notify) => notify());
    previous?.();
  };
}

/** True once Google has rejected the Maps key on this page; maps should step aside. */
export function useGoogleMapsAuthFailed(): boolean {
  return useSyncExternalStore(
    (notify) => {
      installAuthFailureHook();
      authListeners.add(notify);
      return () => {
        authListeners.delete(notify);
      };
    },
    () => authFailed,
    () => false
  );
}
