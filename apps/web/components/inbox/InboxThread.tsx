'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject } from 'react'
import { ArrowLeft, ArrowUp, Loader2, PanelRightClose, PanelRightOpen, ShieldAlert } from 'lucide-react'
import { asksForMoney, guestContactVisible, type GuestConversationDTO, type GuestMessageDTO } from '@ahoy/shared'
import { fetchConversation, sendConversationMessage } from '@/lib/api'
import { bookingStatus, formatRangeShort } from '@/lib/bookingDisplay'
import HostAvatar from '@/components/listing/HostAvatar'
import ConversationSafety, { BlockedNotice } from './ConversationSafety'
import LeakNote, { leakCodeOf, useLeakWarning } from './LeakNote'
import type { BoatInfo } from './InboxDetails'

const MAX_LEN = 2000
const GROUP_GAP_MS = 5 * 60_000

type Item =
  | { kind: 'day'; key: string; at: Date }
  | { kind: 'msg'; key: string; m: GuestMessageDTO; first: boolean; last: boolean }

/** "Bugün", "Dün" ya da günün tarihi. */
function dayLabel(d: Date, t: ReturnType<typeof useTranslations<'inbox'>>, locale: Locale): string {
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return t('today')
  if (d.toDateString() === yesterday.toDateString()) return t('yesterday')
  return d.toLocaleDateString(INTL_LOCALE[locale], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
  })
}

/** Gün ayraçları ve aynı kişiden art arda gelen mesaj grupları. */
function buildItems(messages: GuestMessageDTO[]): Item[] {
  const items: Item[] = []
  let lastDay = ''
  messages.forEach((m, i) => {
    const at = new Date(m.createdAt)
    const day = at.toDateString()
    if (day !== lastDay) {
      items.push({ kind: 'day', key: `d-${day}`, at })
      lastDay = day
    }
    const prev = messages[i - 1]
    const next = messages[i + 1]
    const joins = (a?: GuestMessageDTO, b?: GuestMessageDTO) =>
      !!a &&
      !!b &&
      a.senderType === b.senderType &&
      new Date(a.createdAt).toDateString() === new Date(b.createdAt).toDateString() &&
      Math.abs(new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) < GROUP_GAP_MS
    items.push({ kind: 'msg', key: m.id, m, first: !joins(prev, m), last: !joins(m, next) })
  })
  return items
}

interface Props {
  conversationId: string
  conversation: GuestConversationDTO | null
  boat: BoatInfo | null | undefined
  coverPhoto: string | null
  detailsOpen: boolean
  onToggleDetails: () => void
  onBack: () => void
  /** Mesaj gönderilince listeyi tazele. */
  onActivity: () => void
  /** Yeni mesaj geldiğinde gelen kutusu bu konuşmayı buradan yeniden yükler (hata fırlatır). */
  reloadRef: MutableRefObject<(() => Promise<void>) | null>
}

export default function InboxThread({
  conversationId,
  conversation,
  boat,
  coverPhoto,
  detailsOpen,
  onToggleDetails,
  onBack,
  onActivity,
  reloadRef,
}: Props) {
  const t = useTranslations('inbox')
  const leakT = useTranslations('leak')
  const bookingsT = useTranslations('bookings')
  const locale = useLocale()
  const [data, setData] = useState<{ conversation: GuestConversationDTO; messages: GuestMessageDTO[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  /** Konuşma ve mesajları. Hata fırlatır. */
  const fetchThread = useCallback(async () => {
    setData(await fetchConversation(conversationId))
    setError(null)
  }, [conversationId])

  const load = useCallback(async () => {
    try {
      await fetchThread()
    } catch (e) {
      // API'nin açıklaması Türkçedir; öteki dilde genel mesaj gösterilir.
      setError(locale === 'tr' && e instanceof Error && e.message !== 'AUTH' ? e.message : t('openError'))
    }
  }, [fetchThread, locale, t])

  useEffect(() => {
    void load()
  }, [load])

  // Yenilemeyi gelen kutusu yönetir (useInboxPulse): yeni mesaj gelince bu konuşmayı buradan tazeler.
  useEffect(() => {
    reloadRef.current = fetchThread
    return () => {
      if (reloadRef.current === fetchThread) reloadRef.current = null
    }
  }, [reloadRef, fetchThread])

  const messages = data?.messages
  const items = useMemo(() => buildItems(messages ?? []), [messages])

  // Yeni mesaj gelince en alta in.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages?.length])

  const resize = () => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }

  const send = async () => {
    const content = text.trim()
    if (!content || sending) return
    setSending(true)
    setSendError(null)
    try {
      const msg = await sendConversationMessage(conversationId, content)
      setText('')
      requestAnimationFrame(resize)
      // Bu arada konuşma yenilendiyse mesaj zaten listededir.
      setData(d => (d && !d.messages.some(m => m.id === msg.id) ? { ...d, messages: [...d.messages, msg] } : d))
      onActivity()
    } catch (e) {
      const leak = leakCodeOf(e)
      setSendError(leak ? leakT(leak) : locale === 'tr' && e instanceof Error && e.message !== 'AUTH' ? e.message : t('sendError'))
    } finally {
      setSending(false)
    }
  }

  const onSafetyChange = async () => {
    await fetchThread()
    onActivity()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Dokunmatik klavyede Enter yeni satırdır; masaüstünde gönderir (Shift+Enter yeni satır).
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    if (window.matchMedia('(pointer: coarse)').matches) return
    e.preventDefault()
    void send()
  }

  const conv = conversation ?? data?.conversation ?? null
  const blocked = data?.conversation.blockedByMe ?? conversation?.blockedByMe ?? false
  const ref = conv?.booking ?? null
  // Onaylanan rezervasyonda iletişim bilgileri zaten paylaşılmıştır; yalnız AhoyBoat dışına çıkma önerisi durdurulur.
  const leak = useLeakWarning(text, guestContactVisible(ref?.status))
  const status = ref ? bookingStatus(ref.status, bookingsT) : null
  const owner = boat?.owner ?? null
  const title = conv?.boat?.name ?? boat?.model.title ?? t('thread')
  const subtitle = [
    owner?.name ? t('captain', { name: owner.name }) : null,
    status && ref ? `${status.label} · ${formatRangeShort(ref.startDate, ref.endDate, locale)}` : t('beforeBooking'),
  ]
    .filter(Boolean)
    .join(' · ')
  const awaitingReply = !!messages && messages.length > 0 && messages.every(m => m.senderType !== 'CAPTAIN')
  // Kaptanın hesap numarası yazdığı ya da ödeme istediği mesajların altına uyarı düşer (yalnız onaydan sonra iletilirler).
  const moneyAsked = useMemo(() => new Set((messages ?? []).filter(m => m.senderType === 'CAPTAIN' && asksForMoney(m.content)).map(m => m.id)), [messages])

  return (
    <div className="sh-ibt">
      <header className="sh-ibt-head">
        <button type="button" className="sh-ib-icon sh-ibt-back" onClick={onBack} aria-label={t('back')}>
          <ArrowLeft size={20} />
        </button>
        <span className="sh-ibt-ava" aria-hidden="true">
          {owner ? (
            <HostAvatar name={owner.name ?? title} src={owner.avatarUrl} size={44} />
          ) : coverPhoto ? (
            <span className="sh-ibt-photo">
              <Image src={coverPhoto} alt="" fill sizes="44px" />
            </span>
          ) : (
            <HostAvatar name={title} src={null} size={44} />
          )}
        </span>
        <span className="sh-ibt-title">
          <b>{title}</b>
          <small>{subtitle}</small>
        </span>
        <button
          type="button"
          className={`sh-ibt-details${detailsOpen ? ' is-on' : ''}`}
          onClick={onToggleDetails}
          aria-pressed={detailsOpen}
          aria-label={t(detailsOpen ? 'hideDetails' : 'showDetails')}
        >
          {detailsOpen ? <PanelRightClose size={18} strokeWidth={1.8} aria-hidden="true" /> : <PanelRightOpen size={18} strokeWidth={1.8} aria-hidden="true" />}
          <span>{t('detailsButton')}</span>
        </button>
        <ConversationSafety conversationId={conversationId} blocked={blocked} onChanged={onSafetyChange} />
      </header>

      <div className="sh-ibt-scroll" ref={scrollRef}>
        <div className="sh-ibt-msgs" aria-live="polite">
          {error && !data && <p className="sh-ib-alert">{error}</p>}
          {!data && !error && (
            <p className="sh-ibt-loading">
              <Loader2 size={18} className="sh-auth-spin" aria-hidden="true" /> {t('loading')}
            </p>
          )}
          {data && data.messages.length === 0 && (
            <p className="sh-ibt-sys">{t('noMessages')}</p>
          )}
          {items.map(it => {
            if (it.kind === 'day') {
              return (
                <div key={it.key} className="sh-ibt-day">
                  <span>{dayLabel(it.at, t, locale)}</span>
                </div>
              )
            }
            const { m } = it
            if (m.senderType === 'SYSTEM') {
              return (
                <p key={it.key} className="sh-ibt-sys">
                  {m.content}
                </p>
              )
            }
            const mine = m.senderType === 'GUEST'
            return (
              <div key={it.key} className={`sh-ibt-msg ${mine ? 'is-me' : 'is-them'}${it.first ? ' is-first' : ''}${it.last ? ' is-last' : ''}`}>
                {!mine && <span className="sh-ibt-msg-ava">{it.first && <HostAvatar name={m.senderName} src={owner?.avatarUrl ?? null} size={32} />}</span>}
                <div className="sh-ibt-msg-body">
                  {!mine && it.first && <span className="sh-ibt-msg-name">{m.senderName}</span>}
                  <p className="sh-ibt-bubble">{m.content}</p>
                  {moneyAsked.has(m.id) && (
                    <p className="sh-ibt-caution">
                      <ShieldAlert size={16} strokeWidth={1.8} aria-hidden="true" />
                      <span>{leakT('moneyCaution')}</span>
                    </p>
                  )}
                  {it.last && <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString(INTL_LOCALE[locale], { hour: '2-digit', minute: '2-digit' })}</time>}
                </div>
              </div>
            )
          })}
          {awaitingReply && <p className="sh-ibt-sys">{t('awaiting')}</p>}
        </div>
      </div>

      {blocked ? (
        <BlockedNotice conversationId={conversationId} onChanged={onSafetyChange} />
      ) : (
        <form
          className="sh-ibt-compose"
          onSubmit={e => {
            e.preventDefault()
            void send()
          }}
        >
          {sendError && (
            <p className="sh-ib-alert" role="alert">
              {sendError}
            </p>
          )}
          {!sendError && <LeakNote code={leak} />}
          <div className="sh-ibt-box">
            <textarea
              ref={inputRef}
              value={text}
              onChange={e => {
                setText(e.target.value.slice(0, MAX_LEN))
                setSendError(null)
                resize()
              }}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder={t('write')}
              aria-label={t('write')}
            />
            <button type="submit" className="sh-ibt-send" disabled={!text.trim() || sending} aria-label={t('send')}>
              {sending ? <Loader2 size={18} className="sh-auth-spin" /> : <ArrowUp size={19} strokeWidth={2.4} />}
            </button>
          </div>
          {text.length > MAX_LEN - 200 && <small className="sh-ibt-count">{t('left', { count: MAX_LEN - text.length })}</small>}
        </form>
      )}
    </div>
  )
}
