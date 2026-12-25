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

const norm = (s: string) => s.toLocaleLowerCase('tr').trim()

const BY_PROVINCE = new Map(Object.entries(PROVINCE_PLACES).map(([province, places]) => [norm(province), new Set(places.map(norm))]))

/** Tekne şehri aranan yerle aynı mı, ya da aranan bir ilse teknenin yeri o ilde mi? */
export function placeMatches(boatCity: string | null | undefined, query: string): boolean {
  const q = norm(query)
  if (!q) return true
  const city = norm(boatCity ?? '')
  return city === q || (BY_PROVINCE.get(q)?.has(city) ?? false)
}

/** İki yer aynı ilde mi (biri ilin kendisi de olabilir)? */
export function sameProvince(a: string | null | undefined, b: string): boolean {
  const [x, y] = [norm(a ?? ''), norm(b)]
  if (!x || !y) return false
  if (x === y) return true
  return [...BY_PROVINCE].some(([province, places]) => [x, y].every(p => p === province || places.has(p)))
}
