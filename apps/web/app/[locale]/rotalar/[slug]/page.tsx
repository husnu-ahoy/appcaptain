import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { OG_LOCALE } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import Link from '@/i18n/Link'
import type { Locale } from '@/i18n/config'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Anchor, Hourglass, Compass, MeetingPin, Plane } from '@/components/icons/ahoyIcons'
import PageMessages from '@/i18n/PageMessages'
import RouteExplorer from '@/components/routes/RouteExplorer'
import RouteMap from '@/components/routes/RouteMap'
import { SUPPORT_WHATSAPP } from '@/lib/contact'
import { routeHref, routePhoto } from '@/lib/routes'
import { ROUTE_SLUGS, routeBySlug, seaRoutes } from '@/lib/seaRoutes'

interface Props {
  params: Promise<{ locale: Locale; slug: string }>
}

export const dynamicParams = false
export const generateStaticParams = () => ROUTE_SLUGS.map(slug => ({ slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  const t = await getTranslations({ locale, namespace: 'routes' })
  const r = routeBySlug(slug, locale)
  if (!r) return {}
  const title = t('routeMapAhoyboat', { title: r.title })
  const url = routeHref(r.slug)
  return {
    title,
    description: r.summary,
    alternates: { canonical: localizePath(url, locale), languages: languageAlternates(url) },
    openGraph: { type: 'article', url: localizePath(url, locale), siteName: 'AhoyBoat', locale: OG_LOCALE[locale], title, description: r.summary, images: [routePhoto(r.slug, 1)] },
  }
}

export default async function RoutePage({ params }: Props) {
  const { locale, slug } = await params
  setRequestLocale(locale)
  const t = await getTranslations('routes')
  const r = routeBySlug(slug, locale)
  if (!r) notFound()
  const others = seaRoutes(locale).filter(x => x.slug !== r.slug)
    .sort((a, b) => Number(b.region === r.region) - Number(a.region === r.region))
    .slice(0, 3)
  const ask = `${SUPPORT_WHATSAPP.href}?text=${encodeURIComponent(t('helloIWouldLike', { title: r.title }))}`
  return (
    <div className="sh-rt sh-rt--page">
      <div className="sh-rt-col">
        <Link href="/rotalar" className="sh-rt-back"><ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" /> {t('allRoutes')}</Link>
        <header className="sh-rt-title">
          <h1>{r.title}</h1>
          <p>{r.summary}</p>
        </header>
        <div className="sh-rt-gallery">
          {([1, 2] as const).map(n => (
            <div key={n}><Image src={routePhoto(r.slug, n)} alt={r.photos[n - 1]!.alt} fill sizes="(max-width: 860px) 100vw, 640px" priority={n === 1} /></div>
          ))}
        </div>
        <dl className="sh-rt-strip">
          <div><MeetingPin size={26} /><dt>{t('departure')}</dt><dd>{r.stops[0]!.name}</dd></div>
          <div><Hourglass size={26} /><dt>{t('duration')}</dt><dd>{r.duration}</dd></div>
          <div><Compass size={26} /><dt>{t('distance')}</dt><dd>{t('aboutNauticalMiles', { miles: r.miles })}</dd></div>
          <div><Anchor size={26} /><dt>{t('stops')}</dt><dd>{t('otherStops', { count: r.stops.length })}</dd></div>
          <div><Plane size={26} /><dt>{t('nearestAirport')}</dt><dd>{r.airport}</dd></div>
        </dl>

        <h2>{t('stopsRoute')}</h2>
        <PageMessages locale={locale} names={['routes']}>
          <RouteExplorer route={r} />
        </PageMessages>

        <section className="sh-rt-cta" aria-labelledby="rt-cta">
          <div>
            <h2 id="rt-cta">{t('wouldLikeAddThis')}</h2>
            <p>{t('routeSuggestionRentalLength', { tip: r.tip })}</p>
          </div>
          <div className="sh-rt-cta-btns">
            <Link href={`/tekne-kiralama/${r.place.slug}`} className="sh-btn sh-btn--navy">{t('placeBoats', { place: r.place.name })}</Link>
            <a href={ask} target="_blank" rel="noopener noreferrer" className="sh-btn sh-btn--white">{t('askWhatsapp')}</a>
          </div>
        </section>

        <h2>{t('otherRoutes')}</h2>
        <ul className="sh-rt-others">
          {others.map(o => (
            <li key={o.slug}>
              <Link href={routeHref(o.slug)}>
                <RouteMap route={o} size="small" />
                <b>{o.title}</b>
                <span>{t('otherStops2', { duration: o.duration, count: o.stops.length })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
