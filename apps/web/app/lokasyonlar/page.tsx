import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { fetchPublishedDestinations, type DestinationCard } from '@/lib/destinations'

const TITLE = 'Popüler Lokasyonlar: Tekne Kiralama Bölgeleri — AhoyBoat'
const DESCRIPTION = 'Boğaz’ın iki yakası, Haliç, Marmara kıyısı, Ege ve Akdeniz. Tekne kiralayabileceğin yerleri bölge bölge gör, sana yakın olanı seç.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/lokasyonlar' },
  openGraph: { type: 'website', url: '/lokasyonlar', siteName: 'AhoyBoat', locale: 'tr_TR', title: TITLE, description: DESCRIPTION },
}

/** Yeni yayınlanan lokasyon en geç 5 dakikada listeye girer (lib/destinations.ts ile aynı süre). */
export const revalidate = 300

/** Üstteki fotoğraflı kartlar, 6 sütunda 2+1+1+2 / 1+1+2+1+1. pos: kadraj. */
const TILES: { slug: string; name: string; img: string; pos?: string; wide?: boolean }[] = [
  { slug: 'istanbul', name: 'İstanbul', img: '/home/hero-istanbul-bogaz.webp', pos: '60% 60%', wide: true },
  { slug: 'ortakoy', name: 'Ortaköy', img: '/home/loc-ortakoy.webp', pos: '30% 60%' },
  { slug: 'bebek', name: 'Bebek', img: '/home/loc-bebek.webp' },
  { slug: 'fethiye', name: 'Fethiye', img: '/pages/neden-oludeniz.webp', pos: '50% 60%', wide: true },
  { slug: 'gocek', name: 'Göcek', img: '/rotalar/gocek-koylari-1.webp', pos: '30% 50%' },
  { slug: 'uskudar', name: 'Üsküdar', img: '/rotalar/istanbul-bogaz-turu-2.webp', pos: '26% 50%' },
  { slug: 'marmaris', name: 'Marmaris', img: '/pages/neden-marmaris-yelken.webp', pos: '60% 60%', wide: true },
  { slug: 'bodrum', name: 'Bodrum', img: '/rotalar/bodrum-gokova-mavi-tur-1.webp', pos: '30% 50%' },
  { slug: 'kas', name: 'Kaş', img: '/rotalar/fethiye-demre-mavi-tur-2.webp', pos: '55% 50%' },
]

interface Region {
  title: string
  text: string
  img: string
  pos?: string
  actions: { label: string; href: string }[]
  /** Panelde yayında olan lokasyonların adresleri; yayından kalkan kendiliğinden düşer. */
  slugs: string[]
}

const ISTANBUL_ACTIONS = [
  { label: 'Tekneler', href: '/tekne-kiralama/istanbul' },
  { label: 'Deneyimler', href: `/deneyimler?city=${encodeURIComponent('İstanbul')}` },
]
const COAST_ACTIONS = [
  { label: 'Tekneler', href: '/tekne-kiralama' },
  { label: 'Rotalar', href: '/rotalar' },
]

/** Haliç: Pexels 27107828. Diğer fotoğraflar sitede zaten kullanılanlar. */
const REGIONS: Region[] = [
  {
    title: 'Boğaz, Avrupa yakası',
    text: 'Kabataş’tan Sarıyer’e',
    img: '/rotalar/istanbul-bogaz-turu-1.webp',
    pos: '50% 36%',
    actions: ISTANBUL_ACTIONS,
    slugs: ['kabatas', 'besiktas', 'ortakoy', 'kurucesme', 'arnavutkoy', 'bebek', 'istinye', 'kirecburnu', 'sariyer'],
  },
  {
    title: 'Boğaz, Anadolu yakası',
    text: 'Harem’den Beykoz’a',
    img: '/home/loc-uskudar-deneyim.webp',
    pos: '50% 62%',
    actions: ISTANBUL_ACTIONS,
    slugs: ['harem', 'uskudar', 'beylerbeyi', 'kuleli', 'kandilli', 'goksu-deresi', 'anadolu-hisari', 'beykoz'],
  },
  {
    title: 'Haliç',
    text: 'Eminönü ve Karaköy’den Eyüpsultan’a',
    img: '/pages/lokasyonlar/halic.webp',
    pos: '50% 62%',
    actions: ISTANBUL_ACTIONS,
    slugs: ['eminonu', 'karakoy', 'unkapani', 'kasimpasa', 'ayvansaray', 'eyupsultan'],
  },
  {
    title: 'Marmara kıyısı',
    text: 'Kadıköy’den Kartal’a, batıda Büyükçekmece',
    img: '/rotalar/istanbul-adalar-turu-2.webp',
    pos: '50% 78%',
    actions: ISTANBUL_ACTIONS,
    slugs: ['kadikoy', 'kalamis', 'fenerbahce', 'kucukyali', 'kartal', 'buyukcekmece'],
  },
  {
    title: 'Ege',
    text: 'Çeşme’den Marmaris’e',
    img: '/rotalar/hisaronu-bozburun-1.webp',
    pos: '50% 62%',
    actions: COAST_ACTIONS,
    slugs: ['cesme', 'bodrum', 'datca', 'marmaris'],
  },
  {
    title: 'Akdeniz',
    text: 'Göcek’ten Kemer’e',
    img: '/rotalar/fethiye-demre-mavi-tur-1.webp',
    pos: '50% 52%',
    actions: COAST_ACTIONS,
    slugs: ['gocek', 'fethiye', 'kas', 'kemer'],
  },
]

const placeHref = (slug: string) => `/tekne-kiralama/${slug}`

/** Adın altındaki satır: gerçek ilan varsa sayısı, yoksa ilçe/il (adın aynısıysa ya da yalnız "İstanbul"sa boş). */
function note(d: DestinationCard): string | null {
  if (d.boatCount > 0) return `${d.boatCount.toLocaleString('tr-TR')} tekne`
  const district = d.subtitle?.split(',')[0]?.trim()
  return district && district !== d.name && district !== 'İstanbul' ? district : null
}

function PlaceList({ places }: { places: DestinationCard[] }) {
  return (
    <ul className="sh-lp-places">
      {places.map(d => (
        <li key={d.slug}>
          <Link href={placeHref(d.slug)}>
            {d.name}
            {note(d) && <small>{note(d)}</small>}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default async function LocationsPage() {
  const published = await fetchPublishedDestinations()
  const live = new Map(published.map(d => [d.slug, d]))
  const regions = REGIONS.map(r => ({ ...r, places: r.slugs.flatMap(s => live.get(s) ?? []) }))
  // Panelde sonradan yayınlanan ve henüz bir bölgeye yazılmamış yerler de görünsün.
  const known = new Set(['istanbul', ...REGIONS.flatMap(r => r.slugs)])
  const others = published.filter(d => !known.has(d.slug))

  return (
    <div className="sh-home sh-lp">
      <div className="sh-container">
        <header className="sh-lp-head">
          <h1>Popüler Lokasyonlar</h1>
          <p>Boğaz’da birkaç saat ya da Göcek’te bir hafta sonu. Nereden denize açılmak istediğini seç.</p>
        </header>

        <ul className="sh-lp-tiles">
          {TILES.map((t, i) => {
            const count = live.get(t.slug)?.boatCount ?? 0
            return (
              <li key={t.slug} className={t.wide ? 'is-wide' : undefined}>
                <Link href={live.has(t.slug) ? placeHref(t.slug) : `/tekne-kiralama?city=${encodeURIComponent(t.name)}`}>
                  <Image
                    src={t.img}
                    alt=""
                    fill
                    priority={i < 4}
                    sizes={t.wide ? '(max-width: 860px) 100vw, 420px' : '(max-width: 860px) 50vw, 280px'}
                    style={{ objectPosition: t.pos }}
                  />
                  <span className="sh-lp-tile-text">
                    <b>{t.name}</b>
                    {count > 0 && <small>{count.toLocaleString('tr-TR')} tekne</small>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>

        <h2 className="sh-lp-h2">Bölgelere göre tüm lokasyonlar</h2>
        <p className="sh-lp-sub">Önce bölgeni bul, sonra sana en yakın kalkış noktasını seç.</p>

        <div className="sh-lp-regions">
          {/* Masaüstünde iki bağımsız sütun; telefonda --o sırasıyla tek sütun. */}
          {[0, 1].map(col => (
            <div key={col} className="sh-lp-col">
              {regions.map((r, i) =>
                i % 2 === col ? (
                  <section key={r.title} style={{ order: i }} aria-labelledby={`bolge-${i}`}>
                    <div className="sh-lp-banner">
                      <Image src={r.img} alt="" fill sizes="(max-width: 860px) 100vw, 610px" style={{ objectPosition: r.pos }} />
                      <div>
                        <h3 id={`bolge-${i}`}>{r.title}</h3>
                        <p>{r.text}</p>
                      </div>
                      <div className="sh-lp-actions">
                        {r.actions.map(a => (
                          <Link key={a.label} href={a.href} aria-label={`${r.title}: ${a.label}`}>
                            {a.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                    <PlaceList places={r.places} />
                  </section>
                ) : null,
              )}
            </div>
          ))}
        </div>

        {others.length > 0 && (
          <section className="sh-lp-others" aria-labelledby="bolge-diger">
            <h3 id="bolge-diger">Diğer lokasyonlar</h3>
            <PlaceList places={others} />
          </section>
        )}
      </div>
    </div>
  )
}
