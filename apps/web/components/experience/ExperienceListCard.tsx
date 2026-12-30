import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import Link from '@/i18n/Link'
import { durationLabel, money, priceUnitLabel, type ExperienceCard } from '@/lib/experienceFormat'

/**
 * Deneyim kartı (Airbnb düzeni, 12-30): çerçevesiz; kareye yakın fotoğraf, ince başlık,
 * yer · süre satırı ve tek satır fiyat. Dil, otelden alınma gibi ayrıntılar deneyim sayfasındadır.
 */
export default function ExperienceListCard({
  exp,
  sizes,
  day = null,
  away = null,
}: {
  exp: ExperienceCard
  sizes?: string
  day?: string | null
  /** "Konumun" aramasında uzaklık: "3,4 km uzakta". */
  away?: string | null
}) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const href = `/deneyimler/${exp.id}${day ? `?tarih=${day}` : ''}`
  // Her parça kendi içinde bölünmez ("1 saat", "3,4 km uzakta"); satır yalnız noktalardan sonra kırılır.
  const meta = [exp.place, away, durationLabel(exp.durationMinutes, t)].flatMap(part => (part ? [part.replace(/ /g, '\u00a0')] : [])).join('\u00a0· ')

  return (
    <article className="sh-xc">
      <Link href={href} className="sh-xc-link">
        <div className="sh-xc-media">
          {exp.photo ? (
            <Image src={exp.photo} alt={exp.title} fill sizes={sizes ?? '(max-width: 960px) 46vw, (max-width: 1200px) 30vw, 302px'} />
          ) : (
            <span className="sh-xc-noimg" aria-hidden="true" />
          )}
          {exp.sample && <span className="sh-xc-badge">{t('sample')}</span>}
        </div>
        <h3 className="sh-xc-title">{exp.title}</h3>
        <p className="sh-xc-meta">{meta}</p>
        <p className="sh-xc-price">
          {exp.basePrice > 0
            ? t.rich('card.line', { price: money(exp.basePrice, exp.currency, locale), unit: priceUnitLabel(exp.pricingType, t), b: text => <b>{text}</b> })
            : t('card.ask')}
          {exp.freeCancellation && <span className="sh-xc-free">{t('freeCancellation')}</span>}
        </p>
      </Link>
    </article>
  )
}
