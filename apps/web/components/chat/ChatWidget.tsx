'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { fetchChatEnabled } from '@/lib/chat'

/**
 * Sağ alttaki "Asistana sor" düğmesi. Asistan API'de açıksa (ANTHROPIC_API_KEY
 * tanımlı) görünür. Pencerenin kodu ilk açılışta yüklenir, böylece sohbeti hiç
 * açmayan ziyaretçinin sayfası ağırlaşmaz. Açıldıktan sonra pencere kapalıyken
 * de yerinde kalır: sayfalar arasında gezinirken sohbet kaybolmaz.
 */

const loadPanel = () => import('./ChatPanel')
const ChatPanel = dynamic(loadPanel, { ssr: false })

function ChatIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5c-4.97 0-9 3.36-9 7.5 0 2.08 1.02 3.96 2.67 5.32-.2 1.36-.86 2.62-1.84 3.6 2.02.06 3.86-.62 5.18-1.7.95.24 1.95.37 2.99.37 4.97 0 9-3.36 9-7.5S16.97 3.5 12 3.5Z"
        fill="currentColor"
      />
      <circle cx="8.2" cy="11" r="1.25" fill="#183D85" />
      <circle cx="12" cy="11" r="1.25" fill="#183D85" />
      <circle cx="15.8" cy="11" r="1.25" fill="#183D85" />
    </svg>
  )
}

export default function ChatWidget() {
  const [enabled, setEnabled] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    // Sayfanın kendi istekleri önce gitsin.
    const timer = window.setTimeout(() => {
      fetchChatEnabled().then(value => {
        if (!cancelled) setEnabled(value)
      })
    }, 1200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    document.getElementById('sh-chat-launcher')?.focus({ preventScroll: true })
  }, [])

  if (!enabled) return null

  return (
    <>
      {mounted && <ChatPanel open={open} onClose={close} />}
      <button
        id="sh-chat-launcher"
        type="button"
        className={`sh-chat-launcher${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-controls="sh-chat-panel"
        aria-label={open ? 'Ahoy Asistan’ı kapat' : 'Ahoy Asistan’a soru sor'}
        onPointerEnter={() => void loadPanel()}
        onFocus={() => void loadPanel()}
        onClick={() => {
          setMounted(true)
          setOpen(value => !value)
        }}
      >
        {open ? (
          <X size={22} strokeWidth={2.2} aria-hidden="true" />
        ) : (
          <>
            <ChatIcon />
            <span className="sh-chat-launcher-label">Asistana sor</span>
          </>
        )}
      </button>
    </>
  )
}
