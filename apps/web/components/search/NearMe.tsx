'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Loader2, Navigation } from 'lucide-react'
import { askLocation, type LocationProblem } from '@/lib/myLocation'

/** Konumu ister, bekleme ve hata durumunu tutar. */
function useAsk(onLocated?: () => void) {
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState<LocationProblem | null>(null)
  const ask = async () => {
    if (asking) return
    setAsking(true)
    setProblem(null)
    const result = await askLocation()
    setAsking(false)
    if (typeof result === 'string') setProblem(result)
    else onLocated?.()
  }
  return { asking, problem, ask }
}

/** Yer önerilerinin ilk satırı: "Konumun · Yakınındaki tekneler". Basınca tarayıcı konum izni ister. */
export function NearMeRow({ mode, onLocated }: { mode: 'rental' | 'experience'; onLocated: () => void }) {
  const t = useTranslations('nav.near')
  const { asking, problem, ask } = useAsk(onLocated)
  const Icon = asking ? Loader2 : Navigation
  return (
    <button type="button" className="sh-pop-item sh-nsb-sug sh-near" onClick={() => void ask()} aria-busy={asking}>
      <span className="sh-nsb-sug-ico" aria-hidden="true">
        <Icon size={18} strokeWidth={1.9} className={asking ? 'sh-spin' : undefined} />
      </span>
      <span>
        <b>{t('title')}</b>
        <span role={problem ? 'alert' : undefined} className={problem ? 'is-problem' : undefined}>
          {problem ? t(problem) : t(asking ? 'asking' : mode === 'rental' ? 'boats' : 'experiences')}
        </span>
      </span>
    </button>
  )
}

/** Sonuçların üstündeki satır: konum yoksa paylaşma düğmesi; varsa sıralamanın ne olduğu ya da yakında bir şey olmadığı. */
export function NearMeNote({
  needsLocation,
  farKm,
  mode,
}: {
  needsLocation: boolean
  /** En yakın sonuç uzaktaysa uzaklığı ("412"); değilse null. */
  farKm: string | null
  mode: 'rental' | 'experience'
}) {
  const t = useTranslations('nav.near')
  const { asking, problem, ask } = useAsk()
  if (!needsLocation && farKm === null) return null
  return (
    <div className="sh-near-note" role="status">
      <Navigation size={18} strokeWidth={1.9} aria-hidden="true" />
      {needsLocation ? (
        <>
          <p>{problem ? t(problem) : t(mode === 'rental' ? 'shareBoats' : 'shareExperiences')}</p>
          <button type="button" onClick={() => void ask()} disabled={asking}>
            {t(asking ? 'asking' : 'share')}
          </button>
        </>
      ) : (
        <p>{t(mode === 'rental' ? 'farBoats' : 'farExperiences', { km: farKm! })}</p>
      )}
    </div>
  )
}
