import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import Link from '@/i18n/Link'
import type { Locale } from '@/i18n/config'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Compass, MeetingPin, Sailboat, ShoppingBag, Tag, type AhoyIcon } from '@/components/icons/ahoyIcons'
import { OWNER_SLUGS, owners } from '../data'
import OwnerCard from '../OwnerCard'
import OwnerMark from '../OwnerMark'

type Props = { params: Promise<{ locale: Locale; slug: string }> }

export async function generateStaticParams() {
  return OWNER_SLUGS.map(slug => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  const t = await getTranslations({ locale, namespace: 'ownerProfiles' })
  const owner = owners(locale).find(o => o.slug === slug)
  if (!owner) return { title: t('boatOwnerNotFound') }
  return {
    title: t('ownerTitle', { name: owner.name }),
    description: t('ownerDescription', { name: owner.name, city: owner.city, country: owner.countryLabel }),
    alternates: { canonical: localizePath(`/tekne-sahipleri/${owner.slug}`, locale), languages: languageAlternates(`/tekne-sahipleri/${owner.slug}`) },
  }
}

export default async function OwnerPage({ params }: Props) {
  const { locale, slug } = await params
  setRequestLocale(locale)
  const t = await getTranslations('ownerProfiles')
  const all = owners(locale)
  const owner = all.find(o => o.slug === slug)
  if (!owner) notFound()

  // Ahoy'daki tekneler Türkiye'de: oradakiler şehir filtresine, diğerleri genel aramaya yönlenir
  const boatsHref = (city: string) =>
    owner.countryId === 'tr' ? `/tekne-kiralama?city=${encodeURIComponent(city)}` : '/tekne-kiralama'
  const boxes: { icon: AhoyIcon; title: string; items: string[] }[] = [
    { icon: Sailboat, title: t('fleet'), items: owner.fleetHighlights },
    { icon: Tag, title: t('offers'), items: owner.discounts },
    { icon: ShoppingBag, title: t('luggage'), items: [owner.luggagePolicy] },
  ]

  return (
    <div className="sh-home sh-rl-page sh-rl-page--market sh-ow">
      <div className="sh-container">
        <Link href="/tekne-sahipleri/profiller" className="sh-ow-back">
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" /> {t('allBoatOwners')}
        </Link>

        <div className="sh-ow-cover">
          <Image src={owner.photo} alt="" fill priority sizes="(max-width: 1328px) 100vw, 1280px" />
          <span className="sh-bc-badge sh-bc-badge--sample">{t('sampleProfile')}</span>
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

            <h2>{t('popularRoutes')}</h2>
            <ul className="sh-ow-routes">
              {owner.routes.map(r => (
                <li key={`${r.label.from}-${r.label.to}`}>
                  <Link href={boatsHref(r.from)}>
                    <Compass size={28} tone="blob" />
                    <span>
                      <b>
                        {r.label.from} – {r.label.to}
                      </b>
                      <small>{owner.countryId === 'tr' ? t('cityBoats', { city: r.label.from }) : t('seeBoats')}</small>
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

          <aside className="sh-ow-aside" aria-label={t('searchBoats')}>
            <h2>{owner.countryId === 'tr' ? t('boatsFrom', { city: owner.city }) : t('boatsAhoyboat')}</h2>
            <p>{t('checkAvailabilityChooseBoat')}</p>
            <Link href={boatsHref(owner.city)} className="sh-btn sh-btn--navy">
              {t('seeBoats')} <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          </aside>
        </div>

        <section className="sh-ow-more" aria-labelledby="ow-more">
          <h2 id="ow-more">{t('otherBoatOwners')}</h2>
          <div className="sh-bgrid">
            {all.filter(o => o.id !== owner.id).map(o => (
              <OwnerCard key={o.id} owner={o} />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
