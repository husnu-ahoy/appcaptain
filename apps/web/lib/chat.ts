/**
 * Ahoy Asistan istemcisi: apps/api'deki /public/chat uçlarıyla konuşur.
 * Claude anahtarı yalnızca API'dedir; tarayıcı yalnızca sohbeti gönderir ve
 * yanıtı olay akışı (text/event-stream) olarak okur.
 */

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://appcaptain-api.vercel.app/api/v1'

export interface ChatCard {
  kind: 'boat' | 'experience'
  id: string
  url: string
  title: string
  subtitle: string | null
  price: string | null
  image: string | null
  badges: string[]
}

export type ChatStreamEvent =
  | { type: 'session'; token: string; expiresAt: number }
  | { type: 'status'; text: string }
  | { type: 'delta'; text: string }
  | { type: 'rewind'; text: string }
  | { type: 'cards'; cards: ChatCard[] }
  | { type: 'notice'; code: string; text: string }
  | { type: 'error'; code: string; message: string }
  | { type: 'done' }

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

/** Sunucunun kabul ettiği sınırlar (apps/api chat.controller.ts ile aynı). */
export const CHAT_LIMITS = {
  historyMessages: 30,
  userChars: 1500,
  assistantChars: 6000,
  totalChars: 40_000,
} as const

export class ChatRequestError extends Error {
  constructor(
    public status: number,
    public code: string | undefined,
    message: string,
    public retryAfter: number | null = null,
  ) {
    super(message)
    this.name = 'ChatRequestError'
  }
}

const STATUS_CACHE_KEY = 'ahoy-chat-status'
const STATUS_TTL_MS = 10 * 60 * 1000

/** Asistan açık mı? (ANTHROPIC_API_KEY API'de tanımlı mı.) Hata olursa kapalı sayılır. */
export async function fetchChatEnabled(): Promise<boolean> {
  try {
    const cached = JSON.parse(sessionStorage.getItem(STATUS_CACHE_KEY) ?? 'null') as { enabled: boolean; at: number } | null
    if (cached && Date.now() - cached.at < STATUS_TTL_MS) return cached.enabled
  } catch {
    /* bozuk önbellek: yeniden sor */
  }
  try {
    const res = await fetch(`${BASE}/public/chat/status`)
    if (!res.ok) return false
    const enabled = Boolean(((await res.json()) as { enabled?: unknown }).enabled)
    try {
      sessionStorage.setItem(STATUS_CACHE_KEY, JSON.stringify({ enabled, at: Date.now() }))
    } catch {
      /* gizli sekme vb. */
    }
    return enabled
  } catch {
    return false
  }
}

const SAFE_PAGE = /^\/[A-Za-z0-9\-._~%/]*$/

/**
 * Bir mesaj gönderir ve yanıt akışındaki her olayı `onEvent`e verir. Akış
 * başlamadan gelen hatalar (doğrulama, sınır, Turnstile) ChatRequestError olur.
 */
export async function streamChat(
  body: { messages: ChatTurn[]; session?: string; turnstileToken?: string; page?: string },
  onEvent: (event: ChatStreamEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const payload = { ...body, page: body.page && SAFE_PAGE.test(body.page) && body.page.length <= 200 ? body.page : undefined }
  const res = await fetch(`${BASE}/public/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(payload),
    signal,
  })

  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { message?: string; code?: string }
    const retryAfter = Number(res.headers.get('retry-after')) || null
    throw new ChatRequestError(res.status, data.code, data.message ?? 'Asistana şu an ulaşılamıyor.', retryAfter)
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    let boundary = buffer.indexOf('\n\n')
    while (boundary !== -1) {
      const chunk = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      boundary = buffer.indexOf('\n\n')
      const data = chunk
        .split('\n')
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trimStart())
        .join('\n')
      if (!data) continue // ": ping" gibi yorum satırları
      try {
        onEvent(JSON.parse(data) as ChatStreamEvent)
      } catch {
        /* bozuk olay: atla */
      }
    }
  }
}
