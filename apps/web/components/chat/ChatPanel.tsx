'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp, Compass, RotateCcw, Sailboat, Square, X } from 'lucide-react'
import { useTurnstile } from '@/components/sh/Turnstile'
import { CHAT_LIMITS, ChatRequestError, streamChat, type ChatCard, type ChatStreamEvent, type ChatTurn } from '@/lib/chat'
import ChatMarkdown, { safeHref } from './ChatMarkdown'

/**
 * Ahoy Asistan sohbet penceresi. Sohbet tarayıcıda (sessionStorage) tutulur ve
 * her mesajla API'ye gönderilir; API yanıtı parça parça akıtır. İlk mesajda
 * görünmez Turnstile doğrulaması yapılır, sonra oturum anahtarı kullanılır.
 */

const WHATSAPP_URL = 'https://wa.me/908504339071'
const STORAGE_KEY = 'ahoy-chat-v1'
const MAX_STORED_MESSAGES = 60

interface UiMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  cards?: ChatCard[]
  notice?: string
  /** Kullanıcı mesajının yanıtı alınamadı: sonraki sorularda geçmişe girmez. */
  failed?: boolean
  // --- yalnızca ekranda (saklanmaz) ---
  streaming?: boolean
  status?: string | null
  error?: string | null
}

interface Session {
  token: string
  expiresAt: number
}

interface Stored {
  messages: UiMessage[]
  session: Session | null
}

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

function loadStored(): Stored {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Stored | null
    if (raw && Array.isArray(raw.messages)) {
      const messages = raw.messages
        .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
        .map(m => ({ ...m, streaming: false, status: null, error: null }))
      return { messages, session: raw.session ?? null }
    }
  } catch {
    /* bozuk kayıt: temiz başla */
  }
  return { messages: [], session: null }
}

function saveStored(messages: UiMessage[], session: Session | null) {
  try {
    const keep = messages
      .filter(m => !m.streaming)
      .slice(-MAX_STORED_MESSAGES)
      .map(({ id, role, text, cards, notice, failed }) => ({ id, role, text, cards, notice, failed }))
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages: keep, session }))
  } catch {
    /* gizli sekme, dolu depolama: sohbet yine çalışır */
  }
}

/** API'ye gidecek geçmiş: yanıtı alınmış soru-cevap çiftleri ve yeni soru. */
function historyFor(messages: UiMessage[], userId: string): ChatTurn[] {
  const turns: ChatTurn[] = []
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i]!
    if (message.id === userId) {
      turns.push({ role: 'user', content: message.text })
      break
    }
    if (message.role !== 'user') continue
    const reply = messages[i + 1]
    if (reply?.role === 'assistant') i++
    const replyText = reply?.role === 'assistant' ? reply.text.trim() || reply.notice || '' : ''
    if (!message.failed && replyText) {
      turns.push({ role: 'user', content: message.text }, { role: 'assistant', content: replyText.slice(0, CHAT_LIMITS.assistantChars) })
    }
  }
  const total = () => turns.reduce((sum, t) => sum + t.content.length, 0)
  while (turns.length > 1 && (turns.length > CHAT_LIMITS.historyMessages || total() > CHAT_LIMITS.totalChars)) turns.splice(0, 2)
  return turns
}

function suggestionsFor(path: string): string[] {
  if (path.startsWith('/listing/')) {
    return ['Bu teknenin iptal koşulları neler?', 'Fiyata neler dahil?', 'Bu tekne önümüzdeki hafta sonu müsait mi?', 'Ödemeyi ne zaman yaparım?']
  }
  if (path.startsWith('/deneyimler/')) {
    return ['Bu turda neler dahil?', 'Buluşma noktası ve saati ne?', 'Nasıl talep gönderirim?', 'İptal edersem ne olur?']
  }
  if (path.startsWith('/partner')) {
    return ['Teknemi nasıl listelerim?', 'İlan için hangi belgeler gerekiyor?', 'Fiyatları kim belirliyor?', 'Rezervasyon talepleri bana nasıl ulaşır?']
  }
  return ['Rezervasyonum nasıl kesinleşiyor?', 'Ödeme ne zaman alınıyor?', 'Hangi bölgelerde tekne var?', '8 kişilik bir tekne arıyorum', 'İptal politikaları nasıl işliyor?', 'Cashback nasıl çalışıyor?']
}

function useIsMobile() {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 640px)')
    const update = () => setMobile(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return mobile
}

export default function ChatPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname() ?? '/'
  const mobile = useIsMobile()
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [session, setSession] = useState<Session | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [waitingCheck, setWaitingCheck] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')
  const [restored, setRestored] = useState(false)

  const messagesRef = useRef<UiMessage[]>([])
  const sessionRef = useRef<Session | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottom = useRef(true)

  const turnstile = useTurnstile('chat', { appearance: 'interaction-only' })
  const sessionValid = session !== null && session.expiresAt - 60_000 > Date.now()

  // --- kayıt -----------------------------------------------------------------
  useEffect(() => {
    const stored = loadStored()
    setMessages(stored.messages)
    setSession(stored.session)
    setRestored(true)
  }, [])

  useEffect(() => {
    messagesRef.current = messages
    sessionRef.current = session
    if (restored) saveStored(messages, session)
  }, [messages, session, restored])

  const patch = useCallback((id: string, change: Partial<UiMessage> | ((m: UiMessage) => Partial<UiMessage>)) => {
    setMessages(list => list.map(m => (m.id === id ? { ...m, ...(typeof change === 'function' ? change(m) : change) } : m)))
  }, [])

  // --- kaydırma, odak, klavye -------------------------------------------------
  useEffect(() => {
    const log = logRef.current
    if (log && stickToBottom.current) log.scrollTop = log.scrollHeight
  }, [messages, open])

  const onScroll = () => {
    const log = logRef.current
    if (log) stickToBottom.current = log.scrollHeight - log.scrollTop - log.clientHeight < 80
  }

  useEffect(() => {
    if (!open) return
    if (window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus()
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Telefonda pencere tam ekrandır: arkadaki sayfa kaymasın, klavye açılınca giriş alanı görünsün.
  useEffect(() => {
    if (!open || !mobile) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const viewport = window.visualViewport
    const panel = document.getElementById('sh-chat-panel')
    const fit = () => {
      if (!panel || !viewport) return
      panel.style.setProperty('--sh-chat-vh', `${viewport.height}px`)
      panel.style.setProperty('--sh-chat-top', `${viewport.offsetTop}px`)
    }
    fit()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    return () => {
      document.body.style.overflow = previous
      viewport?.removeEventListener('resize', fit)
      viewport?.removeEventListener('scroll', fit)
    }
  }, [open, mobile])

  useEffect(() => () => abortRef.current?.abort(), [])

  const closeOnMobile = useCallback(() => {
    if (window.matchMedia('(max-width: 640px)').matches) onClose()
  }, [onClose])

  // --- gönderme ---------------------------------------------------------------
  const run = useCallback(
    async (userId: string, assistantId: string) => {
      const history = historyFor(messagesRef.current, userId)
      const current = sessionRef.current
      const useSession = current !== null && current.expiresAt - 60_000 > Date.now()
      const turnstileToken = useSession ? undefined : turnstile.token ?? undefined
      const controller = new AbortController()
      abortRef.current = controller
      setBusy(true)
      stickToBottom.current = true

      // Bu turun durumu burada da tutulur: React'in durum güncellemeleri akış
      // sırasında henüz işlenmemiş olabilir.
      let answer = ''
      let notice = ''
      let finished = false
      const onEvent = (event: ChatStreamEvent) => {
        switch (event.type) {
          case 'session':
            setSession({ token: event.token, expiresAt: event.expiresAt })
            break
          case 'status':
            patch(assistantId, { status: event.text })
            break
          case 'delta':
            answer += event.text
            patch(assistantId, { text: answer, status: null })
            break
          case 'rewind':
            answer = event.text
            patch(assistantId, { text: answer })
            break
          case 'cards':
            patch(assistantId, m => ({ cards: [...(m.cards ?? []), ...event.cards], status: null }))
            break
          case 'notice':
            notice = event.text
            patch(assistantId, { notice, status: null })
            break
          case 'error':
            finished = true
            patch(assistantId, { error: event.message, status: null, streaming: false })
            patch(userId, { failed: true })
            break
          case 'done':
            finished = true
            patch(assistantId, { streaming: false, status: null })
            break
        }
      }

      try {
        await streamChat({ messages: history, session: useSession ? current!.token : undefined, turnstileToken, page: pathname }, onEvent, controller.signal)
        if (!finished) {
          // Bağlantı "done" gelmeden kapandı.
          patch(assistantId, answer ? { streaming: false, status: null } : { streaming: false, status: null, error: 'Yanıt yarıda kesildi. Tekrar dener misin?' })
          if (!answer) patch(userId, { failed: true })
        }
      } catch (err) {
        if (controller.signal.aborted) {
          if (answer) {
            patch(assistantId, { streaming: false, status: null, notice: notice || 'Yanıt durduruldu.' })
          } else {
            // Hiç yanıt gelmeden durduruldu: soruyu geri ver, düzenleyip yeniden gönderebilsin.
            const asked = messagesRef.current.find(m => m.id === userId)?.text ?? ''
            setMessages(list => list.filter(m => m.id !== assistantId && m.id !== userId))
            setInput(previous => previous || asked)
          }
        } else {
          let message = 'Bağlantı kurulamadı. İnternet bağlantını kontrol edip tekrar dene.'
          if (err instanceof ChatRequestError) {
            if (err.code === 'TURNSTILE_REQUIRED' || err.code === 'TURNSTILE_FAILED') {
              setSession(null)
              message = 'Güvenlik doğrulaması tamamlanamadı. Tekrar dener misin?'
            } else if (err.code === 'CHAT_DISABLED') {
              message = 'Asistan şu an kapalı. Sorunu WhatsApp destek hattımıza yazabilirsin.'
            } else {
              message = err.message
            }
          }
          patch(assistantId, { error: message, streaming: false, status: null })
          patch(userId, { failed: true })
        }
      } finally {
        // Turnstile anahtarı tek kullanımlıktır; harcandıysa yenisini al.
        if (turnstileToken) turnstile.reset()
        abortRef.current = null
        setBusy(false)
        const spoken = answer || notice
        if (spoken) setAnnounce(`Ahoy Asistan yanıtladı: ${spoken.slice(0, 400)}`)
      }
    },
    [patch, pathname, turnstile],
  )

  const start = useCallback(
    (userId: string, assistantId: string) => {
      const current = sessionRef.current
      const useSession = current !== null && current.expiresAt - 60_000 > Date.now()
      if (!useSession && !turnstile.ready) {
        // Görünmez doğrulama henüz bitmedi (ya da tıklama istiyor): bitince gönderilir.
        turnstile.check()
        setWaitingCheck(userId)
        patch(assistantId, { status: 'Güvenlik doğrulaması yapılıyor…' })
        return
      }
      void run(userId, assistantId)
    },
    [patch, run, turnstile],
  )

  useEffect(() => {
    if (!waitingCheck || !turnstile.ready) return
    const userIndex = messagesRef.current.findIndex(m => m.id === waitingCheck)
    const assistant = messagesRef.current[userIndex + 1]
    setWaitingCheck(null)
    if (userIndex !== -1 && assistant?.role === 'assistant') void run(waitingCheck, assistant.id)
  }, [waitingCheck, turnstile.ready, run])

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim().slice(0, CHAT_LIMITS.userChars)
      if (!text || busy || waitingCheck) return
      const userId = newId()
      const assistantId = newId()
      // Gönderim sırasında akan bir yanıt yok; liste doğrudan ref'ten kurulabilir.
      const next: UiMessage[] = [...messagesRef.current, { id: userId, role: 'user', text }, { id: assistantId, role: 'assistant', text: '', streaming: true }]
      messagesRef.current = next
      setMessages(next)
      setInput('')
      start(userId, assistantId)
    },
    [busy, waitingCheck, start],
  )

  const retry = useCallback(
    (assistantId: string) => {
      if (busy || waitingCheck) return
      const index = messagesRef.current.findIndex(m => m.id === assistantId)
      const user = messagesRef.current[index - 1]
      if (index < 1 || user?.role !== 'user') return
      const freshId = newId()
      const next = messagesRef.current.flatMap(m =>
        m.id === assistantId ? [{ id: freshId, role: 'assistant' as const, text: '', streaming: true }] : m.id === user.id ? [{ ...m, failed: false }] : [m],
      )
      messagesRef.current = next
      setMessages(next)
      start(user.id, freshId)
    },
    [busy, waitingCheck, start],
  )

  const stop = () => {
    if (waitingCheck) {
      // Doğrulama beklenirken vazgeçildi: soruyu giriş alanına geri koy.
      const index = messagesRef.current.findIndex(m => m.id === waitingCheck)
      const asked = messagesRef.current[index]?.text ?? ''
      const next = messagesRef.current.filter((_, i) => i !== index && i !== index + 1)
      messagesRef.current = next
      setMessages(next)
      setWaitingCheck(null)
      setInput(previous => previous || asked)
      return
    }
    abortRef.current?.abort()
  }

  const reset = () => {
    abortRef.current?.abort()
    setWaitingCheck(null)
    messagesRef.current = []
    setMessages([])
    setInput('')
    setAnnounce('')
    inputRef.current?.focus()
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    send(input)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send(input)
    }
  }

  // Yazdıkça büyüyen giriş alanı (en fazla ~5 satır).
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`
  }, [input])

  const suggestions = useMemo(() => suggestionsFor(pathname), [pathname])
  const empty = messages.length === 0
  const canSend = input.trim().length > 0 && !busy && !waitingCheck

  return (
    <section id="sh-chat-panel" className="sh-chat-panel" role="dialog" aria-modal={mobile} aria-labelledby="sh-chat-title" hidden={!open}>
      <header className="sh-chat-head">
        <span className="sh-chat-avatar" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="40" height="40">
            <rect width="64" height="64" rx="15" fill="#183D85" />
            <text x="31" y="41" textAnchor="middle" fontFamily="Manrope, system-ui, sans-serif" fontSize="40" fontWeight="800" letterSpacing="-2" fill="#fff">
              a
            </text>
            <path d="M15 50c4-3 8-3 12 0s8 3 12 0 8-3 12 0" fill="none" stroke="#7CCBEA" strokeWidth="3.2" strokeLinecap="round" />
          </svg>
        </span>
        <div className="sh-chat-head-text">
          <h2 id="sh-chat-title" className="sh-chat-title">
            Ahoy Asistan
          </h2>
          <p className="sh-chat-sub">Yapay zekâ destekli asistan</p>
        </div>
        {!empty && (
          <button type="button" className="sh-chat-icon-btn" onClick={reset} aria-label="Yeni sohbet başlat" title="Yeni sohbet">
            <RotateCcw size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="sh-chat-icon-btn" onClick={onClose} aria-label="Sohbeti kapat" title="Kapat">
          <X size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className="sh-chat-log" ref={logRef} onScroll={onScroll}>
        <div className="sh-chat-row sh-chat-row--bot">
          <div className="sh-chat-bubble">
            <p>
              Merhaba! Ben <strong>Ahoy Asistan</strong>. Tekne kiralama, deneyimler, rezervasyon, ödeme ya da iptal hakkındaki sorularını yanıtlarım;
              sana uygun tekneleri de bulabilirim.
            </p>
          </div>
        </div>

        {empty && (
          <div className="sh-chat-suggest" aria-label="Örnek sorular">
            {suggestions.map(s => (
              <button key={s} type="button" className="sh-chat-chip" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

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
                      <ChatMarkdown text={m.text} onNavigate={closeOnMobile} />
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
                    {m.cards.filter(card => safeHref(card.url)?.kind === 'internal').map(card => (
                      <li key={`${card.kind}:${card.id}`}>
                        <Link href={card.url} className="sh-chat-card" onClick={closeOnMobile}>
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
                      <button type="button" onClick={() => retry(m.id)} disabled={busy}>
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

      <p className="sh-chat-sr" aria-live="polite">
        {announce}
      </p>

      <footer className="sh-chat-foot">
        {!sessionValid && turnstile.widget}
        <form className="sh-chat-form" onSubmit={onSubmit}>
          <label htmlFor="sh-chat-input" className="sh-chat-sr">
            Sorunu yaz
          </label>
          <textarea
            id="sh-chat-input"
            ref={inputRef}
            className="sh-chat-input"
            rows={1}
            value={input}
            maxLength={CHAT_LIMITS.userChars}
            placeholder="Sorunu yaz…"
            onChange={e => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            enterKeyHint="send"
          />
          {busy || waitingCheck ? (
            <button type="button" className="sh-chat-send" onClick={stop} aria-label="Yanıtı durdur" title="Durdur">
              <Square size={14} strokeWidth={0} fill="currentColor" aria-hidden="true" />
            </button>
          ) : (
            <button type="submit" className="sh-chat-send" disabled={!canSend} aria-label="Gönder" title="Gönder">
              <ArrowUp size={18} strokeWidth={2.4} aria-hidden="true" />
            </button>
          )}
        </form>
        {input.length > CHAT_LIMITS.userChars - 300 && (
          <p className="sh-chat-counter">
            {input.length} / {CHAT_LIMITS.userChars}
          </p>
        )}
        <p className="sh-chat-legal">
          Yapay zekâ hata yapabilir; önemli bilgileri ilan sayfasından teyit et. Kart, şifre gibi bilgilerini paylaşma.{' '}
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
            Canlı destek
          </a>
        </p>
      </footer>
    </section>
  )
}
