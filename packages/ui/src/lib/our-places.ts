/**
 * The site's popular locations (published destinations) as search suggestions, shown before
 * Google's in every location field of the panels.
 */

/** One item of GET /public/destinations. */
export interface PublicDestination {
  slug: string;
  kind: string;
  name: string;
  subtitle: string | null;
  center: { lat: number; lng: number };
  parent: { slug: string; name: string } | null;
}

/** A place picked in a location field. No coordinates when it is a whole province. */
export interface PickedPlace {
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  marina: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  placeId: string | null;
}

export interface OurPlace {
  key: string;
  name: string;
  sub: string;
  /** Text written into the field, e.g. "Bebek, Beşiktaş, İstanbul". */
  label: string;
  folded: string;
  place: PickedPlace;
}

/** Lower case without accents, so "gocek" finds "Göcek" and "istanbul" finds "İstanbul". */
export const foldPlace = (text: string) =>
  text
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");

export function toOurPlace(d: PublicDestination): OurPlace {
  // A province or a whole coast is too wide for a pin.
  const province = d.kind === "PROVINCE" || d.kind === "REGION";
  // "Beşiktaş, İstanbul (Boğaz)" → "Beşiktaş, İstanbul"; a province card's subtitle is not an address.
  const subtitle = (d.subtitle ?? "").replace(/\s*\([^)]*\)\s*/g, " ").trim();
  const sub = province ? "" : subtitle || d.parent?.name || "";
  const label = sub ? `${d.name}, ${sub}` : d.name;
  const spot = d.kind === "MARINA";
  const around = sub.split(",").map((s) => s.trim()).filter(Boolean);
  const region = province ? d.name : (around[around.length - 1] ?? null);
  return {
    key: d.slug,
    name: d.name,
    sub,
    label,
    folded: foldPlace(`${d.name} ${sub}`),
    place: {
      name: d.name,
      address: label,
      latitude: province ? null : d.center.lat,
      longitude: province ? null : d.center.lng,
      marina: spot ? d.name : null,
      // "Bebek, Beşiktaş, İstanbul": the district; "Göcek, Muğla": the town itself.
      city: province ? null : around.length > 1 ? around[0]! : spot ? null : d.name,
      region,
      country: "Türkiye",
      placeId: null,
    },
  };
}

/** Google's entry for a place we already offer: the same name in the same province. */
export function isOurPlace(places: OurPlace[], name: string, around: string): boolean {
  const [n, a] = [foldPlace(name), foldPlace(around)];
  return places.some((p) => foldPlace(p.name) === n && (!p.sub || a.includes(foldPlace(p.place.region ?? ""))));
}

/** Names that start with the text first, then the rest that contain it; the site's order when empty. */
export function matchOurPlaces(places: OurPlace[], query: string, max = 6, firstLook = 8): OurPlace[] {
  const q = foldPlace(query.trim());
  if (!q) return places.slice(0, firstLook);
  const starts = places.filter((p) => foldPlace(p.name).startsWith(q));
  const contains = places.filter((p) => !starts.includes(p) && p.folded.includes(q));
  return [...starts, ...contains].slice(0, max);
}
