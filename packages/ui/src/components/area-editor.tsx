/// <reference types="google.maps" />
// (google.maps types, resolved from this package even when an app compiles its source.)
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  Map,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
  type MapMouseEvent,
} from "@vis.gl/react-google-maps";
import { faLocationDot, FontAwesomeIcon } from "../icons";
import { cn } from "../lib/cn";
import { Button } from "./button";
import { Field, Input } from "./form";
import { Spinner } from "./feedback";
import { DEMO_MAP_ID } from "./location-picker";
import {
  useGoogleMapsAuthFailed,
  usePlaceAutocomplete,
  type PlaceSuggestion,
  type ResolvedPlace,
} from "../hooks/use-place-autocomplete";

/** [longitude, latitude] as in GeoJSON. */
type Position = [number, number];

export type AreaGeojson =
  | { type: "Polygon"; coordinates: Position[][] }
  | { type: "MultiPolygon"; coordinates: Position[][][] };

export interface AreaEditorValue {
  centerLat: number | null;
  centerLng: number | null;
  /** Circle areas; null when a polygon is drawn. */
  radiusKm: number | null;
  /** Drawn area; null for a circle. */
  areaGeojson: AreaGeojson | null;
  googlePlaceId: string | null;
}

export interface AreaEditorProps {
  /** Browser key for the Maps JavaScript API and Places API (New). */
  apiKey?: string;
  mapId?: string;
  value: AreaEditorValue;
  onChange: (value: AreaEditorValue) => void;
  /** Boats the current area would match (the API's preview), drawn as dots. */
  boats?: Array<{ id: string; title: string | null; lat: number; lng: number; status: string }>;
  /** A place was picked in the search: lets the form suggest a name and an address. */
  onPlacePicked?: (place: ResolvedPlace) => void;
  className?: string;
}

const MAP_ID = "ahoy-area-editor";
const DEFAULT_CENTER = { lat: 38.5, lng: 28.5 };
const BRAND = "#183D85";
export const AREA_RADIUS_MIN_KM = 0.3;
export const AREA_RADIUS_MAX_KM = 100;

const round = (n: number, step = 0.1) => Math.round(n / step) * step;
const clampRadius = (km: number) => Math.min(AREA_RADIUS_MAX_KM, Math.max(AREA_RADIUS_MIN_KM, round(km)));

/** The outer ring of the first polygon, without the closing point. */
function ringOf(area: AreaGeojson | null): Position[] {
  if (!area) return [];
  const ring = area.type === "Polygon" ? area.coordinates[0] : area.coordinates[0]?.[0];
  if (!ring || ring.length < 4) return [];
  return ring.slice(0, -1);
}

/** An octagon around a circle, so switching to drawing starts from the current area. */
function octagon(lat: number, lng: number, km: number): Position[] {
  const dLat = km / 110.574;
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * 2 * Math.PI;
    return [lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)] as Position;
  });
}

function polygonFrom(ring: Position[]): AreaGeojson | null {
  return ring.length >= 3 ? { type: "Polygon", coordinates: [[...ring, ring[0]!]] } : null;
}

/** Half the viewport's diagonal: a first radius for a picked town or neighbourhood. */
function radiusForViewport(v: google.maps.LatLngBoundsLiteral): number {
  const dLat = (v.north - v.south) * 110.574;
  const dLng = (v.east - v.west) * 111.32 * Math.cos((((v.north + v.south) / 2) * Math.PI) / 180);
  return clampRadius(Math.sqrt(dLat * dLat + dLng * dLng) / 2);
}

function ManualArea({ value, onChange, reason }: AreaEditorProps & { reason: string }) {
  const num = (raw: string) => (raw === "" ? null : Number.parseFloat(raw));
  return (
    <div className="space-y-3 rounded-card border border-warning-200 bg-warning-50 p-4">
      <p className="text-body-sm text-warning-800">{reason} Merkezi ve yarıçapı elle girebilirsin.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Merkez enlem">
          <Input type="number" step="any" value={value.centerLat ?? ""} onChange={(e) => onChange({ ...value, centerLat: num(e.target.value) })} />
        </Field>
        <Field label="Merkez boylam">
          <Input type="number" step="any" value={value.centerLng ?? ""} onChange={(e) => onChange({ ...value, centerLng: num(e.target.value) })} />
        </Field>
        <Field label="Yarıçap (km)">
          <Input
            type="number"
            step="0.1"
            min={AREA_RADIUS_MIN_KM}
            max={AREA_RADIUS_MAX_KM}
            value={value.radiusKm ?? ""}
            onChange={(e) => onChange({ ...value, radiusKm: num(e.target.value), areaGeojson: null })}
          />
        </Field>
      </div>
    </div>
  );
}

/**
 * The area of a destination on a Google map: a circle (centre and radius) or a
 * drawn polygon, with a place search to start from and the matched boats as dots.
 */
export function AreaEditor(props: AreaEditorProps) {
  if (!props.apiKey) return <ManualArea {...props} reason="Harita yüklenemiyor (Google Maps anahtarı tanımlı değil)." />;
  return (
    <APIProvider apiKey={props.apiKey} language="tr" region="TR">
      <GoogleAreaEditor {...props} />
    </APIProvider>
  );
}

function GoogleAreaEditor(props: AreaEditorProps) {
  const { value, onChange, boats = [], onPlacePicked, mapId, className } = props;
  const status = useApiLoadingStatus();
  const authFailed = useGoogleMapsAuthFailed();
  const map = useMap(MAP_ID);
  const [mode, setMode] = useState<"circle" | "polygon">(value.areaGeojson ? "polygon" : "circle");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [resolving, setResolving] = useState(false);
  const { suggestions, loading, error, resolve } = usePlaceAutocomplete(open ? query : "");
  const ring = useMemo(() => ringOf(value.areaGeojson), [value.areaGeojson]);
  const multiPart = value.areaGeojson?.type === "MultiPolygon" && value.areaGeojson.coordinates.length > 1;
  const valueRef = useRef(value);
  valueRef.current = value;

  const hasCenter = value.centerLat != null && value.centerLng != null;
  const [initialCenter] = useState(() => (hasCenter ? { lat: value.centerLat!, lng: value.centerLng! } : DEFAULT_CENTER));

  // Frame the area once the map is ready (and again after a place pick, see pick()).
  const framed = useRef(false);
  useEffect(() => {
    if (!map || framed.current) return;
    framed.current = true;
    frame(map, valueRef.current);
  }, [map]);

  if (authFailed || status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
    return <ManualArea {...props} reason="Google Haritalar açılmadı (anahtar bu adrese izin vermiyor ya da API kapalı)." />;
  }

  async function pick(s: PlaceSuggestion) {
    setOpen(false);
    setQuery(s.primaryText);
    setResolving(true);
    const place = await resolve(s);
    setResolving(false);
    if (!place) return;
    const radiusKm = place.viewport ? radiusForViewport(place.viewport) : 5;
    const next: AreaEditorValue = { centerLat: place.lat, centerLng: place.lng, radiusKm, areaGeojson: null, googlePlaceId: place.placeId };
    setMode("circle");
    onChange(next);
    onPlacePicked?.(place);
    if (map) frame(map, next);
  }

  function switchMode(next: "circle" | "polygon") {
    if (next === mode) return;
    setMode(next);
    if (next === "polygon") {
      const start = hasCenter ? octagon(value.centerLat!, value.centerLng!, value.radiusKm ?? 3) : [];
      onChange({ ...value, areaGeojson: polygonFrom(start), radiusKm: null });
    } else {
      onChange({ ...value, areaGeojson: null, radiusKm: value.radiusKm ?? 5 });
    }
  }

  function setRing(nextRing: Position[]) {
    const lat = nextRing.length ? nextRing.reduce((t, p) => t + p[1], 0) / nextRing.length : value.centerLat;
    const lng = nextRing.length ? nextRing.reduce((t, p) => t + p[0], 0) / nextRing.length : value.centerLng;
    onChange({ ...value, areaGeojson: polygonFrom(nextRing), radiusKm: null, centerLat: lat, centerLng: lng });
  }

  function onMapClick(e: MapMouseEvent) {
    const p = e.detail.latLng;
    if (!p) return;
    if (mode === "polygon") setRing([...ring, [p.lng, p.lat]]);
    else onChange({ ...value, centerLat: p.lat, centerLng: p.lng, areaGeojson: null, radiusKm: value.radiusKm ?? 5 });
  }

  const showList = open && query.trim().length >= 2;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="relative">
          <Field label="Yer ara (Google)" hint="İlçe, semt, marina… Seçince merkez ve çember oraya gelir.">
            <Input
              value={query}
              placeholder="Örn. Bebek, Göcek Marina, Kaş"
              autoComplete="off"
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
            />
          </Field>
          {showList ? (
            <div
              className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
              onMouseDown={(e) => e.preventDefault()}
            >
              {loading && suggestions.length === 0 ? (
                <div className="flex items-center gap-2 px-3 py-2 text-body-sm text-gray-500">
                  <Spinner className="h-4 w-4" /> Aranıyor…
                </div>
              ) : null}
              {suggestions.map((s) => (
                <button key={s.placeId} type="button" className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-gray-50" onClick={() => void pick(s)}>
                  <FontAwesomeIcon icon={faLocationDot} className="mt-1 text-[12px] text-gray-400" aria-hidden />
                  <span>
                    <span className="block text-body-sm font-medium text-gray-900">{s.primaryText}</span>
                    {s.secondaryText ? <span className="block text-caption text-gray-500">{s.secondaryText}</span> : null}
                  </span>
                </button>
              ))}
              {error ? <p className="px-3 py-2 text-caption text-danger-600">{error}</p> : null}
              {!loading && !error && suggestions.length === 0 ? <p className="px-3 py-2 text-body-sm text-gray-500">Sonuç yok.</p> : null}
            </div>
          ) : null}
          {resolving ? <p className="mt-1 text-caption text-gray-500">Yer bilgisi alınıyor…</p> : null}
        </div>
        <div className="inline-flex rounded-full border border-gray-200 bg-white p-1" role="tablist" aria-label="Alan biçimi">
          {(["circle", "polygon"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold",
                mode === m ? "bg-brand-500 text-white" : "text-gray-600 hover:bg-gray-50"
              )}
              onClick={() => switchMode(m)}
            >
              {m === "circle" ? "Çember" : "Alan çiz"}
            </button>
          ))}
        </div>
      </div>

      {mode === "circle" ? (
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium text-gray-700" htmlFor="area-radius">
            Yarıçap
          </label>
          <input
            id="area-radius"
            type="range"
            min={AREA_RADIUS_MIN_KM}
            max={40}
            step={0.1}
            value={Math.min(value.radiusKm ?? 5, 40)}
            onChange={(e) => onChange({ ...value, radiusKm: clampRadius(Number(e.target.value)), areaGeojson: null })}
            className="w-56 accent-brand-500"
          />
          <Input
            type="number"
            step="0.1"
            min={AREA_RADIUS_MIN_KM}
            max={AREA_RADIUS_MAX_KM}
            value={value.radiusKm ?? ""}
            onChange={(e) => onChange({ ...value, radiusKm: e.target.value === "" ? null : clampRadius(Number(e.target.value)), areaGeojson: null })}
            className="w-24"
            aria-label="Yarıçap (km)"
          />
          <span className="text-sm text-gray-500">km · haritaya tıklayınca merkez oraya taşınır; kenardaki tutamaçla büyüt</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
          <span>Haritaya tıklayarak köşe ekle, köşeleri sürükleyerek düzelt ({ring.length} köşe).</span>
          <Button type="button" size="sm" variant="outline" disabled={ring.length === 0} onClick={() => setRing(ring.slice(0, -1))}>
            Son köşeyi geri al
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={ring.length === 0} onClick={() => setRing([])}>
            Çizimi temizle
          </Button>
          {ring.length > 0 && ring.length < 3 ? <span className="text-warning-700">En az 3 köşe gerekli.</span> : null}
          {multiPart ? <span className="text-warning-700">Bu alan birden çok parçalıydı; düzenlersen ilk parça kalır.</span> : null}
        </div>
      )}

      <div className="relative overflow-hidden rounded-card border border-gray-200">
        <Map
          id={MAP_ID}
          mapId={mapId || DEMO_MAP_ID}
          defaultCenter={initialCenter}
          defaultZoom={hasCenter ? 11 : 6}
          gestureHandling="greedy"
          disableDefaultUI
          zoomControl
          mapTypeControl
          clickableIcons={false}
          onClick={onMapClick}
          style={{ width: "100%", height: 460 }}
        >
          {boats.map((b) => (
            <AdvancedMarker key={b.id} position={{ lat: b.lat, lng: b.lng }} title={`${b.title ?? "Tekne"}${b.status === "ACTIVE" ? "" : " (yayında değil)"}`}>
              <span
                className={cn(
                  "block h-3.5 w-3.5 rounded-full border-2 border-white shadow",
                  b.status === "ACTIVE" ? "bg-brand-500" : "bg-gray-400"
                )}
              />
            </AdvancedMarker>
          ))}
        </Map>
        {mode === "circle" && hasCenter && value.radiusKm ? (
          <CircleShape lat={value.centerLat!} lng={value.centerLng!} radiusKm={value.radiusKm} onChange={(c) => onChange({ ...valueRef.current, ...c, areaGeojson: null })} />
        ) : null}
        {mode === "polygon" ? <PolygonShape ring={ring} onChange={setRing} /> : null}
      </div>
    </div>
  );
}

function frame(map: google.maps.Map, v: AreaEditorValue) {
  const ring = ringOf(v.areaGeojson);
  if (ring.length >= 3) {
    const lats = ring.map((p) => p[1]);
    const lngs = ring.map((p) => p[0]);
    map.fitBounds({ north: Math.max(...lats), south: Math.min(...lats), east: Math.max(...lngs), west: Math.min(...lngs) }, 40);
  } else if (v.centerLat != null && v.centerLng != null && v.radiusKm) {
    const dLat = v.radiusKm / 110.574;
    const dLng = v.radiusKm / (111.32 * Math.cos((v.centerLat * Math.PI) / 180));
    map.fitBounds({ north: v.centerLat + dLat, south: v.centerLat - dLat, east: v.centerLng + dLng, west: v.centerLng - dLng }, 40);
  }
}

/** A draggable, resizable circle kept in step with the form. */
function CircleShape({ lat, lng, radiusKm, onChange }: { lat: number; lng: number; radiusKm: number; onChange: (c: { centerLat?: number; centerLng?: number; radiusKm?: number }) => void }) {
  const map = useMap(MAP_ID);
  const maps = useMapsLibrary("maps");
  const circle = useRef<google.maps.Circle | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!map || !maps) return;
    const c = new maps.Circle({
      map,
      center: { lat, lng },
      radius: radiusKm * 1000,
      editable: true,
      draggable: true,
      strokeColor: BRAND,
      strokeWeight: 2,
      fillColor: BRAND,
      fillOpacity: 0.08,
      clickable: false,
    });
    circle.current = c;
    const radius = c.addListener("radius_changed", () => onChangeRef.current({ radiusKm: clampRadius(c.getRadius() / 1000) }));
    const center = c.addListener("center_changed", () => {
      const p = c.getCenter();
      if (p) onChangeRef.current({ centerLat: p.lat(), centerLng: p.lng() });
    });
    return () => {
      radius.remove();
      center.remove();
      c.setMap(null);
      circle.current = null;
    };
  }, [map, maps]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = circle.current;
    if (!c) return;
    if (Math.abs(c.getRadius() - radiusKm * 1000) > 1) c.setRadius(radiusKm * 1000);
    const now = c.getCenter();
    if (!now || Math.abs(now.lat() - lat) > 1e-7 || Math.abs(now.lng() - lng) > 1e-7) c.setCenter({ lat, lng });
  }, [lat, lng, radiusKm]);

  return null;
}

/** An editable polygon kept in step with the form; corners are dragged on the map. */
function PolygonShape({ ring, onChange }: { ring: Position[]; onChange: (ring: Position[]) => void }) {
  const map = useMap(MAP_ID);
  const maps = useMapsLibrary("maps");
  const polygon = useRef<google.maps.Polygon | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const applying = useRef(false);

  useEffect(() => {
    if (!map || !maps) return;
    const p = new maps.Polygon({
      map,
      editable: true,
      strokeColor: BRAND,
      strokeWeight: 2,
      fillColor: BRAND,
      fillOpacity: 0.1,
      clickable: false,
    });
    polygon.current = p;
    return () => {
      p.setMap(null);
      polygon.current = null;
    };
  }, [map, maps]);

  useEffect(() => {
    const p = polygon.current;
    if (!p) return;
    applying.current = true;
    p.setPath(ring.map(([lng, lat]) => ({ lat, lng })));
    applying.current = false;
    const path = p.getPath();
    const read = () => {
      if (applying.current) return;
      onChangeRef.current(path.getArray().map((ll) => [ll.lng(), ll.lat()] as Position));
    };
    const listeners = ["set_at", "insert_at", "remove_at"].map((ev) => path.addListener(ev, read));
    return () => listeners.forEach((l) => l.remove());
  }, [ring, map, maps]);

  return null;
}
