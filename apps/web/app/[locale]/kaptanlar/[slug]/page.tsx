import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { inPlace } from '@/i18n/text'
import { notFound } from 'next/navigation'
import { ArrowRight, Star } from 'lucide-react'

import { CAPTAIN_SLUGS, captains } from '../data'
import { displayName, fmtPrice, fmtRating, locative, photo } from '../format'

type Props = { params: Promise<{ locale: Locale; slug: string }> }

export async function generateStaticParams() {
  return CAPTAIN_SLUGS.map(slug => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  const t = await getTranslations({ locale, namespace: 'captains' })
  const captain = captains(locale).find(c => c.slug === slug)
  if (!captain) return { title: t('captainNotFoundAhoyboat') }
  return {
    title: t('profileTitle', { name: captain.name }),
    description: t('profileDescription', { name: captain.name, title: captain.title, port: captain.basePort }),
    alternates: { languages: languageAlternates(`/kaptanlar/${captain.slug}`) },
  }
}

export default async function CaptainDetailPage({ params }: Props) {
  const { locale, slug } = await params
  setRequestLocale(locale)
  const t = await getTranslations('captains')
  const all = captains(locale)
  const captain = all.find(c => c.slug === slug)
  if (!captain) notFound()

  const name = displayName(captain.name)
  const others = all.filter(c => c.id !== captain.id).slice(0, 3)
  const inPort = locale === 'tr' ? locative(captain.basePort) : inPlace(captain.basePort, locale)
  const cityHref = `/tekne-kiralama?city=${encodeURIComponent(captain.basePort)}`

  return (
    <div className="sh-home sh-cp">
      {/* künye */}
      <header className="sh-cp-head">
        <div className="sh-container">
          <nav className="sh-crumbs" aria-label={t('breadcrumb')}>
            <Link href="/">{t('home')}</Link>
            <span aria-hidden="true">/</span>
            <Link href="/kaptanlar">{t('captains')}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{name}</span>
          </nav>

          <div className="sh-cp-head-grid">
            <div className="sh-cp-portrait">
              <Image src={photo(captain.avatar, 900)} alt={captain.name} fill priority sizes="(max-width: 860px) 136px, (max-width: 1199px) 320px, 400px" />
            </div>
            <div className="sh-cp-head-text">
              <p className="sh-bl-meta sh-bl-meta--row">
                <span className="sh-bl-tag">
                  {t('captainOf', { port: captain.basePort, region: t(`regions.${captain.region}`) })}
                </span>
                {captain.superCaptain && <span className="sh-cp-super">{t('superCaptain')}</span>}
              </p>
              <h1 className="sh-cp-h1">{name}</h1>
              <p className="sh-cp-lede">{captain.title}</p>

              <dl className="sh-cp-strip">
                <div>
                  <dt>{t('reviews', { count: captain.reviewCount })}</dt>
                  <dd>
                    <Star size={26} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                    {fmtRating(captain.rating, locale)}
                  </dd>
                </div>
                <div>
                  <dt>{t('experience2')}</dt>
                  <dd>{t('years', { count: captain.yearsExperience })}</dd>
                </div>
                <div>
                  <dt>{t('trips')}</dt>
                  <dd>{captain.tripCount.toLocaleString(INTL_LOCALE[locale])}+</dd>
                </div>
              </dl>

              <div className="sh-cp-ctas">
                <Link href={cityHref} className="sh-btn sh-btn--navy">
                  {t('searchIn', { place: inPort })}
                </Link>
                <a href="#yorumlar" className="sh-link-arrow">
                  {t('readReviews')}
                </a>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* hakkında, tekneler, yorumlar */}
      <section className="sh-sect sh-sect--white sh-pg-sect">
        <div className="sh-container">
          <div className="sh-cp-block">
            <h2>{t('about')}</h2>
            <div>
              <p className="sh-cp-bio">{captain.bio}</p>
              <dl className="sh-cp-details">
                <div>
                  <dt>{t('certificates')}</dt>
                  <dd>{captain.license}</dd>
                </div>
                <div>
                  <dt>{t('specialities')}</dt>
                  <dd>{captain.specialties.join(' · ')}</dd>
                </div>
                <div>
                  <dt>{t('languages')}</dt>
                  <dd>{captain.languages.join(', ')}</dd>
                </div>
              </dl>
            </div>
          </div>

          {captain.boats.length > 0 && (
            <div className="sh-cp-block">
              <h2>{t('boats')}</h2>
              <div>
                <ul className="sh-cp-boats">
                  {captain.boats.map(boat => (
                    <li key={boat.id} className="sh-cp-boat">
                      <div className="sh-cp-boat-img">
                        <Image src={boat.image} alt="" fill sizes="(max-width: 860px) 104px, 176px" />
                      </div>
                      <div className="sh-cp-boat-text">
                        <h3>{boat.name}</h3>
                        <p>
                          {boat.type} · {boat.lengthM} m · {t('people', { count: boat.guests })} · {boat.location}
                        </p>
                      </div>
                      <p className="sh-cp-boat-price">
                        {fmtPrice(boat.pricePerNight, locale)}
                        <small>{t('perNight')}</small>
                      </p>
                    </li>
                  ))}
                </ul>
                <Link href={cityHref} className="sh-link-arrow sh-cp-more-link">
                  {t('allBoatsIn', { place: inPort })} <ArrowRight size={18} strokeWidth={1.9} aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}

          {captain.reviews.length > 0 && (
            <div className="sh-cp-block" id="yorumlar">
              <h2>{t('guestReviews')}</h2>
              <div>
                <p className="sh-cp-score">
                  <b>
                    <Star size={34} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                    {fmtRating(captain.rating, locale)}
                  </b>
                  <span>{t('ratings', { count: captain.reviewCount })}</span>
                </p>
                <ul className="sh-cp-reviews">
                  {captain.reviews.map(review => (
                    <li key={review.id} className="sh-cp-review">
                      <blockquote>
                        <p>{review.text}</p>
                      </blockquote>
                      <p className="sh-cp-review-by">
                        <b>{review.authorName}</b>
                        <span>{review.tripLabel}</span>
                        <span>{new Date(`${review.date}-15`).toLocaleDateString(INTL_LOCALE[locale], { month: 'long', year: 'numeric' })}</span>
                        <span className="sh-cp-review-stars" aria-label={`${review.rating} / 5`}>
                          <Star size={13} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                          {review.rating}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* diğer kaptanlar */}
      <section className="sh-sect sh-sect--cream sh-cp-others" aria-labelledby="cp-others">
        <div className="sh-container">
          <div className="sh-ar-more-head">
            <h2 id="cp-others" className="sh-ar-more-title">
              {t('otherCaptains')}
            </h2>
            <Link href="/kaptanlar" className="sh-link-arrow">
              {t('allCaptains')} <ArrowRight size={18} strokeWidth={1.9} aria-hidden="true" />
            </Link>
          </div>
          <ul className="sh-cp-mini">
            {others.map(c => (
              <li key={c.id}>
                <Link href={`/kaptanlar/${c.slug}`} className="sh-cp-mini-link">
                  <span className="sh-cp-mini-photo">
                    <Image src={c.avatar} alt="" fill sizes="64px" />
                  </span>
                  <span className="sh-cp-mini-text">
                    <b>{displayName(c.name)}</b>
                    <small>
                      {c.basePort} · {c.title}
                    </small>
                  </span>
                  <ArrowRight size={18} strokeWidth={1.9} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
