'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { Sailboat } from '@/components/icons/ahoyIcons'

/**
 * Hero'daki telefon: iki seçeneğin (%4 indirim / %10 cashback) örnek görünümü. Satırlara dokununca seçim değişir.
 * Gerçek bir hesap ya da bakiye ekranı değildir; üstte "Örnek görünüm" yazar.
 */
const OPTIONS = [
  { key: 'now', badge: '%4', title: 'Anında indirim', amount: '1.600 TL', sum: ['Bugün ödeyeceğin tutar', '38.400 TL'] },
  { key: 'next', badge: '%10', title: 'Cashback', amount: '4.000 TL', sum: ['Sonraki rezervasyonun için', '4.000 TL'] },
] as const

export default function CashbackPhone() {
  const [on, setOn] = useState<'now' | 'next'>('next')
  const sel = OPTIONS.find(o => o.key === on)!
  return (
    <div className="sh-cbp-phone" role="group" aria-label="Avantaj seçimi, örnek görünüm">
      <div className="sh-cbp-screen">
        <span className="sh-cbp-island" aria-hidden="true" />
        <p className="sh-cbp-ph-tag">Örnek görünüm</p>
        <p className="sh-cbp-ph-title">Avantajını seç</p>
        <p className="sh-cbp-ph-trip">
          <span aria-hidden="true">
            <Sailboat size={24} />
          </span>
          <span>
            Tekne kiralama
            <b>40.000 TL</b>
          </span>
        </p>
        <div className="sh-cbp-ph-opts">
          {OPTIONS.map(o => (
            <button key={o.key} type="button" aria-pressed={on === o.key} onClick={() => setOn(o.key)}>
              <span className="sh-cbp-ph-badge">{o.badge}</span>
              <span className="sh-cbp-ph-name">
                {o.title}
                <b>{o.amount}</b>
              </span>
              <span className="sh-cbp-ph-radio" aria-hidden="true">
                {on === o.key && <Check size={13} strokeWidth={3.4} />}
              </span>
            </button>
          ))}
        </div>
        <p className="sh-cbp-ph-sum" aria-live="polite">
          {sel.sum[0]}
          <b key={on}>{sel.sum[1]}</b>
        </p>
      </div>
    </div>
  )
}
