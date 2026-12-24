import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { OG_LOCALE, type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { placeName } from '@/i18n/text'
import { useLocale } from 'next-intl'
import { fetchPublishedDestinations, type DestinationCard } from '@/lib/destinations'


export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'locations' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/lokasyonlar', locale), languages: languageAlternates('/lokasyonlar') },
    openGraph: { type: 'website', url: localizePath('/lokasyonlar', locale), siteName: 'AhoyBoat', locale: OG_LOCALE[locale], title: t('metaTitle'), description: t('metaDescription') },
  }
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

const istanbulActions = (t: Translate<'locations'>) => [
  { label: t('istanbulActions.boats.label'), href: '/tekne-kiralama/istanbul' },
  { label: t('istanbulActions.experiences.label'), href: `/deneyimler?city=${encodeURIComponent('İstanbul')}` },
]
const coastActions = (t: Translate<'locations'>) => [
  { label: t('coastActions.boats.label'), href: '/tekne-kiralama' },
  { label: t('coastActions.routes.label'), href: '/rotalar' },
]

/** Haliç: Pexels 27107828. Diğer fotoğraflar sitede zaten kullanılanlar. */
const regionList = (t: Translate<'locations'>): Region[] => [
  {
    title: t('regions.bosphorusEuropeanSide.title'),
    text: t('regions.bosphorusEuropeanSide.text'),
    img: '/rotalar/istanbul-bogaz-turu-1.webp',
    pos: '50% 36%',
    actions: istanbulActions(t),
    slugs: ['kabatas', 'besiktas', 'ortakoy', 'kurucesme', 'arnavutkoy', 'bebek', 'istinye', 'kirecburnu', 'sariyer'],
  },
  {
    title: t('regions.bosphorusAsianSide.title'),
    text: t('regions.bosphorusAsianSide.text'),
    img: '/home/loc-uskudar-deneyim.webp',
    pos: '50% 62%',
    actions: istanbulActions(t),
    slugs: ['harem', 'uskudar', 'beylerbeyi', 'kuleli', 'kandilli', 'goksu-deresi', 'anadolu-hisari', 'beykoz'],
  },
  {
    title: t('regions.goldenHorn.title'),
    text: t('regions.goldenHorn.text'),
    img: '/pages/lokasyonlar/halic.webp',
    pos: '50% 62%',
    actions: istanbulActions(t),
    slugs: ['eminonu', 'karakoy', 'unkapani', 'kasimpasa', 'ayvansaray', 'eyupsultan'],
  },
  {
    title: t('regions.marmaraCoast.title'),
    text: t('regions.marmaraCoast.text'),
    img: '/rotalar/istanbul-adalar-turu-2.webp',
    pos: '50% 78%',
    actions: istanbulActions(t),
    slugs: ['kadikoy', 'kalamis', 'fenerbahce', 'kucukyali', 'kartal', 'buyukcekmece'],
  },
  {
    title: t('regions.aegean.title'),
    text: t('regions.aegean.text'),
    img: '/rotalar/hisaronu-bozburun-1.webp',
    pos: '50% 62%',
    actions: coastActions(t),
    slugs: ['cesme', 'bodrum', 'datca', 'marmaris'],
  },
  {
    title: t('regions.mediterranean.title'),
    text: t('regions.mediterranean.text'),
    img: '/rotalar/fethiye-demre-mavi-tur-1.webp',
    pos: '50% 52%',
    actions: coastActions(t),
    slugs: ['gocek', 'fethiye', 'kas', 'kemer'],
  },
]

const placeHref = (slug: string) => `/tekne-kiralama/${slug}`

/** Adın altındaki satır: gerçek ilan varsa sayısı, yoksa ilçe/il (adın aynısıysa ya da yalnız "İstanbul"sa boş). */
function note(d: DestinationCard, t: Translate<'locations'>): string | null {
  if (d.boatCount > 0) return t('boats', { count: d.boatCount })
  const district = d.subtitle?.split(',')[0]?.trim()
  return district && district !== d.name && district !== 'İstanbul' ? district : null
}

function PlaceList({ places }: { places: DestinationCard[] }) {
  const locale = useLocale()
  const t = useTranslations('locations')
  return (
    <ul className="sh-lp-places">
      {places.map(d => (
        <li key={d.slug}>
          <Link href={placeHref(d.slug)}>
            {placeName(d.name, locale)}
            {note(d, t) && <small>{note(d, t)}</small>}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default async function LocationsPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('locations')
  const published = await fetchPublishedDestinations()
  const live = new Map(published.map(d => [d.slug, d]))
  const regions = regionList(t).map(r => ({ ...r, places: r.slugs.flatMap(s => live.get(s) ?? []) }))
  // Panelde sonradan yayınlanan ve henüz bir bölgeye yazılmamış yerler de görünsün.
  const known = new Set(['istanbul', ...regions.flatMap(r => r.slugs)])
  const others = published.filter(d => !known.has(d.slug))

  return (
    <div className="sh-home sh-lp">
      <div className="sh-container">
        <header className="sh-lp-head">
          <h1>{t('popularLocations')}</h1>
          <p>{t('fewHoursBosphorusWeekend')}</p>
        </header>

        <ul className="sh-lp-tiles">
          {TILES.map((x, i) => {
            const count = live.get(x.slug)?.boatCount ?? 0
            return (
              <li key={x.slug} className={x.wide ? 'is-wide' : undefined}>
                <Link href={live.has(x.slug) ? placeHref(x.slug) : `/tekne-kiralama?city=${encodeURIComponent(x.name)}`}>
                  <Image
                    src={x.img}
                    alt=""
                    fill
                    priority={i < 4}
                    sizes={x.wide ? '(max-width: 860px) 100vw, 420px' : '(max-width: 860px) 50vw, 280px'}
                    style={{ objectPosition: x.pos }}
                  />
                  <span className="sh-lp-tile-text">
                    <b>{placeName(x.name, locale)}</b>
                    {count > 0 && <small>{t('boats', { count })}</small>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>

        <h2 className="sh-lp-h2">{t('allLocationsByArea')}</h2>
        <p className="sh-lp-sub">{t('findAreaFirstThen')}</p>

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
            <h3 id="bolge-diger">{t('otherLocations')}</h3>
            <PlaceList places={others} />
          </section>
        )}
      </div>
    </div>
  )
}
