'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

/**
 * Seçim penceresi: telefonda alttan açılır, masaüstünde ortada (.sh-modal + .sh-hsheet).
 * Ana sayfa araması ve tekne listesi (yer, tarih, tekne tipi) kullanır. Odak pencereye girer,
 * Esc ve arka plana dokunma kapatır; sayfa arkada kaymaz.
 */
export default function PickerSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslations('common')
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true }) // odak pencereye girer; kapanınca açan alana döner
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return createPortal(
    <div className="sh-modal-overlay" onClick={onClose}>
      <div className="sh-modal sh-hsheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <header className="sh-hsheet-head">
          <h2>{title}</h2>
          <button ref={closeRef} type="button" className="sh-icon-btn" onClick={onClose} aria-label={t('close')}>
            <X size={20} />
          </button>
        </header>
        <div className="sh-modal-body sh-hb-sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
