import Image from 'next/image'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/Link'
import { ArrowRight } from 'lucide-react'
import { Compass, MeetingPin, Sailboat } from '@/components/icons/ahoyIcons'
import type { Owner } from './data'
import OwnerMark from './OwnerMark'

/** Tekne sahibi kartı: kiralama sayfasındaki tekne kartının (sh-bc) kabuğu; kartın tamamı tıklanır. */
export default function OwnerCard({ owner }: { owner: Owner }) {
  const t = useTranslations('ownerProfiles')
  return (
    <article className="sh-bc sh-ow-card">
      <div className="sh-bc-media">
        <Image src={owner.photo} alt="" fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 420px" />
        <div className="sh-bc-badges">
          <span className="sh-bc-badge sh-bc-badge--sample">{t('sampleProfile')}</span>
        </div>
        <OwnerMark owner={owner} />
      </div>
      <div className="sh-bc-body">
        <h3 className="sh-ow-name">
          <Link href={`/tekne-sahipleri/${owner.slug}`}>{owner.name}</Link>
        </h3>
        <p className="sh-ow-line">
          <MeetingPin size={18} /> {owner.city}, {owner.countryLabel}
        </p>
        <p className="sh-ow-line">
          <Compass size={18} /> {owner.routes.map(r => `${r.label.from} – ${r.label.to}`).join(' · ')}
        </p>
        <p className="sh-ow-line">
          <Sailboat size={18} /> {owner.fleetHighlights[0]}
        </p>
      </div>
      <div className="sh-bc-foot">
        <span className="sh-ow-go" aria-hidden="true">
          {t('viewProfile')} <ArrowRight size={16} strokeWidth={2.2} />
        </span>
      </div>
    </article>
  )
}
