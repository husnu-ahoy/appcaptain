'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import { useState, type KeyboardEvent } from 'react'

/** Görseller kaptan panelinin gerçek ekranlarıdır (örnek verilerle). */
const steps = (t: Translate<'partner'>) => [
  {
    tab: t('steps.createAccount.tab'),
    title: t('steps.createAccount.title'),
    text: t('steps.createAccount.text'),
    img: '/partner/step-signup.webp',
    alt: t('steps.createAccount.alt'),
  },
  {
    tab: t('steps.presentBoat.tab'),
    title: t('steps.presentBoat.title'),
    text: t('steps.presentBoat.text'),
    img: '/partner/step-wizard.webp',
    alt: t('steps.presentBoat.alt'),
  },
  {
    tab: t('steps.uploadDocuments.tab'),
    title: t('steps.uploadDocuments.title'),
    text: t('steps.uploadDocuments.text'),
    img: '/partner/step-review.webp',
    alt: t('steps.uploadDocuments.alt'),
  },
  {
    tab: t('steps.answerRequests.tab'),
    title: t('steps.answerRequests.title'),
    text: t('steps.answerRequests.text'),
    img: '/partner/step-requests.webp',
    alt: t('steps.answerRequests.alt'),
  },
]

/** "Nasıl çalışır?" — sekmeli kart (Bókun'daki sağlayıcı sekmeleri gibi), Ahoy renkleriyle. */
export default function PartnerSteps() {
  const t = useTranslations('partner')
  const [active, setActive] = useState(0)
  const step = steps(t)[active]!

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = (active + (e.key === 'ArrowRight' ? 1 : steps(t).length - 1)) % steps(t).length
    setActive(next)
    document.getElementById(`pt-step-tab-${next}`)?.focus()
  }

  return (
    <div className="sh-pt-tabs">
      <div className="sh-pt-tabbar" role="tablist" aria-label={t('steps2')} onKeyDown={onKey}>
        {steps(t).map((s, i) => (
          <button
            key={s.tab}
            id={`pt-step-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls="pt-step-panel"
            tabIndex={i === active ? 0 : -1}
            className={i === active ? 'is-active' : undefined}
            onClick={() => setActive(i)}
          >
            <span className="sh-pt-tab-no">{String(i + 1).padStart(2, '0')}</span>
            {s.tab}
          </button>
        ))}
      </div>
      <div className="sh-pt-tabpanel" id="pt-step-panel" role="tabpanel" aria-labelledby={`pt-step-tab-${active}`}>
        <div className="sh-pt-tabcopy" key={active}>
          <p className="sh-pt-tabcount">
            {t('step', { active: active + 1, count: steps(t).length })}
          </p>
          <h3>{step.title}</h3>
          <p>{step.text}</p>
        </div>
        {/* dört görsel üst üste; seçili olan görünür — sekme değişince yeniden yükleme beklenmez */}
        <div className="sh-pt-tabshot">
          {steps(t).map((s, i) => (
            <Image
              key={s.img}
              src={s.img}
              alt={i === active ? s.alt : ''}
              aria-hidden={i !== active}
              fill
              sizes="(max-width: 860px) 100vw, 640px"
              className={i === active ? 'is-on' : undefined}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
