'use client'

import { useId, useState, type CSSProperties } from 'react'

const MIN = 5000
const MAX = 200000
const STEP = 1000
const NOW_RATE = 0.04
const NEXT_RATE = 0.1

// "TL'lik" / "TL'ye" ekleri her tutarda doğru okunsun diye para birimi "TL" olarak yazılır
const tl = (n: number) => `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(n)} TL`

/** Örnek hesaplama: tutar kaydırılınca iki seçeneğin karşılığı yan yana değişir. */
export default function CashbackCalculator() {
  const [amount, setAmount] = useState(40000)
  const id = useId()
  const pct = ((amount - MIN) / (MAX - MIN)) * 100

  return (
    <div className="sh-cb-calc">
      <div className="sh-cb-slider">
        <label htmlFor={id}>
          Rezervasyon tutarı <output htmlFor={id}>{tl(amount)}</output>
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
          <span className="sh-cb-when">Bugün</span>
          <b>{tl(Math.round(amount * NOW_RATE))}</b>
          <span>%4 indirim, ödeyeceğin tutardan hemen düşer.</span>
        </p>
        <span className="sh-cb-or">ya da</span>
        <p>
          <span className="sh-cb-when">Sonraki rezervasyonunda</span>
          <b>{tl(Math.round(amount * NEXT_RATE))}</b>
          <span>%10 cashback, bir sonraki uygun rezervasyonunda kullanırsın.</span>
        </p>
      </div>
      <p className="sh-cb-note">Örnek bir hesaplamadır. Kesin oran ve koşullar rezervasyon sırasında ve hesap sözleşmende yer alır.</p>
    </div>
  )
}
