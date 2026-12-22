import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Anchor, Hourglass, Compass, MeetingPin, Plane } from '@/components/icons/ahoyIcons'
import RouteExplorer from '@/components/routes/RouteExplorer'
import RouteMap from '@/components/routes/RouteMap'
import { SUPPORT_WHATSAPP } from '@/lib/contact'
import { SEA_ROUTES, routeBySlug, routeHref, routePhoto } from '@/lib/routes'

interface Props {
  params: Promise<{ slug: string }>
}

export const dynamicParams = false
export const generateStaticParams = () => SEA_ROUTES.map(r => ({ slug: r.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = routeBySlug((await params).slug)
  if (!r) return {}
  const title = `${r.title} Rotası ve Haritası — AhoyBoat`
  const url = routeHref(r.slug)
  return {
    title,
    description: r.summary,
    alternates: { canonical: url },
    openGraph: { type: 'article', url, siteName: 'AhoyBoat', locale: 'tr_TR', title, description: r.summary, images: [routePhoto(r.slug, 1)] },
  }
}

export default async function RoutePage({ params }: Props) {
  const r = routeBySlug((await params).slug)
  if (!r) notFound()
  const others = SEA_ROUTES.filter(x => x.slug !== r.slug)
    .sort((a, b) => Number(b.region === r.region) - Number(a.region === r.region))
    .slice(0, 3)
  const ask = `${SUPPORT_WHATSAPP.href}?text=${encodeURIComponent(`Merhaba, "${r.title}" rotası için bilgi almak istiyorum.`)}`
  return (
    <div className="sh-rt sh-rt--page">
      <div className="sh-rt-col">
        <Link href="/rotalar" className="sh-rt-back"><ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" /> Tüm rotalar</Link>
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
          <div><MeetingPin size={26} /><dt>Kalkış</dt><dd>{r.stops[0]!.name}</dd></div>
          <div><Hourglass size={26} /><dt>Süre</dt><dd>{r.duration}</dd></div>
          <div><Compass size={26} /><dt>Mesafe</dt><dd>Yaklaşık {r.miles} deniz mili</dd></div>
          <div><Anchor size={26} /><dt>Duraklar</dt><dd>{r.stops.length} durak</dd></div>
          <div><Plane size={26} /><dt>Yakın havalimanı</dt><dd>{r.airport}</dd></div>
        </dl>

        <h2>Rotanın durakları</h2>
        <RouteExplorer route={r} />

        <section className="sh-rt-cta" aria-labelledby="rt-cta">
          <div>
            <h2 id="rt-cta">Bu rotayı planına katmak ister misin?</h2>
            <p>{r.tip} Rota bir öneridir. Kiralama süresi ilana göre değişir; seyirde son kararı hava durumuna göre kaptan verir.</p>
          </div>
          <div className="sh-rt-cta-btns">
            <Link href={`/tekne-kiralama/${r.place.slug}`} className="sh-btn sh-btn--navy">{r.place.name} teknelerini gör</Link>
            <a href={ask} target="_blank" rel="noopener noreferrer" className="sh-btn sh-btn--white">WhatsApp’tan sor</a>
          </div>
        </section>

        <h2>Diğer rotalar</h2>
        <ul className="sh-rt-others">
          {others.map(o => (
            <li key={o.slug}>
              <Link href={routeHref(o.slug)}>
                <RouteMap route={o} size="small" />
                <b>{o.title}</b>
                <span>{o.duration}, {o.stops.length} durak</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
