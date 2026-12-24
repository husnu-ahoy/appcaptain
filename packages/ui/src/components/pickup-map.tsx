"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  Circle,
  Map,
  useApiLoadingStatus,
  useMap,
  type MapMouseEvent,
} from "@vis.gl/react-google-maps";
import { faLocationDot, FontAwesomeIcon } from "../icons";
import { Spinner } from "./feedback";
import { Input } from "./form";
import { DEMO_MAP_ID } from "./location-picker";
import { useGoogleMapsAuthFailed, usePlaceAutocomplete, useReverseGeocode } from "../hooks/use-place-autocomplete";

const BRAND = "#183D85";

type Point = { lat: number; lng: number };

export interface PickupMapProps {
  apiKey?: string;
  mapId?: string;
  center: Point;
  radiusKm: number;
  /** The centre was moved; `name` is the town or district under it, when Google knows it. */
  onMove: (center: Point, name: string | null) => void;
}

/** The area hotel guests are picked up from: a centre to drag and the distance around it. */
export function PickupMap(props: PickupMapProps) {
  if (!props.apiKey) return null;
  return (
    <APIProvider apiKey={props.apiKey} language="tr" region="TR">
      <GooglePickupMap {...props} />
    </APIProvider>
  );
}

function GooglePickupMap({ mapId, center, radiusKm, onMove }: PickupMapProps) {
  const id = useId();
  const map = useMap(id);
  const status = useApiLoadingStatus();
  const authFailed = useGoogleMapsAuthFailed();
  const reverseGeocode = useReverseGeocode();
  const lastMove = useRef(0);
  const { lat, lng } = center;

  // Keep the whole circle in view.
  useEffect(() => {
    if (!map) return;
    const dLat = radiusKm / 110.574;
    const dLng = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
    map.fitBounds({ north: lat + dLat, south: lat - dLat, east: lng + dLng, west: lng - dLng }, 24);
  }, [map, lat, lng, radiusKm]);

  if (authFailed || status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
    return <p className="text-body-sm text-gray-600">Harita şu an açılmıyor; seçtiğin mesafe yine de kaydedilir.</p>;
  }

  async function move(next: Point) {
    const turn = ++lastMove.current;
    onMove(next, null);
    const found = await reverseGeocode(next.lat, next.lng);
    // Only the last move may name the centre.
    if (turn === lastMove.current && found) onMove(next, found.city ?? found.region);
  }

  function onMapClick(event: MapMouseEvent) {
    const point = event.detail.latLng;
    if (point) void move(point);
  }

  return (
    <div className="overflow-hidden rounded-card border border-gray-200">
      <Map
        id={id}
        mapId={mapId || DEMO_MAP_ID}
        defaultCenter={center}
        defaultZoom={10}
        gestureHandling="cooperative"
        disableDefaultUI
        zoomControl
        clickableIcons={false}
        onClick={onMapClick}
        style={{ width: "100%", height: 320 }}
      >
        <Circle
          center={center}
          radius={radiusKm * 1000}
          clickable={false}
          strokeColor={BRAND}
          strokeWeight={2}
          fillColor={BRAND}
          fillOpacity={0.1}
        />
        <AdvancedMarker
          position={center}
          draggable
          title="Alanın merkezi"
          onDragEnd={(e) => {
            if (e.latLng) void move({ lat: e.latLng.lat(), lng: e.latLng.lng() });
          }}
        >
          <span className="block h-5 w-5 rounded-full border-4 border-white bg-brand-500 shadow-lg" />
        </AdvancedMarker>
      </Map>
    </div>
  );
}

/** Google's place types for somewhere guests stay (five is the most one search may name). */
const HOTEL_TYPES = ["hotel", "resort_hotel", "lodging", "guest_house", "bed_and_breakfast"];

export interface HotelSearchProps {
  apiKey?: string;
  label: string;
  placeholder?: string;
  /** Hotels around this point come first. */
  near?: Point | null;
  /** The name of a picked hotel, or what was typed and entered. */
  onAdd: (name: string) => void;
}

/** Finds hotels by name with Google; anything else (a neighbourhood) can be typed and entered. */
export function HotelSearch(props: HotelSearchProps) {
  if (!props.apiKey) return <HotelField {...props} />;
  return (
    <APIProvider apiKey={props.apiKey} language="tr" region="TR">
      <GoogleHotelField {...props} />
    </APIProvider>
  );
}

function GoogleHotelField(props: HotelSearchProps) {
  const [query, setQuery] = useState("");
  const { suggestions, loading, error, endSession } = usePlaceAutocomplete(query, {
    primaryTypes: HOTEL_TYPES,
    near: props.near,
  });
  return (
    <HotelField
      {...props}
      onQuery={setQuery}
      onAdd={(name) => {
        endSession();
        props.onAdd(name);
      }}
      hotels={suggestions.map((s) => ({ id: s.placeId, name: s.primaryText, where: s.secondaryText }))}
      loading={loading}
      failed={!!error}
    />
  );
}

function HotelField({
  label,
  placeholder,
  onAdd,
  onQuery,
  hotels = [],
  loading,
  failed,
}: HotelSearchProps & {
  onQuery?: (text: string) => void;
  hotels?: { id: string; name: string; where: string }[];
  loading?: boolean;
  failed?: boolean;
}) {
  const listId = useId();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = text.trim();
  const show = open && typed.length >= 2;

  function change(next: string) {
    setText(next);
    onQuery?.(next);
    setOpen(true);
    setActive(-1);
  }

  function add(name: string) {
    if (!name.trim()) return;
    onAdd(name.trim());
    change("");
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      add(hotels[active]?.name ?? typed);
    } else if (e.key === "ArrowDown" && hotels.length) {
      e.preventDefault();
      setActive((active + 1) % hotels.length);
    } else if (e.key === "ArrowUp" && hotels.length) {
      e.preventDefault();
      setActive(active <= 0 ? hotels.length - 1 : active - 1);
    } else if (e.key === "Escape") setOpen(false);
  }

  const option = "flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-gray-50";
  return (
    <div className="relative">
      <Input
        value={text}
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={120}
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => change(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {show ? (
        <div
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
          onMouseDown={(e) => e.preventDefault()}
        >
          {hotels.map((h, i) => (
            <button
              key={h.id}
              id={`${listId}-${i}`}
              type="button"
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              className={i === active ? `${option} bg-gray-50` : option}
              onClick={() => add(h.name)}
            >
              <FontAwesomeIcon icon={faLocationDot} className="mt-1 text-[12px] text-gray-400" aria-hidden />
              <span>
                <span className="block text-body-sm font-medium text-gray-900">{h.name}</span>
                {h.where ? <span className="block text-caption text-gray-500">{h.where}</span> : null}
              </span>
            </button>
          ))}
          {loading && hotels.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-2 text-body-sm text-gray-500">
              <Spinner className="h-4 w-4" /> Oteller aranıyor…
            </div>
          ) : null}
          {failed ? <p className="px-3 py-2 text-caption text-gray-500">Otel araması şu an yanıt vermiyor; adı yazıp ekleyebilirsin.</p> : null}
          <button type="button" role="option" aria-selected={false} tabIndex={-1} className={option} onClick={() => add(typed)}>
            <span className="text-body-sm text-gray-800">
              “{typed}” olarak ekle
            </span>
          </button>
          {hotels.length > 0 ? <p className="px-3 pb-1 pt-2 text-right text-[11px] text-gray-400">Google Maps</p> : null}
        </div>
      ) : null}
    </div>
  );
}
