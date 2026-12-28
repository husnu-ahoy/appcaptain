import { getIstanbulHarbour, nearestIstanbulHarbour } from "@ahoy/shared";

/**
 * Places a guest can see from the water or stop at, by stretch of coast. Claude may only choose
 * from these, so a boat page never names a place that is not there. Coordinates only decide what
 * is near; most were checked against OpenStreetMap.
 *
 * A stretch is water one tour covers: the two sides of a peninsula are separate even when they are
 * close on the map.
 */

const AREAS = {
  istanbul: "İstanbul",
  ayvalik: "Ayvalık",
  foca: "Foça",
  cesme: "Çeşme",
  kusadasi: "Kuşadası",
  bodrum: "Bodrum",
  gulluk: "Bodrum",
  gokova: "Gökova",
  datca: "Datça",
  marmaris: "Marmaris",
  gocek: "Göcek",
  fethiye: "Fethiye",
  oludeniz: "Ölüdeniz",
  kas: "Kaş",
  kekova: "Kekova",
  kemer: "Kemer",
  antalya: "Antalya",
  alanya: "Alanya",
} as const;
type Area = keyof typeof AREAS;

const PLACES: ReadonlyArray<readonly [Area, tr: string, en: string, latitude: number, longitude: number]> = [
  ["istanbul", "Anadolu Kavağı", "Anadolu Kavağı", 41.1739, 29.0887],
  ["istanbul", "Yoros Kalesi", "Yoros Castle", 41.1786, 29.0949],
  ["istanbul", "Rumeli Kavağı", "Rumeli Kavağı", 41.1821, 29.0737],
  ["istanbul", "Poyrazköy", "Poyrazköy", 41.2063, 29.1334],
  ["istanbul", "Garipçe", "Garipçe", 41.2148, 29.1085],
  ["istanbul", "Tarabya Koyu", "Tarabya Bay", 41.1386, 29.0530],
  ["istanbul", "Yeniköy", "Yeniköy", 41.1232, 29.0706],
  ["istanbul", "Emirgan", "Emirgan", 41.1031, 29.0537],
  ["istanbul", "Rumeli Hisarı", "Rumeli Fortress", 41.0850, 29.0560],
  ["istanbul", "Bebek Koyu", "Bebek Bay", 41.0790, 29.0440],
  ["istanbul", "Arnavutköy", "Arnavutköy", 41.0672, 29.0433],
  ["istanbul", "Ortaköy Camii", "Ortaköy Mosque", 41.0470, 29.0270],
  ["istanbul", "Çırağan Sarayı", "Çırağan Palace", 41.0435, 29.0153],
  ["istanbul", "Dolmabahçe Sarayı", "Dolmabahçe Palace", 41.0390, 28.9998],
  ["istanbul", "Galata Kulesi", "Galata Tower", 41.0256, 28.9742],
  ["istanbul", "Topkapı Sarayı", "Topkapı Palace", 41.0113, 28.9832],
  ["istanbul", "Kız Kulesi", "Maiden’s Tower", 41.0210, 29.0041],
  ["istanbul", "Beylerbeyi Sarayı", "Beylerbeyi Palace", 41.0427, 29.0400],
  ["istanbul", "Çengelköy", "Çengelköy", 41.0509, 29.0538],
  ["istanbul", "Küçüksu Kasrı", "Küçüksu Pavilion", 41.0784, 29.0649],
  ["istanbul", "Anadolu Hisarı", "Anadolu Fortress", 41.0821, 29.0670],
  ["istanbul", "Kanlıca", "Kanlıca", 41.0997, 29.0661],
  ["istanbul", "Haydarpaşa Garı", "Haydarpaşa Station", 40.9965, 29.0193],
  ["istanbul", "Moda", "Moda", 40.9812, 29.0255],
  ["istanbul", "Fenerbahçe Parkı", "Fenerbahçe Park", 40.9678, 29.0345],
  ["istanbul", "Balat", "Balat", 41.0320, 28.9483],
  ["istanbul", "Pierre Loti Tepesi", "Pierre Loti Hill", 41.0530, 28.9340],
  ["istanbul", "Eyüp Sultan Camii", "Eyüp Sultan Mosque", 41.0480, 28.9337],
  ["istanbul", "Kınalıada", "Kınalıada", 40.9085, 29.0484],
  ["istanbul", "Burgazada", "Burgazada", 40.8803, 29.0695],
  ["istanbul", "Heybeliada", "Heybeliada", 40.8763, 29.0910],
  ["istanbul", "Büyükada", "Büyükada", 40.8564, 29.1190],
  ["istanbul", "Sedef Adası", "Sedef Island", 40.8514, 29.1439],

  ["ayvalik", "Cunda Adası", "Cunda Island", 39.3604, 26.6473],
  ["ayvalik", "Badavut Koyu", "Badavut Bay", 39.2727, 26.6201],

  ["foca", "Siren Kayalıkları", "Siren Rocks", 38.6800, 26.7100],
  ["foca", "Orak Adası", "Orak Island", 38.6900, 26.7200],
  ["foca", "Beşkapılar Kalesi", "Beşkapılar Castle", 38.6690, 26.7520],

  ["cesme", "Çeşme Kalesi", "Çeşme Castle", 38.3236, 26.3040],
  ["cesme", "Eşek Adası", "Donkey Island", 38.4393, 26.3421],
  ["cesme", "Dalyan", "Dalyan", 38.3558, 26.3104],
  ["cesme", "Aya Yorgi Koyu", "Aya Yorgi Bay", 38.3330, 26.3120],
  ["cesme", "Ilıca", "Ilıca", 38.3084, 26.3607],

  ["kusadasi", "Güvercinada", "Güvercinada", 37.8634, 27.2479],
  ["kusadasi", "Dilek Yarımadası", "Dilek Peninsula", 37.6900, 27.1600],

  ["bodrum", "Bodrum Kalesi", "Bodrum Castle", 37.0318, 27.4291],
  ["bodrum", "Karaada", "Karaada", 36.9774, 27.4630],
  ["bodrum", "Orak Adası", "Orak Island", 36.9734, 27.5926],
  ["bodrum", "Bardakçı Koyu", "Bardakçı Bay", 37.0270, 27.4165],
  ["bodrum", "Bitez", "Bitez", 37.0420, 27.3786],
  ["bodrum", "Akyarlar", "Akyarlar", 36.9675, 27.2907],
  ["bodrum", "Gümüşlük", "Gümüşlük", 37.0535, 27.2366],
  ["bodrum", "Yalıkavak", "Yalıkavak", 37.1056, 27.2931],

  ["gulluk", "Türkbükü", "Türkbükü", 37.1305, 27.3758],
  ["gulluk", "Salih Adası", "Salih Island", 37.1529, 27.5211],
  ["gulluk", "Torba", "Torba", 37.0744, 27.4590],

  ["gokova", "Akbük", "Akbük", 37.0322, 28.0982],
  ["gokova", "Sedir Adası", "Sedir Island", 36.9933, 28.2022],
  ["gokova", "Akyaka", "Akyaka", 37.0580, 28.3271],
  ["gokova", "İngiliz Limanı", "English Harbour", 36.9224, 28.1566],

  ["datca", "Knidos", "Knidos", 36.6872, 27.3733],
  ["datca", "Palamutbükü", "Palamutbükü", 36.6745, 27.5036],
  ["datca", "Hayıtbükü", "Hayıtbükü", 36.6845, 27.5725],
  ["datca", "Kargı Koyu", "Kargı Bay", 36.7007, 27.6793],

  ["marmaris", "Cennet Adası", "Paradise Island", 36.8056, 28.2876],
  ["marmaris", "Turunç", "Turunç", 36.7729, 28.2467],
  ["marmaris", "Kumlubük", "Kumlubük", 36.7469, 28.2697],
  ["marmaris", "Çiftlik Koyu", "Çiftlik Bay", 36.7169, 28.2370],
  ["marmaris", "Turgut Koyu", "Turgut Bay", 36.7474, 28.1189],

  ["gocek", "Yassıca Adaları", "Yassıca Islands", 36.7000, 28.9300],
  ["gocek", "Tersane Adası", "Tersane Island", 36.6684, 28.9180],
  ["gocek", "Göcek Adası", "Göcek Island", 36.7272, 28.9425],
  ["gocek", "Bedri Rahmi Koyu", "Bedri Rahmi Bay", 36.6953, 28.8681],
  ["gocek", "Hamam Koyu", "Hamam Bay", 36.6464, 28.8586],
  ["gocek", "Boynuzbükü", "Boynuzbükü", 36.7111, 28.9011],

  ["fethiye", "Şövalye Adası", "Şövalye Island", 36.6497, 29.1003],
  ["fethiye", "Kızılada", "Kızılada", 36.6500, 29.0400],
  ["fethiye", "Samanlık Koyu", "Samanlık Bay", 36.6440, 29.0916],

  ["oludeniz", "Ölüdeniz", "Ölüdeniz", 36.5495, 29.1158],
  ["oludeniz", "Kelebekler Vadisi", "Butterfly Valley", 36.4975, 29.1272],
  ["oludeniz", "Gemiler Adası", "Gemiler Island", 36.5533, 29.0699],
  ["oludeniz", "Kabak Koyu", "Kabak Bay", 36.4612, 29.1250],

  ["kas", "Kaputaş Plajı", "Kaputaş Beach", 36.2284, 29.4500],
  ["kas", "Limanağzı", "Limanağzı", 36.1725, 29.6504],
  ["kas", "Mavi Mağara", "Blue Cave", 36.2249, 29.4557],
  ["kas", "Patara Plajı", "Patara Beach", 36.2500, 29.3100],

  ["kekova", "Batık Kent", "Sunken City", 36.1850, 29.8650],
  ["kekova", "Kaleköy", "Kaleköy", 36.1900, 29.8620],
  ["kekova", "Gökkaya Koyu", "Gökkaya Bay", 36.2050, 29.8950],
  ["kekova", "Üçağız", "Üçağız", 36.1974, 29.8476],

  ["kemer", "Olimpos", "Olympos", 36.3966, 30.4735],
  ["kemer", "Phaselis", "Phaselis", 36.5228, 30.5527],
  ["kemer", "Üç Adalar", "Three Islands", 36.4550, 30.5500],
  ["kemer", "Suluada", "Suluada", 36.2352, 30.4755],

  ["antalya", "Kaleiçi Yat Limanı", "Kaleiçi Marina", 36.8850, 30.7020],
  ["antalya", "Düden Şelalesi", "Düden Waterfall", 36.8509, 30.7831],
  ["antalya", "Sıçan Adası", "Sıçan Island", 36.8023, 30.5894],

  ["alanya", "Alanya Kalesi", "Alanya Castle", 36.5331, 31.9906],
  ["alanya", "Kızılkule", "Red Tower", 36.5380, 31.9980],
  ["alanya", "Kleopatra Plajı", "Cleopatra Beach", 36.5483, 31.9800],
];

export interface TourPlace {
  tr: string;
  en: string;
}

export interface TourSurroundings {
  /** The Istanbul harbour, or the name of the coast: "Ortaköy", "Göcek". */
  from: string;
  /** Nearest first. */
  places: TourPlace[];
}

/** Farther than this from every place we know, there is nothing to say. */
const NEAREST_MAX_KM = 20;
const RADIUS_KM = { istanbul: 9, coast: 35 };
const MAX_PLACES = 9;

const kmBetween = (aLat: number, aLng: number, bLat: number, bLng: number) =>
  Math.hypot((aLat - bLat) * 111.2, (aLng - bLng) * 111.2 * Math.cos((aLat * Math.PI) / 180));

/** What is around a departure point, or null when we know fewer than two places there. */
export function surroundingsOf(latitude: number, longitude: number, harbourSlug?: string): TourSurroundings | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const byDistance = PLACES.map(([area, tr, en, lat, lng]) => ({ area, tr, en, km: kmBetween(latitude, longitude, lat, lng) })).sort(
    (a, b) => a.km - b.km
  );
  const nearest = byDistance[0]!;
  if (nearest.km > NEAREST_MAX_KM) return null;
  const istanbul = nearest.area === "istanbul";
  const radius = istanbul ? RADIUS_KM.istanbul : RADIUS_KM.coast;
  const harbour = istanbul
    ? ((harbourSlug ? getIstanbulHarbour(harbourSlug) : undefined) ?? nearestIstanbulHarbour(latitude, longitude))
    : undefined;
  const from = harbour?.name ?? AREAS[nearest.area];
  const places = byDistance
    // "Bebek çevresinde: Bebek Koyu" says nothing: a place named after the departure point is left out.
    .filter((p) => p.area === nearest.area && p.km <= radius && p.tr !== from && p.tr !== `${from} Koyu`)
    .slice(0, MAX_PLACES)
    .map(({ tr, en }) => ({ tr, en }));
  return places.length >= 2 ? { from, places } : null;
}
