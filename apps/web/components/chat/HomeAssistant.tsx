'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowRight, Compass, RotateCcw, Sailboat, Sparkles, Square } from 'lucide-react'
import { CHAT_LIMITS } from '@/lib/chat'
import ChatMarkdown, { safeHref } from './ChatMarkdown'
import { useAhoyChat, WHATSAPP_URL } from './useAhoyChat'

/**
 * Ana sayfadaki Ahoy Asistan: deneyimlerin altında, sayfanın içinde duran sohbet.
 * Görünüm keiki.studio'daki giriş çubuğundan esinlendi (2026-12-19): koyu kart,
 * kıvılcım simgesi, odakta yeşilden mora parıltı, yuvarlak gönder düğmesi ve
 * odaklanınca kendi kendine yazılan örnek sorular. Sorulan soru ve yanıtlar
 * çubuğun üstünde, kartın içinde açılır. Eski sağ alt düğme kaldırıldı.
 */

const IDLE_PLACEHOLDER = 'Nereye, kaç kişi, ne zaman? Ahoy Asistan’a sor…'
/** Dar ekranda tek satıra sığan yer tutucu. */
const IDLE_PLACEHOLDER_SHORT = 'Ahoy Asistan’a sor…'
const EXAMPLES = [
  '8 kişilik bir tekne arıyorum',
  'İstanbul’da gün batımı turu var mı?',
  'Rezervasyonum nasıl kesinleşiyor?',
  'Haftalık mavi tur için gulet öner',
  'İptal politikaları nasıl işliyor?',
]

/** Odaktayken örnek soruları harf harf yazıp silen yer tutucu. */
function useTypewriter(active: boolean): string {
  const [text, setText] = useState('')
  useEffect(() => {
    if (!active) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setText(EXAMPLES[0]!)
      return
    }
    let example = 0
    let length = 0
    let deleting = false
    let timer = 0
    const tick = () => {
      const target = EXAMPLES[example]!
      if (!deleting) {
        length += 1
        setText(target.slice(0, length))
        if (length >= target.length) {
          deleting = true
          timer = window.setTimeout(tick, 1800)
          return
        }
        timer = window.setTimeout(tick, 42)
      } else {
        length -= 1
        setText(target.slice(0, length))
        if (length <= 0) {
          deleting = false
          example = (example + 1) % EXAMPLES.length
          timer = window.setTimeout(tick, 350)
          return
        }
        timer = window.setTimeout(tick, 18)
      }
    }
    timer = window.setTimeout(tick, 250)
    return () => {
      window.clearTimeout(timer)
      setText('')
    }
  }, [active])
  return text
}

export default function HomeAssistant() {
  const chat = useAhoyChat()
  const { messages, input, setInput, busy, waiting } = chat
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const typed = useTypewriter(focused && input.length === 0)
  const started = messages.length > 0

  // Yanıt akarken konuşma alanı aşağıda kalsın (kullanıcı yukarı kaydırmadıysa).
  useEffect(() => {
    const log = logRef.current
    if (log && stickToBottom.current) log.scrollTop = log.scrollHeight
  }, [messages])

  const onScroll = () => {
    const log = logRef.current
    if (log) stickToBottom.current = log.scrollHeight - log.scrollTop - log.clientHeight < 80
  }

  // Yazdıkça büyüyen giriş alanı (en fazla ~4 satır). Boşken tek satır: uzun yer tutucu kutuyu büyütmesin.
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = ''
    if (!input) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`
  }, [input])

  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 640px)')
    const update = () => setNarrow(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const submit = () => {
    if (!chat.canSend) return
    const first = !started
    stickToBottom.current = true
    chat.send(input)
    // İlk soruda konuşma açılır: kart ekranda tam görünsün.
    if (first) window.requestAnimationFrame(() => cardRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  const placeholder = focused ? typed : narrow ? IDLE_PLACEHOLDER_SHORT : IDLE_PLACEHOLDER

  return (
    <div className="sh-ask-wrap">
      <div className="sh-container">
        <div className="sh-ask" ref={cardRef} onPointerDown={chat.arm}>
          <div className="sh-ask-head">
            <p className="sh-ask-kicker">
              <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
              Ahoy Asistan
            </p>
            <h2 className="sh-ask-title" id="sh-ask-title">
              Aklındaki tatili anlat,{' '}
              <br />
              sana uygun tekneyi birlikte bulalım.
            </h2>
            {!started && <p className="sh-ask-sub">Tekne ve deneyim önerir; rezervasyon, ödeme ve iptal sorularını yanıtlar.</p>}
          </div>

          {started && (
            <div className="sh-ask-convo">
              <div className="sh-ask-convo-bar">
                <span>Sohbet</span>
                <button type="button" className="sh-ask-reset" onClick={() => { chat.reset(); inputRef.current?.focus() }}>
                  <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
                  Yeni sohbet
                </button>
              </div>
              <div className="sh-ask-log" ref={logRef} onScroll={onScroll} aria-labelledby="sh-ask-title">
                {messages.map(m =>
                  m.role === 'user' ? (
                    <div key={m.id} className="sh-chat-row sh-chat-row--user">
                      <div className="sh-chat-bubble">{m.text}</div>
                    </div>
                  ) : (
                    <div key={m.id} className="sh-chat-row sh-chat-row--bot">
                      <div className="sh-chat-turn">
                        {(m.text || (!m.error && !m.notice && !m.cards?.length)) && (
                          <div className="sh-chat-bubble" aria-busy={m.streaming || undefined}>
                            {m.text ? (
                              <ChatMarkdown text={m.text} />
                            ) : (
                              <span className="sh-chat-typing">
                                {m.status ? <span className="sh-chat-status-text">{m.status}</span> : null}
                                <span className="sh-chat-dots" aria-label="Yanıt yazılıyor">
                                  <span />
                                  <span />
                                  <span />
                                </span>
                              </span>
                            )}
                          </div>
                        )}
                        {m.text && m.status && <p className="sh-chat-status">{m.status}</p>}
                        {m.cards && m.cards.length > 0 && (
                          <ul className="sh-chat-cards">
                            {m.cards
                              .filter(card => safeHref(card.url)?.kind === 'internal')
                              .map(card => (
                                <li key={`${card.kind}:${card.id}`}>
                                  <Link href={card.url} className="sh-chat-card">
                                    {card.image ? (
                                      // eslint-disable-next-line @next/next/no-img-element -- kaptan fotoğrafları farklı alan adlarından gelebilir
                                      <img className="sh-chat-card-img" src={card.image} alt="" loading="lazy" />
                                    ) : (
                                      <span className="sh-chat-card-img sh-chat-card-img--empty" aria-hidden="true">
                                        {card.kind === 'boat' ? <Sailboat size={26} strokeWidth={1.6} /> : <Compass size={26} strokeWidth={1.6} />}
                                      </span>
                                    )}
                                    <span className="sh-chat-card-body">
                                      <span className="sh-chat-card-title">{card.title}</span>
                                      {card.subtitle && <span className="sh-chat-card-sub">{card.subtitle}</span>}
                                      <span className="sh-chat-card-meta">
                                        {card.price && <span className="sh-chat-card-price">{card.price}</span>}
                                        {card.badges.map(b => (
                                          <span key={b} className="sh-chat-card-badge">
                                            {b}
                                          </span>
                                        ))}
                                      </span>
                                    </span>
                                  </Link>
                                </li>
                              ))}
                          </ul>
                        )}
                        {m.notice && <p className="sh-chat-notice">{m.notice}</p>}
                        {m.error && (
                          <div className="sh-chat-error" role="alert">
                            <p>{m.error}</p>
                            <div className="sh-chat-error-actions">
                              <button type="button" onClick={() => chat.retry(m.id)} disabled={busy}>
                                Tekrar dene
                              </button>
                              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                                WhatsApp destek
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}

          <p className="sh-chat-sr" aria-live="polite">
            {chat.announce}
          </p>

          <form className="sh-ask-bar" onSubmit={onSubmit}>
            <Sparkles className="sh-ask-spark" size={22} strokeWidth={1.8} aria-hidden="true" />
            <label htmlFor="sh-ask-input" className="sh-chat-sr">
              Ahoy Asistan’a sorunu yaz
            </label>
            <textarea
              id="sh-ask-input"
              ref={inputRef}
              className="sh-ask-input"
              rows={1}
              value={input}
              maxLength={CHAT_LIMITS.userChars}
              placeholder={placeholder}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              onFocus={() => {
                setFocused(true)
                chat.arm()
              }}
              onBlur={() => setFocused(false)}
              enterKeyHint="send"
            />
            {busy || waiting ? (
              <button type="button" className="sh-ask-send is-active" onClick={chat.stop} aria-label="Yanıtı durdur" title="Durdur">
                <Square size={15} strokeWidth={0} fill="currentColor" aria-hidden="true" />
              </button>
            ) : (
              <button type="submit" className={`sh-ask-send${chat.canSend ? ' is-active' : ''}`} disabled={!chat.canSend} aria-label="Gönder" title="Gönder">
                <ArrowRight size={22} strokeWidth={2.2} aria-hidden="true" />
              </button>
            )}
          </form>
          {input.length > CHAT_LIMITS.userChars - 300 && (
            <p className="sh-ask-counter">
              {input.length} / {CHAT_LIMITS.userChars}
            </p>
          )}
          {chat.turnstileWidget && <div className="sh-ask-check">{chat.turnstileWidget}</div>}
          <p className="sh-ask-legal">
            Yapay zekâ hata yapabilir; önemli bilgileri ilan sayfasından teyit et. Kart, şifre gibi bilgilerini paylaşma.{' '}
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              Canlı destek
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
