'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowLeft, Check, Minus, Star } from 'lucide-react'
import Link from '@/i18n/Link'
import { INTL_LOCALE } from '@/i18n/config'
import { placeName } from '@/i18n/text'
import { fetchBoat, type PublicBoatDetail, type PublicBoatSummary } from '@/lib/api'
import { boatTypeLabel, cleanText, formatMoney, priceUnit } from '@/lib/boatFormat'
import { boatView } from '@/lib/boatView'
import { listingPathOf } from '@/lib/listingUrl'
import { groupAmenities } from '@/components/listing/amenityCatalog'
import { buildRules } from '@/components/listing/listingRules'

const PREVIEW = 10

/** 2-3 favori tekne yan yana. Fiyat ve kapasite listeden, fiyata dahil olanlar ilanın kendisinden gelir. */
export default function CompareBoats({ boats, onBack }: { boats: PublicBoatSummary[]; onBack: () => void }) {
  const t = useTranslations('favorites.compare')
  const boatT = useTranslations('boat')
  const locale = useLocale()
  const [details, setDetails] = useState<(PublicBoatDetail | null)[] | null>(null)
  const [all, setAll] = useState(false)
  const key = boats.map(b => b.id).join(',')

  useEffect(() => {
    let alive = true
    setDetails(null)
    void Promise.all(key.split(',').map(id => fetchBoat(id, locale))).then(list => alive && setDetails(list))
    return () => {
      alive = false
    }
  }, [key, locale])

  /** Teknelerin ücretsiz sunduğu her şey, tekne sırasıyla kimde olduğu; ilanı okunamayan tekne için null. */
  const included = useMemo(() => {
    if (!details) return []
    const rows = new Map<string, (boolean | null)[]>()
    details.forEach((d, i) => {
      if (!d) return
      const labels = [
        ...buildRules(d.structuredRules as Record<string, unknown> | null, boatT, locale).included.map(f => f.label),
        ...groupAmenities(d.amenities, boatT, locale).flatMap(g => g.items.filter(a => !a.isExtra).map(a => a.label)),
      ]
      for (const label of labels) {
        const row = rows.get(label) ?? details.map(x => (x ? false : null))
        row[i] = true
        rows.set(label, row)
      }
    })
    const has = (row: (boolean | null)[]) => row.filter(Boolean).length
    return [...rows.entries()].sort((a, b) => has(b[1]) - has(a[1]))
  }, [details, boatT, locale])

  const none = <span className="sh-cmp-none">{t('unknown')}</span>
  const crew = (b: PublicBoatSummary, d: PublicBoatDetail | null) => {
    if (!b.crewCount) return none
    const inPrice = Number(d?.features.find(f => f.key === 'crew_members_included_in_the_price')?.value ?? 0)
    return t(inPrice >= b.crewCount ? 'crewIncluded' : 'crew', { count: b.crewCount })
  }
  const fuel = (d: PublicBoatDetail | null) => {
    if (!d) return none
    const v = boatView(d, boatT)
    return v.contactForFuelCost ? t('fuelAsk') : v.fuelIncluded ? boatT('fees.included') : (v.fuelCostNote ?? none)
  }
  const rows: { label: string; cell: (b: PublicBoatSummary, i: number) => ReactNode }[] = [
    {
      label: t('price'),
      cell: b =>
        b.pricing.some(p => p.price > 0)
          ? b.pricing
              .filter(p => p.price > 0)
              .map(p => (
                <span key={p.listingModelKey} className="sh-cmp-price">
                  <b>{formatMoney(p.price, p.currency, locale)}</b> / {priceUnit(p.listingModelKey, boatT)}
                </span>
              ))
          : boatT('card.noPrice'),
    },
    { label: t('guests'), cell: b => (b.capacity ? <b>{boatT('card.guests', { count: b.capacity })}</b> : none) },
    {
      label: t('rating'),
      cell: b =>
        b.rating ? (
          <span className="sh-cmp-rate">
            <Star size={14} strokeWidth={0} fill="currentColor" aria-hidden="true" /> {b.rating.toLocaleString(INTL_LOCALE[locale])} ({b.reviewCount ?? 0})
          </span>
        ) : (
          t('noRating')
        ),
    },
    { label: t('type'), cell: b => boatTypeLabel(b.boatType, boatT) ?? none },
    { label: t('place'), cell: b => (b.city ? placeName(cleanText(b.city), locale) : none) },
    { label: t('length'), cell: b => (b.length ? `${b.length.toLocaleString(INTL_LOCALE[locale])} m` : none) },
    { label: t('cabins'), cell: b => (b.cabinCount ? boatT('card.cabins', { count: b.cabinCount }) : none) },
    { label: t('crewLabel'), cell: (b, i) => crew(b, details?.[i] ?? null) },
    { label: t('fuel'), cell: (_, i) => fuel(details?.[i] ?? null) },
    { label: t('cancellation'), cell: b => (b.freeCancellationDays ? boatT('cancellation.title', { days: b.freeCancellationDays }) : none) },
  ]
  const shown = all ? included : included.slice(0, PREVIEW)

  return (
    <div className="sh-cmp">
      <button type="button" className="sh-cmp-back" onClick={onBack}>
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" /> {t('back')}
      </button>
      <h1>{t('title')}</h1>
      <table className="sh-cmp-table" data-count={boats.length} aria-busy={!details}>
        <thead>
          <tr>
            <td className="sh-cmp-corner" />
            {boats.map(b => (
              <th key={b.id} scope="col">
                <Link href={listingPathOf(b)} className="sh-cmp-boat">
                  <span className="sh-cmp-photo">{b.coverPhotoUrl && <Image src={b.coverPhotoUrl} alt="" fill sizes="(max-width: 700px) 50vw, 340px" />}</span>
                  <span className="sh-cmp-name">{cleanText(b.title ?? boatT('untitled'))}</span>
                </Link>
                {b.isSample && <span className="sh-ld-sample-tag">{boatT('sample')}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, cell }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {boats.map((b, i) => (
                <td key={b.id}>{cell(b, i)}</td>
              ))}
            </tr>
          ))}
        </tbody>
        <tbody>
          <tr className="sh-cmp-group">
            <th scope="rowgroup" colSpan={boats.length + 1}>
              {t('included')}
            </th>
          </tr>
          {!details && (
            <tr className="sh-cmp-group">
              <td colSpan={boats.length + 1} role="status">
                {t('loading')}
              </td>
            </tr>
          )}
          {details && included.length === 0 && (
            <tr className="sh-cmp-group">
              <td colSpan={boats.length + 1}>{t('nothingIncluded')}</td>
            </tr>
          )}
          {shown.map(([label, has]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {has.map((yes, i) => (
                <td key={boats[i]!.id} className={yes ? 'is-yes' : 'is-no'}>
                  {yes === null ? none : yes ? <Check size={20} strokeWidth={2.4} role="img" aria-label={t('yes')} /> : <Minus size={18} strokeWidth={2} role="img" aria-label={t('no')} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {included.length > PREVIEW && !all && (
        <button type="button" className="sh-ld-outline" onClick={() => setAll(true)}>
          {t('showAll', { count: included.length })}
        </button>
      )}
    </div>
  )
}
