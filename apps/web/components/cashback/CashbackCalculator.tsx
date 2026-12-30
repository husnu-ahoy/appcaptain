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

/** Örnek hesaplama: tutar kaydırılınca iki seçeneğin karşılığı alt alta değişir. */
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
      <dl className="sh-cb-options" aria-live="polite">
        <div>
          <dt>
            {t('instantDiscount')}
            <span>{t('n4DiscountTakenStraight')}</span>
          </dt>
          <dd>{tl(Math.round(amount * NOW_RATE))}</dd>
        </div>
        <div>
          <dt>
            {t('cashback10')}
            <span>{t('n10CashbackUseNext')}</span>
          </dt>
          <dd>{tl(Math.round(amount * NEXT_RATE))}</dd>
        </div>
      </dl>
      <p className="sh-cb-note">{t('thisSampleCalculationExact')}</p>
    </div>
  )
}
