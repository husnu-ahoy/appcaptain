'use client'

import { useLocale } from 'next-intl'
import { useTranslations } from 'next-intl'
import { useId, useState, type CSSProperties } from 'react'
import { INTL_LOCALE } from '@/i18n/config'

const MIN = 5000
const MAX = 200000
const STEP = 1000
const NOW_RATE = 0.04
const NEXT_RATE = 0.1

/** Örnek hesaplama: tutar kaydırılınca iki seçeneğin karşılığı yan yana değişir. */
export default function CashbackCalculator() {
  const t = useTranslations('cashback')
  const [amount, setAmount] = useState(40000)
  const id = useId()
  const locale = useLocale()
  // "TL'lik" / "TL'ye" ekleri her tutarda doğru okunsun diye para birimi "TL" olarak yazılır
  const tl = (n: number) => `${new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 0 }).format(n)} TL`
  const pct = ((amount - MIN) / (MAX - MIN)) * 100

  return (
    <div className="sh-cb-calc">
      <div className="sh-cb-slider">
        <label htmlFor={id}>
          {t('bookingAmount')} <output htmlFor={id}>{tl(amount)}</output>
        </label>
        <input
          id={id}
          type="range"
          className="sh-cb-range"
          min={MIN}
          max={MAX}
          step={STEP}
          value={amount}
          onChange={e => setAmount(Number(e.target.value))}
          aria-valuetext={tl(amount)}
          style={{ '--p': `${pct}%` } as CSSProperties}
        />
        <div className="sh-cb-range-ends" aria-hidden="true">
          <span>{tl(MIN)}</span>
          <span>{tl(MAX)}</span>
        </div>
      </div>
      <div className="sh-cb-split" aria-live="polite">
        <p>
          <span className="sh-cb-when">{t('today')}</span>
          <b>{tl(Math.round(amount * NOW_RATE))}</b>
          <span>{t('n4DiscountTakenStraight')}</span>
        </p>
        <span className="sh-cb-or">{t('n')}</span>
        <p>
          <span className="sh-cb-when">{t('nextBooking')}</span>
          <b>{tl(Math.round(amount * NEXT_RATE))}</b>
          <span>{t('n10CashbackUseNext')}</span>
        </p>
      </div>
      <p className="sh-cb-note">{t('thisSampleCalculationExact')}</p>
    </div>
  )
}
