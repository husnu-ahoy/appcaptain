import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Compass, MeetingPin, Sailboat, ShoppingBag, Tag, type AhoyIcon } from '@/components/icons/ahoyIcons'
import { OWNERS, getOwnerBySlug } from '../data'
import OwnerCard from '../OwnerCard'
import OwnerMark from '../OwnerMark'

type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  return OWNERS.map(o => ({ slug: o.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const owner = getOwnerBySlug(slug)
  if (!owner) return { title: 'Tekne sahibi bulunamadı — AhoyBoat' }
  return {
    title: `${owner.name} — Tekne Sahipleri | AhoyBoat`,
    description: `${owner.name} (${owner.city}, ${owner.countryLabel}) için rotaları, filo bilgilerini ve kampanyaları incele.`,
    alternates: { canonical: `/tekne-sahipleri/${owner.slug}` },
  }
}

export default async function OwnerPage({ params }: Props) {
  const { slug } = await params
  const owner = getOwnerBySlug(slug)
  if (!owner) notFound()

  // Ahoy'daki tekneler Türkiye'de: oradakiler şehir filtresine, diğerleri genel aramaya yönlenir
  const boatsHref = (city: string) =>
    owner.countryId === 'tr' ? `/tekne-kiralama?city=${encodeURIComponent(city)}` : '/tekne-kiralama'
  const boxes: { icon: AhoyIcon; title: string; items: string[] }[] = [
    { icon: Sailboat, title: 'Filo', items: owner.fleetHighlights },
    { icon: Tag, title: 'Kampanyalar', items: owner.discounts },
    { icon: ShoppingBag, title: 'Bagaj', items: [owner.luggagePolicy] },
  ]

  return (
    <div className="sh-home sh-rl-page sh-rl-page--market sh-ow">
      <div className="sh-container">
        <Link href="/tekne-sahipleri/profiller" className="sh-ow-back">
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" /> Tüm tekne sahipleri
        </Link>

        <div className="sh-ow-cover">
          <Image src={owner.photo} alt="" fill priority sizes="(max-width: 1328px) 100vw, 1280px" />
          <span className="sh-bc-badge sh-bc-badge--sample">Örnek profil</span>
        </div>

        <div className="sh-ow-grid">
          <article>
            <header className="sh-ow-head">
              <OwnerMark owner={owner} size="lg" />
              <div>
                <h1>{owner.name}</h1>
                <p className="sh-ow-line">
                  <MeetingPin size={20} /> {owner.city}, {owner.countryLabel}
                </p>
              </div>
            </header>
            <p className="sh-ow-sum">{owner.summary}</p>

            <h2>Popüler rotalar</h2>
            <ul className="sh-ow-routes">
              {owner.routes.map(r => (
                <li key={`${r.from}-${r.to}`}>
                  <Link href={boatsHref(r.from)}>
                    <Compass size={28} tone="blob" />
                    <span>
                      <b>
                        {r.from} – {r.to}
                      </b>
                      <small>{owner.countryId === 'tr' ? `${r.from} teknelerini gör` : 'Tekneleri gör'}</small>
                    </span>
                    <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>

            <ul className="sh-ow-boxes">
              {boxes.map(({ icon: Icon, title, items }) => (
                <li key={title}>
                  <Icon size={32} tone="blob" />
                  <h2>{title}</h2>
                  {items.map(t => (
                    <p key={t}>{t}</p>
                  ))}
                </li>
              ))}
            </ul>
          </article>

          <aside className="sh-ow-aside" aria-label="Tekne ara">
            <h2>{owner.countryId === 'tr' ? `${owner.city} çıkışlı tekneler` : 'AhoyBoat’taki tekneler'}</h2>
            <p>Müsaitliğe bak, sana uygun tekneyi seç ve rezervasyon talebini gönder.</p>
            <Link href={boatsHref(owner.city)} className="sh-btn sh-btn--navy">
              Tekneleri gör <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          </aside>
        </div>

        <section className="sh-ow-more" aria-labelledby="ow-more">
          <h2 id="ow-more">Diğer tekne sahipleri</h2>
          <div className="sh-bgrid">
            {OWNERS.filter(o => o.id !== owner.id).map(o => (
              <OwnerCard key={o.id} owner={o} />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
