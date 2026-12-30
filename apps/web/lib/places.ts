import { fold } from './fold'

/**
 * İlanlardaki "şehir" çoğu zaman bir ilçe ya da beldedir (Tuzla, Çeşme, Göcek).
 * Ana sayfa ise il adıyla da arar: hero'daki "İstanbul", "Konuma göre" bağlantılarındaki
 * "Muğla", "İzmir"... İl araması o ilin kıyı ilçe ve beldelerindeki tekneleri de bulur.
 */
const PROVINCE_PLACES: Record<string, string[]> = {
  İstanbul: [
    'Adalar', 'Arnavutköy', 'Avcılar', 'Bakırköy', 'Bebek', 'Beşiktaş', 'Beykoz', 'Beylikdüzü', 'Beyoğlu', 'Büyükada',
    'Büyükçekmece', 'Çatalca', 'Eyüpsultan', 'Fatih', 'Kadıköy', 'Kartal', 'Kuruçeşme', 'Maltepe', 'Ortaköy', 'Pendik',
    'Sarıyer', 'Silivri', 'Şile', 'Tuzla', 'Üsküdar', 'Zeytinburnu',
  ],
  Muğla: [
    'Akyaka', 'Bodrum', 'Bozburun', 'Dalaman', 'Datça', 'Fethiye', 'Göcek', 'Gümüşlük', 'Köyceğiz', 'Marmaris', 'Menteşe',
    'Milas', 'Ortaca', 'Ölüdeniz', 'Selimiye', 'Seydikemer', 'Turgutreis', 'Ula', 'Yalıkavak',
  ],
  Antalya: [
    'Aksu', 'Alanya', 'Demre', 'Finike', 'Gazipaşa', 'Kalkan', 'Kaş', 'Kekova', 'Kemer', 'Konyaaltı', 'Kumluca', 'Manavgat',
    'Muratpaşa', 'Serik', 'Side', 'Üçağız',
  ],
  İzmir: [
    'Alaçatı', 'Aliağa', 'Bayraklı', 'Çeşme', 'Dikili', 'Foça', 'Güzelbahçe', 'Ilıca', 'Karaburun', 'Karşıyaka', 'Konak',
    'Menderes', 'Narlıdere', 'Seferihisar', 'Sığacık', 'Urla',
  ],
  Aydın: ['Altınkum', 'Didim', 'Kuşadası', 'Söke'],
  Balıkesir: ['Akçay', 'Ayvalık', 'Bandırma', 'Burhaniye', 'Cunda', 'Edremit', 'Erdek', 'Gömeç', 'Marmara'],
  Çanakkale: ['Assos', 'Ayvacık', 'Bozcaada', 'Eceabat', 'Gelibolu', 'Gökçeada', 'Lapseki'],
  Mersin: ['Anamur', 'Erdemli', 'Kızkalesi', 'Mezitli', 'Silifke', 'Taşucu', 'Yenişehir'],
}

/** "İstanbul", "istanbul" ve "Istanbul" aynı yerdir. */
const norm = (s: string) => fold(s.trim())

const BY_PROVINCE = new Map(Object.entries(PROVINCE_PLACES).map(([province, places]) => [norm(province), new Set(places.map(norm))]))

export interface PlacedBoat {
  city: string | null
  marina?: string | null
  /** API'nin şehir, bölge ve adresten bulduğu il; eski API göndermez. */
  province?: string | null
}

/** Bir yer adının ili: ilin kendisi ya da listedeki bir ilçe / belde. */
function provinceOfName(place: string | null | undefined): string | null {
  const p = norm(place ?? '')
  if (!p) return null
  if (BY_PROVINCE.has(p)) return p
  return [...BY_PROVINCE].find(([, places]) => places.has(p))?.[0] ?? null
}
/** Teknenin yazılı şehri başka bir ilin bilinen yeriyse (ör. Göcek) ilan bu ilde sayılmaz. */
export const isInProvince = (boat: PlacedBoat, province: string) =>
  provinceOfBoat(boat) === norm(province) && [null, norm(province)].includes(provinceOfName(boat.city))

const provinceOfBoat = (boat: PlacedBoat) => (boat.province ? norm(boat.province) : provinceOfName(boat.city))

/** Teknenin şehri, marinası ya da ili aranan yer mi? "Kalamış", "Kalamış Marina"yı da bulur. */
export function placeMatches(boat: PlacedBoat, query: string): boolean {
  const q = norm(query)
  if (!q) return true
  const named = (text: string | null | undefined) => ` ${norm(text ?? '').replace(/[^a-z0-9]+/g, ' ').trim()} `.includes(` ${q.replace(/[^a-z0-9]+/g, ' ').trim()} `)
  return named(boat.city) || named(boat.marina) || provinceOfBoat(boat) === q
}

/** Tekne bu yerin ilinde mi? */
export function inSameProvince(boat: PlacedBoat, place: string): boolean {
  const mine = provinceOfBoat(boat)
  return norm(boat.city ?? '') === norm(place) || (!!mine && mine === (provinceOfName(place) ?? norm(place)))
}
