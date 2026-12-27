'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Ban, Ellipsis, Flag, X } from 'lucide-react'
import { CONVERSATION_REPORT_REASONS, type ConversationReportReason } from '@ahoy/shared'
import { blockConversation, reportConversation, unblockConversation } from '@/lib/api'

type Step = 'menu' | 'report' | 'reported' | 'block'

interface Props {
  conversationId: string
  blocked: boolean
  /** Engel konunca ya da kalkınca konuşmayı ve listeyi tazeler. */
  onChanged: () => Promise<void>
}

/** Konuşma başlığındaki "···" düğmesi: kaptanı şikayet et, engelle, engeli kaldır. */
export default function ConversationSafety({ conversationId, blocked, onChanged }: Props) {
  const t = useTranslations('inbox.safety')
  const common = useTranslations('common')
  const locale = useLocale()
  const [step, setStep] = useState<Step | null>(null)
  const [reason, setReason] = useState<ConversationReportReason | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const close = useCallback(() => setStep(null), [])

  useEffect(() => {
    if (!step) return
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [step, close])

  const go = (next: Step) => {
    setError(null)
    setStep(next)
  }

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (e) {
      // API'nin açıklaması Türkçedir; öteki dilde genel mesaj gösterilir.
      setError(locale === 'tr' && e instanceof Error && e.message !== 'AUTH' ? e.message : t('error'))
    } finally {
      setBusy(false)
    }
  }

  const sendReport = () =>
    run(async () => {
      if (!reason) return
      await reportConversation(conversationId, reason)
      setStep('reported')
    })

  const block = () =>
    run(async () => {
      await blockConversation(conversationId)
      close()
      await onChanged().catch(() => {})
    })

  const title = step === 'report' ? t('report') : step === 'reported' ? t('reportedTitle') : step === 'block' ? t('blockTitle') : t('options')

  return (
    <>
      <button
        type="button"
        className="sh-ib-icon"
        aria-label={t('options')}
        aria-haspopup="dialog"
        onClick={() => {
          setReason(null)
          go('menu')
        }}
      >
        <Ellipsis size={20} />
      </button>
      {step &&
        createPortal(
          <div className="sh-modal-overlay" onClick={close}>
            <div className="sh-modal sh-ibs" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
              <header className="sh-modal-head">
                <button type="button" className="sh-icon-btn" onClick={close} aria-label={common('close')}>
                  <X size={18} />
                </button>
                <h2>{title}</h2>
              </header>
              <div className="sh-modal-body">
                {step === 'menu' && (
                  <div className="sh-ibs-menu">
                    <button type="button" onClick={() => go('report')}>
                      <Flag size={20} strokeWidth={1.8} aria-hidden="true" />
                      <span>
                        <b>{t('report')}</b>
                        <small>{t('reportHint')}</small>
                      </span>
                    </button>
                    {!blocked && (
                      <button type="button" onClick={() => go('block')}>
                        <Ban size={20} strokeWidth={1.8} aria-hidden="true" />
                        <span>
                          <b>{t('block')}</b>
                          <small>{t('blockHint')}</small>
                        </span>
                      </button>
                    )}
                  </div>
                )}
                {step === 'report' && (
                  <fieldset className="sh-ibs-reasons">
                    <legend>{t('reportQuestion')}</legend>
                    {CONVERSATION_REPORT_REASONS.map(r => (
                      <label key={r}>
                        <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} />
                        <span>{t(`reasons.${r}`)}</span>
                      </label>
                    ))}
                    <p>{t('reportNote')}</p>
                  </fieldset>
                )}
                {step === 'reported' && <p className="sh-ibs-text">{t('reportedText')}</p>}
                {step === 'block' && <p className="sh-ibs-text">{t('blockText')}</p>}
                {error && (
                  <p className="sh-ib-alert" role="alert">
                    {error}
                  </p>
                )}
              </div>
              {step !== 'menu' && (
                <footer className="sh-modal-foot">
                  <button type="button" className="sh-btn sh-btn--white" onClick={close} disabled={busy}>
                    {step === 'reported' ? common('close') : t('cancel')}
                  </button>
                  {step === 'report' && (
                    <button type="button" className="sh-btn sh-btn--navy" onClick={() => void sendReport()} disabled={!reason || busy}>
                      {t('sendReport')}
                    </button>
                  )}
                  {step === 'reported' && !blocked && (
                    <button type="button" className="sh-btn sh-btn--navy" onClick={() => go('block')}>
                      {t('block')}
                    </button>
                  )}
                  {step === 'block' && (
                    <button type="button" className="sh-btn sh-btn--navy" onClick={() => void block()} disabled={busy}>
                      {t('blockConfirm')}
                    </button>
                  )}
                </footer>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}

/** Engellenen konuşmada yazma alanının yerine çıkar. */
export function BlockedNotice({ conversationId, onChanged }: Pick<Props, 'conversationId' | 'onChanged'>) {
  const t = useTranslations('inbox.safety')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const unblock = async () => {
    setBusy(true)
    setFailed(false)
    try {
      await unblockConversation(conversationId)
      await onChanged()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sh-ibs-blocked">
      <p>{failed ? t('error') : t('blockedNotice')}</p>
      <button type="button" className="sh-ibd-link" onClick={() => void unblock()} disabled={busy}>
        {t('unblock')}
      </button>
    </div>
  )
}
