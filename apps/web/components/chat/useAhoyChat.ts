'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTurnstile } from '@/components/sh/Turnstile'
import { CHAT_LIMITS, ChatRequestError, streamChat, type ChatCard, type ChatStreamEvent, type ChatTurn } from '@/lib/chat'

/**
 * Ahoy Asistan sohbet mantığı (görünümden bağımsız). Sohbet tarayıcıda
 * (sessionStorage) tutulur ve her mesajla API'ye gönderilir; API yanıtı parça
 * parça akıtır. İlk mesajda görünmez Turnstile doğrulaması yapılır, sonra oturum
 * anahtarı kullanılır. Turnstile betiği yalnızca `arm()` çağrıldıktan sonra
 * yüklenir: asistanı hiç kullanmayan ziyaretçinin sayfası ağırlaşmaz.
 */

export const WHATSAPP_URL = 'https://wa.me/908504339071'
/** Konuşmalar sayfa başına ayrı tutulur (ana sayfa, her tekne ilanı); oturum anahtarı ortaktır. */
const STORAGE_PREFIX = 'ahoy-chat-v2:'
const SESSION_KEY = 'ahoy-chat-session'
const MAX_STORED_MESSAGES = 60
/** Görünmez doğrulama bu sürede bitmezse kullanıcı bekletilmez: "Tekrar dene" gösterilir. */
const CHECK_TIMEOUT_MS = 30_000

export interface UiMessage {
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

function loadStored(page: string): Stored {
  let messages: UiMessage[] = []
  let session: Session | null = null
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_PREFIX + page) ?? 'null') as { messages?: UiMessage[] } | null
    if (raw && Array.isArray(raw.messages)) {
      messages = raw.messages
        .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
        .map(m => ({ ...m, streaming: false, status: null, error: null }))
    }
    session = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Session | null
  } catch {
    /* bozuk kayıt: temiz başla */
  }
  return { messages, session }
}

function saveStored(page: string, messages: UiMessage[], session: Session | null) {
  try {
    const keep = messages
      .filter(m => !m.streaming)
      .slice(-MAX_STORED_MESSAGES)
      .map(({ id, role, text, cards, notice, failed }) => ({ id, role, text, cards, notice, failed }))
    if (keep.length > 0) sessionStorage.setItem(STORAGE_PREFIX + page, JSON.stringify({ messages: keep }))
    else sessionStorage.removeItem(STORAGE_PREFIX + page)
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(SESSION_KEY)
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

export function useAhoyChat() {
  const pathname = usePathname() ?? '/'
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [session, setSession] = useState<Session | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [waitingCheck, setWaitingCheck] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')
  const [restored, setRestored] = useState(false)
  const [armed, setArmed] = useState(false)
  const [again, setAgain] = useState<{ userId: string; assistantId: string } | null>(null)

  const messagesRef = useRef<UiMessage[]>([])
  const sessionRef = useRef<Session | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  /** Kendiliğinden bir kez yeniden denenen yanıtlar (kopan bağlantı, eskimiş oturum). */
  const retriedRef = useRef(new Set<string>())

  const turnstile = useTurnstile('chat', { appearance: 'interaction-only' })
  const sessionValid = session !== null && session.expiresAt - 60_000 > Date.now()

  // --- kayıt -----------------------------------------------------------------
  useEffect(() => {
    const stored = loadStored(pathname)
    setMessages(stored.messages)
    setSession(stored.session)
    setRestored(true)
  }, [pathname])

  useEffect(() => {
    messagesRef.current = messages
    sessionRef.current = session
    if (restored) saveStored(pathname, messages, session)
  }, [messages, session, restored, pathname])

  useEffect(() => () => abortRef.current?.abort(), [])

  const patch = useCallback((id: string, change: Partial<UiMessage> | ((m: UiMessage) => Partial<UiMessage>)) => {
    setMessages(list => list.map(m => (m.id === id ? { ...m, ...(typeof change === 'function' ? change(m) : change) } : m)))
  }, [])

  /** Kullanıcı asistana yöneldi (odak, dokunma): güvenlik doğrulamasını arka planda başlat. */
  const arm = useCallback(() => setArmed(true), [])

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

      // Bu turun durumu burada da tutulur: React'in durum güncellemeleri akış
      // sırasında henüz işlenmemiş olabilir.
      let answer = ''
      let notice = ''
      let finished = false
      let gotCards = false
      let resend: 'now' | 'check' | null = null
      const canResend = () => !answer && !gotCards && !controller.signal.aborted && !retriedRef.current.has(assistantId)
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
            gotCards = true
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
            // Yanıtsız biten akış boş balon bırakmasın.
            if (!answer.trim() && !notice) {
              patch(assistantId, { streaming: false, status: null, error: 'Yanıt gelmedi. Tekrar dener misin?' })
              patch(userId, { failed: true })
            } else patch(assistantId, { streaming: false, status: null })
            break
        }
      }

      try {
        await streamChat({ messages: history, session: useSession ? current!.token : undefined, turnstileToken, page: pathname }, onEvent, controller.signal)
        if (!finished && canResend()) {
          resend = 'now'
        } else if (!finished) {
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
        } else if (err instanceof ChatRequestError && err.code?.startsWith('TURNSTILE_') && (useSession || turnstileToken) && canResend()) {
          // Oturum ya da tek kullanımlık doğrulama eskimiş: yenisini alıp kendimiz gönderiyoruz.
          resend = 'check'
        } else if (!(err instanceof ChatRequestError && err.status < 500) && canResend()) {
          resend = 'now'
        } else {
          let message = 'Bağlantı kurulamadı. İnternet bağlantını kontrol edip tekrar dene.'
          if (err instanceof ChatRequestError) {
            if (err.code === 'TURNSTILE_REQUIRED' || err.code === 'TURNSTILE_FAILED') {
              setSession(null)
              message = 'Güvenlik doğrulaması tamamlanamadı. Tekrar dener misin?'
            } else if (err.code === 'CHAT_DISABLED') {
              message = 'Asistan şu an kapalı. Sorunu WhatsApp destek hattımıza yazabilirsin.'
            } else if (err.status >= 500 && !err.code) {
              message = 'Asistan şu an yanıt veremiyor. Biraz sonra tekrar dene ya da WhatsApp destek hattımıza yaz.'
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
        if (resend) {
          retriedRef.current.add(assistantId)
          if (resend === 'check') {
            sessionRef.current = null
            setSession(null)
          }
          if (!turnstileToken) turnstile.reset()
        }
        setBusy(false)
        if (resend === 'check' || (resend === 'now' && turnstileToken && !sessionRef.current)) {
          setArmed(true)
          patch(assistantId, { status: 'Güvenlik doğrulaması yapılıyor…' })
          setWaitingCheck(userId)
        } else if (resend) {
          patch(assistantId, { status: 'Yeniden deneniyor…' })
          setAgain({ userId, assistantId })
        }
        const spoken = answer || notice
        if (spoken) setAnnounce(`AhoyBoat Asistan yanıtladı: ${spoken.slice(0, 400)}`)
      }
    },
    [patch, pathname, turnstile],
  )

  // Kopan bağlantı: kısa bir aradan sonra aynı soru bir kez daha gönderilir.
  useEffect(() => {
    if (!again) return
    const timer = setTimeout(() => {
      setAgain(null)
      void run(again.userId, again.assistantId)
    }, 800)
    return () => clearTimeout(timer)
  }, [again, run])

  const start = useCallback(
    (userId: string, assistantId: string) => {
      const current = sessionRef.current
      const useSession = current !== null && current.expiresAt - 60_000 > Date.now()
      if (!useSession && !turnstile.ready) {
        // Görünmez doğrulama henüz bitmedi (ya da tıklama istiyor): bitince gönderilir.
        setArmed(true)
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

  // Doğrulama hiç bitmezse (yavaş ağ, engellenen betik) soru sonsuza dek beklemesin.
  useEffect(() => {
    if (!waitingCheck) return
    const timer = setTimeout(() => {
      const index = messagesRef.current.findIndex(m => m.id === waitingCheck)
      const assistant = messagesRef.current[index + 1]
      setWaitingCheck(null)
      if (assistant?.role === 'assistant') patch(assistant.id, { error: 'Güvenlik doğrulaması tamamlanamadı. Tekrar dener misin?', streaming: false, status: null })
      patch(waitingCheck, { failed: true })
    }, CHECK_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [waitingCheck, patch])

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim().slice(0, CHAT_LIMITS.userChars)
      if (!text || busy || waitingCheck || again) return
      const userId = newId()
      const assistantId = newId()
      // Gönderim sırasında akan bir yanıt yok; liste doğrudan ref'ten kurulabilir.
      const next: UiMessage[] = [...messagesRef.current, { id: userId, role: 'user', text }, { id: assistantId, role: 'assistant', text: '', streaming: true }]
      messagesRef.current = next
      setMessages(next)
      setInput('')
      start(userId, assistantId)
    },
    [busy, waitingCheck, again, start],
  )

  const retry = useCallback(
    (assistantId: string) => {
      if (busy || waitingCheck || again) return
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
    [busy, waitingCheck, again, start],
  )

  const stop = useCallback(() => {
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
  }, [waitingCheck])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    setAgain(null)
    setWaitingCheck(null)
    messagesRef.current = []
    setMessages([])
    setInput('')
    setAnnounce('')
  }, [])

  return {
    messages,
    input,
    setInput,
    busy,
    waiting: waitingCheck !== null,
    announce,
    arm,
    /** Güvenlik doğrulaması öğesi: yalnızca kullanıcı asistana yöneldikten sonra ve oturum yokken. */
    turnstileWidget: armed && !sessionValid ? turnstile.widget : null,
    canSend: input.trim().length > 0 && !busy && waitingCheck === null && again === null,
    send,
    retry,
    stop,
    reset,
  }
}
