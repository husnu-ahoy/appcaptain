'use client'

import { useLocale } from 'next-intl'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import { useState } from 'react'
import { Check } from 'lucide-react'
import { Sailboat } from '@/components/icons/ahoyIcons'
import { INTL_LOCALE } from '@/i18n/config'

/**
 * Hero'daki telefon: iki seçeneğin (%4 indirim / %10 cashback) örnek görünümü. Satırlara dokununca seçim değişir.
 * Gerçek bir hesap ya da bakiye ekranı değildir; üstte "Örnek görünüm" yazar.
 */
const options = (t: Translate<'cashback'>) => [
  { key: 'now', rate: 0.04, title: t('options.instantDiscount.title'), amount: 1600, label: t('options.instantDiscount.label'), sum: 38400 },
  { key: 'next', rate: 0.1, title: t('options.cashback.title'), amount: 4000, label: t('options.cashback.label'), sum: 4000 },
] as const

export default function CashbackPhone() {
  const t = useTranslations('cashback')
  const [on, setOn] = useState<'now' | 'next'>('next')
  const locale = useLocale()
  const tl = (n: number) => `${n.toLocaleString(INTL_LOCALE[locale])} TL`
  const sel = options(t).find(o => o.key === on)!
  return (
    <div className="sh-cbp-phone" role="group" aria-label={t('benefitChoiceSampleView')}>
      <div className="sh-cbp-screen">
        <span className="sh-cbp-island" aria-hidden="true" />
        <p className="sh-cbp-ph-tag">{t('sampleView')}</p>
        <p className="sh-cbp-ph-title">{t('chooseBenefit')}</p>
        <p className="sh-cbp-ph-trip">
          <span aria-hidden="true">
            <Sailboat size={24} />
          </span>
          <span>
            {t('phoneTrip')}
            <b>{tl(40000)}</b>
          </span>
        </p>
        <div className="sh-cbp-ph-opts">
          {options(t).map(o => (
            <button key={o.key} type="button" aria-pressed={on === o.key} onClick={() => setOn(o.key)}>
              <span className="sh-cbp-ph-badge">{o.rate.toLocaleString(INTL_LOCALE[locale], { style: 'percent' })}</span>
              <span className="sh-cbp-ph-name">
                {o.title}
                <b>{tl(o.amount)}</b>
              </span>
              <span className="sh-cbp-ph-radio" aria-hidden="true">
                {on === o.key && <Check size={13} strokeWidth={3.4} />}
              </span>
            </button>
          ))}
        </div>
        <p className="sh-cbp-ph-sum" aria-live="polite">
          {sel.label}
          <b key={on}>{tl(sel.sum)}</b>
        </p>
      </div>
    </div>
  )
}
