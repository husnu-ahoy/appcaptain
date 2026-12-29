'use client'

import Image from 'next/image'
import Link from '@/i18n/Link'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarCheck,
  Check,
  ChevronDown,
  CreditCard,
  Gift,
  Loader2,
  Minus,
  Plus,
  Sailboat,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  blockedLeak,
  istanbulBookableOffers,
  istanbulOfferContent,
  isIstanbulBoat,
  readIstanbulProfile,
  offerCost,
  offerPeople,
  slugifyDestination,
  tourHours,
  type IstanbulOffer,
  type IstanbulOfferKind,
  type SerializedBoatDTO,
} from '@ahoy/shared'
import AuthModal from '@/components/auth/AuthModal'
import EmailCodeDialog from '@/components/checkout/EmailCodeDialog'
import HostAvatar from '@/components/listing/HostAvatar'
import TripPickerModal, { tripIsComplete, type TripValue } from '@/components/listing/TripPickerModal'
import { buildRules, type HouseRule } from '@/components/listing/listingRules'
import DolphinMascot from '@/components/sh/DolphinMascot'
import PhoneInput from '@/components/sh/PhoneInput'
import { useTurnstile } from '@/components/sh/Turnstile'
import { ApiError, fetchAvailability, sendBookingEmailCode, submitBooking, type BlockedRange, type PublicBoatDetail } from '@/lib/api'
import { boatView } from '@/lib/boatView'
import { checkoutHref, depositRatio, durationLabel, estimatePrice, fitTimes, hourPricesOf, hourRulesOf, hoursAreValid, parseCheckoutParams } from '@/lib/bookingPrice'
import { boatTypeLabel, formatDayMonth, formatLongDate, formatMoney, listingModelLabel, offerName, toISODate } from '@/lib/boatFormat'
import { paymentNote } from '@/lib/captainNote'
import LeakNote, { leakCodeOf, useLeakWarning } from '@/components/inbox/LeakNote'
import { listingPathOfDetail } from '@/lib/listingUrl'
import { countryName, internationalPhone, phoneFromStored } from '@/lib/phone'
import { toRentalType } from '@/lib/pricing'
import { supabase } from '@/lib/supabase'

type PayMethod = 'card' | 'transfer'
type PayWhen = 'full' | 'split'

/** Adları ve açıklamaları dil dosyasında (checkout.pay). */
const PAY_OPTIONS: { key: PayMethod; icon: typeof CreditCard }[] = [
  { key: 'card', icon: CreditCard },
  { key: 'transfer', icon: Building2 },
]

/** Üstte numaralı çizgi, adım başına tek ekran, özet hep sağda. Ekstrası olmayan teknede ilk adım yoktur. */
type Step = 'extras' | 'info' | 'pay'
const OFFER_GROUPS: IstanbulOfferKind[] = ['menus', 'packages', 'extras']

type CheckoutText = ReturnType<typeof useTranslations<'checkout'>>

/** API'nin hata kodu → dil dosyasındaki açıklama (checkout.errors). */
const API_ERRORS = {
  CONFLICT: 'taken',
  TOO_MANY_OPEN_REQUESTS: 'openRequests',
  OVER_CAPACITY: 'capacity',
  RENTAL_TYPE_NOT_OFFERED: 'rentalType',
  RATE_LIMITED: 'rateLimit',
  MAIL_FAILED: 'mail',
} as const

/** Doğrulanan adres bu sekmede hatırlanır: başka bir tekneye talep gönderirken kod yeniden istenmez. */
const PROOF_KEY = 'ahoy_booking_email'
const emailKey = (email: string) => email.trim().toLowerCase()
function savedProof(email: string): string | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PROOF_KEY) ?? 'null') as { email: string; proof: string } | null
    return saved?.email === emailKey(email) ? saved.proof : null
  } catch {
    return null
  }
}
function saveProof(email: string, proof: string | null) {
  try {
    if (proof) sessionStorage.setItem(PROOF_KEY, JSON.stringify({ email: emailKey(email), proof }))
    else sessionStorage.removeItem(PROOF_KEY)
  } catch {
    /* saklama kapalı: kod bir sonraki talepte yeniden istenir */
  }
}

interface Props {
  boat: SerializedBoatDTO & Pick<PublicBoatDetail, 'offerTexts'>
  search: Record<string, string | undefined>
}

export default function CheckoutClient({ boat, search }: Props) {
  const t = useTranslations('checkout')
  const phoneT = useTranslations('phone')
  const boatT = useTranslations('boat')
  const offersT = useTranslations('offers')
  const locale = useLocale()
  const model = useMemo(() => boatView(boat, boatT), [boat, boatT])
  const initial = useMemo(() => parseCheckoutParams(search), [search])

  const prices = boat.pricing.filter(p => p.price > 0)
  const price = prices.find(p => p.listingModelKey === initial.model) ?? prices[0] ?? null
  const hourly = price?.listingModelKey === 'hourly'
  const capRaw = Number(boat.features.find(f => f.key === 'capacity')?.value ?? 8)
  const maxGuests = Number.isFinite(capRaw) && capRaw > 0 ? capRaw : 8

  // İstanbul ilanı: misafir menü / paket / ekstraları burada seçer; ödeme şekli kaptanın seçtiğidir.
  const rulesMap = boat.structuredRules as Record<string, unknown> | null
  const istanbul = isIstanbulBoat(rulesMap)
  const hours = useMemo(() => (hourly ? hourRulesOf(rulesMap) : null), [hourly, rulesMap])
  const offers = useMemo(() => (istanbul ? istanbulBookableOffers(readIstanbulProfile(rulesMap)) : []), [istanbul, rulesMap])

  const steps: Step[] = offers.length > 0 ? ['extras', 'info', 'pay'] : ['info', 'pay']
  const last = steps.length

  const [trip, setTrip] = useState<TripValue>({
    range: { start: initial.start, end: hourly ? initial.start : initial.end },
    guests: Math.min(initial.guests, maxGuests),
    // Adresteki saat kurala uymuyorsa (ör. en kısa turdan kısa) boş bırakılır; seçici açılır.
    ...(!hours || hoursAreValid(hours, initial.startTime, initial.endTime)
      ? { startTime: initial.startTime, endTime: initial.endTime }
      : { startTime: null, endTime: null }),
  })
  const [step, setStep] = useState(1)
  const [reached, setReached] = useState(1)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [breakdownOpen, setBreakdownOpen] = useState(false)
  const closeBreakdown = useCallback(() => setBreakdownOpen(false), [])
  const [blocked, setBlocked] = useState<BlockedRange[]>([])
  const [form, setForm] = useState({ name: '', email: '', phone: phoneFromStored(''), message: '' })
  const [payWhen, setPayWhen] = useState<PayWhen>('full')
  const [pay, setPay] = useState<PayMethod>('card')
  const [agree, setAgree] = useState(false)
  /** Seçilen menü, paket ve ekstralar → kaç kişilik (kişi başı fiyatlılarda); null herkes demektir. */
  const [picked, setPicked] = useState<Record<string, number | null>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState('')
  const leakT = useTranslations('leak')
  const [submitting, setSubmitting] = useState(false)
  /** Gönderilen talebin kendi sayfası; gönderilene kadar null. */
  const [sent, setSent] = useState<string | null>(null)
  const done = sent !== null
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const closeAuth = useCallback(() => setAuthOpen(false), [])
  // Rezervasyon talebi girişsiz gönderilir; API'de TURNSTILE_SECRET_KEY varsa anahtarsız talep reddedilir.
  const captcha = useTurnstile('booking')
  /** Kod penceresi: açıkken gönderilen kodun kaydı. `proof` gelince talep kendiliğinden gönderilir. */
  const [codeTicket, setCodeTicket] = useState<string | null>(null)
  const [codeError, setCodeError] = useState('')
  const [proof, setProof] = useState<string | null>(null)

  const ready = tripIsComplete(trip, hours, blocked)

  useEffect(() => {
    fetchAvailability(boat.id)
      .catch((): BlockedRange[] => [])
      .then(ranges => {
        setBlocked(ranges)
        const fitting = fitTimes(trip, hours, ranges)
        setTrip(fitting)
        if (!tripIsComplete(fitting, hours, ranges)) setPickerOpen(true)
      })
    // yalnızca ilk açılışta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boat.id])

  // Giriş yapmış müşterinin bilgilerini doldur; oturum değişirse güncelle.
  useEffect(() => {
    const fill = (u: { email?: string | null; user_metadata?: Record<string, unknown> } | null) => {
      setUserEmail(u?.email ?? null)
      if (!u) return
      const name = typeof u.user_metadata?.full_name === 'string' ? u.user_metadata.full_name : ''
      const phone = typeof u.user_metadata?.phone === 'string' ? u.user_metadata.phone : ''
      setForm(f => ({ ...f, name: f.name || name, email: f.email || (u.email ?? ''), phone: f.phone.national ? f.phone : phoneFromStored(phone) }))
    }
    supabase.auth.getUser().then(({ data }) => fill(data.user))
    const { data } = supabase.auth.onAuthStateChange((_e, session) => fill(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const listingUrl = listingPathOfDetail(boat)

  // Adres çubuğu seçimle senkron kalsın (geri dönüş / paylaşım için).
  useEffect(() => {
    if (!ready) return
    window.history.replaceState(
      null,
      '',
      checkoutHref(listingUrl, {
        start: trip.range.start,
        end: trip.range.end,
        guests: trip.guests,
        model: price?.listingModelKey ?? null,
        startTime: hourly ? trip.startTime : null,
        endTime: hourly ? trip.endTime : null,
      }),
    )
  }, [trip, ready, listingUrl, price?.listingModelKey, hourly])

  const estimate = estimatePrice(price, trip.range.start, trip.range.end, trip.startTime, trip.endTime, boat.dayPrices, hourPricesOf(rulesMap))
  const depositKey = rulesMap?.deposit_type_payment_before
  const ratio = depositRatio(depositKey)
  const canSplit = !!ratio && ratio < 1
  const percent = Math.round((ratio ?? 1) * 100)
  const restPercent = Math.round((1 - (ratio ?? 1)) * 100)
  // İstanbul'da misafir yalnız kaptanın seçtiği yolu görür: %20 + %80 teknede ya da tamamı.
  const fixedPay: PayWhen | null = istanbul ? (depositKey === 'full' ? 'full' : canSplit ? 'split' : null) : null
  useEffect(() => {
    if (fixedPay) setPayWhen(fixedPay)
  }, [fixedPay])

  const tripHours = hourly && trip.startTime && trip.endTime ? tourHours(trip.startTime, trip.endTime) : 1
  const isPicked = (o: IstanbulOffer) => picked[o.id] !== undefined
  const peopleOf = (o: IstanbulOffer) => offerPeople(o, trip.guests, picked[o.id] ? { [o.id]: picked[o.id]! } : null)
  const pickedOffers = offers.filter(isPicked)
  const extrasTotal = pickedOffers.reduce((sum, o) => sum + offerCost(o, peopleOf(o), tripHours), 0)
  const menuPeople = pickedOffers.filter(o => o.kind === 'menus' && o.unit === 'person').reduce((sum, o) => sum + peopleOf(o), 0)
  const togglePick = (o: IstanbulOffer & { kind: IstanbulOfferKind }) => {
    if (isPicked(o)) return setPicked(({ [o.id]: _omit, ...rest }) => rest)
    // Yanına ikinci bir menü seçilirse menüsü belli olmayan misafirler için eklenir: 4 tavuk, kalan 3 et.
    const left = trip.guests - menuPeople
    setPicked(prev => ({ ...prev, [o.id]: o.kind === 'menus' && o.unit === 'person' && menuPeople > 0 && left > 0 ? left : null }))
  }
  const totalAmount = estimate ? estimate.total + extrasTotal : null
  const rules = useMemo(() => buildRules(boat.structuredRules as Record<string, unknown> | null, boatT, locale), [boat.structuredRules, boatT, locale])
  const cover = model.gallery[0]?.url ?? null
  const type = boatTypeLabel(boat.boatType, boatT) ?? model.boatTypeLabel
  const owner = boat.owner ?? null
  const hostName = owner?.name ?? boatT('captain')
  const money = (n: number) => (price ? formatMoney(n, price.currency, locale) : '—')

  const dateText = trip.range.start
    ? hourly
      ? `${formatLongDate(trip.range.start, locale)}${trip.startTime && trip.endTime ? `, ${trip.startTime}–${trip.endTime}` : ''}`
      : trip.range.end
        ? `${formatDayMonth(trip.range.start, locale)} – ${formatDayMonth(trip.range.end, locale)} ${trip.range.end.getFullYear()}`
        : formatLongDate(trip.range.start, locale)
    : t('summary.noDate')

  /* ---------- doğrulama + adım geçişi ---------- */
  const clearError = (key: string) => setErrors(({ [key]: _omit, ...rest }) => rest)

  const noteLeak = useLeakWarning(form.message)

  const validateStep = (n: number) => {
    const e: Record<string, string> = {}
    if (n === 1 && !ready) e.trip = t('errors.trip')
    if (steps[n - 1] === 'info') {
      if (form.name.trim().length < 2) e.name = t('errors.name')
      if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = t('errors.email')
      if (!form.phone.national.trim()) e.phone = t('errors.phone')
      else if (!internationalPhone(form.phone)) e.phone = phoneT('invalid', { country: countryName(form.phone.country, locale) })
      // Kaptana not: telefon, hesap, IBAN ya da platform dışı ödeme yazılmışsa talep zaten reddedilir.
      const noteLeak = blockedLeak(form.message, { contactShared: false })
      if (noteLeak) e.message = leakT(noteLeak.code)
    }
    if (n === last && !agree) e.agree = t('errors.agree')
    setErrors(e)
    if (e.trip) setPickerOpen(true)
    return Object.keys(e).length === 0
  }

  const goTo = (n: number) => {
    setStep(n)
    setReached(r => Math.max(r, n))
    window.scrollTo({ top: 0, behavior: 'smooth' })
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }))
  }

  /** Üstteki adımlardan geçiş: geriye serbest, ileriye önce bulunulan adım doğrulanır. */
  const jump = (n: number) => {
    if (n === step || n > reached) return
    if (n > step && !validateStep(step)) return
    goTo(n)
  }

  const next = () => {
    if (!validateStep(step)) return
    if (step < last) return goTo(step + 1)
    // Göndermeden önce tarihi ve iletişim bilgilerini son kez doğrula.
    for (let n = 1; n < last; n++) {
      if (!validateStep(n)) return goTo(n)
    }
    if (!captcha.check()) return
    const known = savedProof(form.email)
    if (known || emailKey(userEmail ?? '') === emailKey(form.email)) void submit(known)
    else void sendCode()
  }

  /** Hesabı olmayan misafir: talep, e-postadaki kod yazılmadan kaptana gitmez. */
  const sendCode = async () => {
    setSubmitError('')
    setCodeError('')
    setSubmitting(true)
    try {
      setCodeTicket(await sendBookingEmailCode(form.email.trim(), captcha.token))
    } catch (e) {
      const text = errorText(e)
      if (codeTicket) setCodeError(text)
      else setSubmitError(text)
    } finally {
      setSubmitting(false)
      captcha.reset()
    }
  }

  // Kod doğrulandı: güvenlik doğrulaması yenilenir yenilenmez talep gönderilir.
  useEffect(() => {
    if (proof && captcha.ready && !submitting) {
      setProof(null)
      void submit(proof)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proof, captcha.ready, submitting])

  const errorText = (e: unknown) => {
    if (!(e instanceof ApiError)) return t('errors.network')
    const leak = leakCodeOf(e)
    if (leak) return leakT(leak)
    // API'nin açıklaması Türkçedir ve ayrıntı taşır (dolu tarihler, en kısa tur); öteki dilde koduna göre yazılır.
    if (locale === 'tr' && e.message) return e.message
    return t(`errors.${API_ERRORS[e.code as keyof typeof API_ERRORS] ?? (e.status === 429 ? 'rateLimit' : 'failed')}`)
  }

  const submit = async (emailProof: string | null) => {
    setSubmitError('')
    if (!trip.range.start || !trip.range.end) return
    setSubmitting(true)
    const split = payWhen === 'split' && canSplit ? { now: percent, rest: restPercent } : null
    try {
      const { trackingPath } = await submitBooking({
        boatId: boat.id,
        guestName: form.name.trim(),
        guestEmail: form.email.trim(),
        guestPhone: internationalPhone(form.phone) ?? form.phone.national.trim(),
        guestCount: trip.guests,
        rentalType: toRentalType(price?.listingModelKey ?? boat.pricing[0]?.listingModelKey),
        startDate: toISODate(trip.range.start),
        endDate: toISODate(trip.range.end),
        startTime: hourly ? trip.startTime : null,
        endTime: hourly ? trip.endTime : null,
        message: [form.message.trim(), paymentNote({ split, onBoard: istanbul, method: pay })].filter(Boolean).join('\n\n'),
        ...(pickedOffers.length > 0 ? { offerIds: pickedOffers.map(o => o.id) } : {}),
        ...(pickedOffers.some(o => o.unit === 'person') ? { offerCounts: Object.fromEntries(pickedOffers.filter(o => o.unit === 'person').map(o => [o.id, peopleOf(o)])) } : {}),
        ...(emailProof ? { emailProof } : {}),
      }, captcha.token)
      setCodeTicket(null)
      setSent(trackingPath)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setCodeTicket(null)
      if (e instanceof ApiError && e.code === 'EMAIL_NOT_VERIFIED') {
        // Kanıtın süresi dolmuş ya da oturum kapanmış: bir sonraki gönderimde yeni kod istenir.
        saveProof(form.email, null)
        setUserEmail(null)
        setSubmitError(t('errors.emailCode'))
      } else setSubmitError(errorText(e))
    } finally {
      setSubmitting(false)
      captcha.reset() // anahtar tek kullanımlık: yeni deneme yeni doğrulama ister
    }
  }

  const field = (key: 'name' | 'email') => ({
    value: form[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      setForm(f => ({ ...f, [key]: e.target.value }))
      if (errors[key]) clearError(key)
    },
    'aria-invalid': !!errors[key],
  })

  const baseLabel = !price
    ? ''
    : estimate
      ? `${estimate.unitPrice != null ? `${money(estimate.unitPrice)} × ` : ''}${durationLabel(estimate, boatT)}`
      : listingModelLabel(price.listingModelKey, boatT, price.listingModelLabel)
  const nameOf = (o: IstanbulOffer) => offerName(o.name, boatT, locale, boat.offerTexts)
  /** Hazır menü ve paketlerin sabit içeriği @ahoy/shared'dadır (Türkçe); öteki dildeki karşılığı offers bölümünde. */
  const offerText = (part: 'items' | 'notes', name: string, turkish: string) => {
    const key = `${part}.${slugifyDestination(name)}` as Parameters<typeof offersT>[0]
    return locale !== 'tr' && offersT.has(key) ? offersT(key) : turkish
  }
  const extrasRows = pickedOffers.map(o => (
    <div key={o.id}>
      <dt>
        {nameOf(o)}
        {o.unit === 'person' ? ` · ${t('extras.people', { count: peopleOf(o) })}` : ''}
      </dt>
      <dd>{money(offerCost(o, peopleOf(o), tripHours))}</dd>
    </div>
  ))

  /* ---------- sağ sütun: özet ---------- */
  const listingRow = (
    <div className="sh-co-boat">
      {cover && (
        <span className="sh-co-boat-img">
          <Image src={cover} alt="" fill sizes="104px" />
        </span>
      )}
      <span>
        <b>{model.title}</b>
        <small>
          {[type, model.cancellationLabel].filter(Boolean).join(' · ')}
        </small>
      </span>
    </div>
  )

  const summary = (
    <aside className="sh-co-sum" aria-label={t('summary.title')}>
      <h2 className="sh-co-sum-title">{t('summary.title')}</h2>
      {listingRow}

      <div className="sh-co-sum-sec">
        <div className="sh-co-sum-row">
          <span>
            <b>{t(hourly ? 'summary.dateTime' : 'summary.dates')}</b>
            <p>{dateText}</p>
          </span>
          {!done && (
            <button type="button" className="sh-co-link" onClick={() => setPickerOpen(true)} aria-label={t(ready ? 'summary.changeDate' : 'summary.chooseDate')}>
              {t(ready ? 'summary.change' : 'summary.chooseDate')}
            </button>
          )}
        </div>
        <div className="sh-co-sum-row">
          <span>
            <b>{t('summary.guests')}</b>
            <p>{t('guests', { count: trip.guests })}</p>
          </span>
          {!done && (
            <button type="button" className="sh-co-link" onClick={() => setPickerOpen(true)} aria-label={t('summary.changeGuests')}>
              {t('summary.change')}
            </button>
          )}
        </div>
      </div>

      {price && (
        <div className="sh-co-sum-sec sh-co-sum-price">
          <dl>
            <div>
              <dt>{baseLabel}</dt>
              <dd>{estimate ? money(estimate.total) : money(price.price)}</dd>
            </div>
            {/* Çok ekstra seçilince özet uzamasın: tek satırda toplanır, ayrıntısı fiyat dökümünde. */}
            {pickedOffers.length > 2 ? (
              <div>
                <dt>{t('summary.extras', { count: pickedOffers.length })}</dt>
                <dd>{money(extrasTotal)}</dd>
              </div>
            ) : (
              extrasRows
            )}
          </dl>
          <button type="button" className="sh-co-link" onClick={() => setBreakdownOpen(true)}>
            {t('summary.breakdown')}
          </button>
        </div>
      )}

      {price && (
        <dl className="sh-co-sum-sec sh-co-total">
          <div>
            <dt>{t('summary.total', { currency: price.currency })}</dt>
            <dd>{totalAmount != null ? money(totalAmount) : '—'}</dd>
          </div>
          <div className="sh-co-green">
            <dt>{t('summary.today')}</dt>
            <dd>{money(0)}</dd>
          </div>
        </dl>
      )}
    </aside>
  )

  /* ---------- telefonda özet: her adımın üstünde, dokununca açılır ---------- */
  const mobileSummary = (
    <details className="sh-co-msum">
      <summary>
        <span>
          <b>{t('summary.title')}</b>
          <small>{dateText}</small>
        </span>
        <strong>{totalAmount != null ? money(totalAmount) : '—'}</strong>
        <ChevronDown size={20} strokeWidth={2} aria-hidden="true" />
      </summary>
      {summary}
    </details>
  )

  const breakdown = breakdownOpen && price && (
    <PriceBreakdown t={t} onClose={closeBreakdown}>
      <dl className="sh-co-bd">
        <div>
          <dt>{baseLabel}</dt>
          <dd>{estimate ? money(estimate.total) : money(price.price)}</dd>
        </div>
        {extrasRows}
        {totalAmount != null && canSplit && payWhen === 'split' && (
          <>
            <div>
              <dt>{t('summary.afterApproval', { percent })}</dt>
              <dd>{money(totalAmount * ratio!)}</dd>
            </div>
            <div>
              <dt>{t(istanbul ? 'summary.onBoard' : 'summary.rest')}</dt>
              <dd>{money(totalAmount * (1 - ratio!))}</dd>
            </div>
          </>
        )}
        <div className="sh-co-green">
          <dt>{t('summary.today')}</dt>
          <dd>{money(0)}</dd>
        </div>
        <div className="sh-co-bd-total">
          <dt>{t.rich('summary.totalRich', { currency: price.currency, u: text => <u>{text}</u> })}</dt>
          <dd>{totalAmount != null ? money(totalAmount) : '—'}</dd>
        </div>
      </dl>
      <p className="sh-co-fine">{t('summary.note')}</p>
    </PriceBreakdown>
  )

  /* ---------- başarı ekranı ---------- */
  if (done) {
    return (
      <div className="sh-co is-done">
        <div className="sh-container sh-co-grid">
          <div className="sh-co-main">
            <div className="sh-co-done">
              <DolphinMascot mood="happy" className="sh-co-done-mascot" />
              <h1>{t('done.title', { name: hostName })}</h1>
              <p>{t.rich('done.text', { email: form.email.trim(), b: text => <b>{text}</b> })}</p>
            </div>
            <ol className="sh-co-timeline">
              <li className="is-done">
                <span>
                  <Check size={16} strokeWidth={2.6} />
                </span>
                <div>
                  <b>{t('done.sent')}</b>
                  <p>
                    {dateText} · {t('guests', { count: trip.guests })}
                  </p>
                </div>
              </li>
              <li>
                <span>
                  <BadgeCheck size={16} strokeWidth={2} />
                </span>
                <div>
                  <b>{t('done.approval')}</b>
                  <p>{t('done.approvalText')}</p>
                </div>
              </li>
              <li>
                <span>
                  <CreditCard size={16} strokeWidth={2} />
                </span>
                <div>
                  <b>{t('done.payment')}</b>
                  <p>{t(`pay.${pay}.done`)}</p>
                </div>
              </li>
              <li>
                <span>
                  <Sailboat size={16} strokeWidth={2} />
                </span>
                <div>
                  <b>{t('done.sail')}</b>
                  <p>{t('done.sailText')}</p>
                </div>
              </li>
            </ol>
            <div className="sh-co-done-ctas">
              <Link href={sent} className="sh-btn sh-btn--navy">
                {t('done.track')}
              </Link>
              <Link href={listingUrl} className="sh-ld-outline">
                {t('backToListing')}
              </Link>
            </div>
          </div>
          <div className="sh-co-side">{summary}</div>
        </div>
      </div>
    )
  }

  /* ---------- adım içerikleri ---------- */
  // Kiralama tipine uyan giriş/çıkış saatleri (saatlikte saatleri misafir seçer).
  const schedule = hourly
    ? null
    : (rules.schedules.find(s => (s.key === 'daily') === (price?.listingModelKey === 'daily')) ?? rules.schedules[0] ?? null)
  const ruleItems: { key: string; icon: LucideIcon; text: string }[] = []
  if (model.cancellationLabel) ruleItems.push({ key: 'cancel', icon: CalendarCheck, text: model.cancellationText! })
  if (schedule?.checkIn) ruleItems.push({ key: 'schedule', icon: Sailboat, text: t('rules.schedule', { in: schedule.checkIn, out: schedule.checkOut ?? '—' }) })
  for (const h of rules.house) ruleItems.push({ key: h.key, icon: ShieldCheck, text: houseRuleText(h, t) })

  const extrasStep = (
      <>
        <p className="sh-co-extras-intro">{t('extras.intro')}</p>
        {OFFER_GROUPS.map(kind => {
          const list = offers.filter(o => o.kind === kind)
          if (list.length === 0) return null
          return (
            <div key={kind} className="sh-co-extras">
              <h3 className="sh-co-sub">{t(`extras.${kind}`)}</h3>
              <ul>
                {list.map(o => {
                  const on = isPicked(o)
                  const counts = on && o.unit === 'person' && trip.guests > 1
                  const content = istanbulOfferContent(kind, o.name)
                  return (
                    <li key={o.id} className={content || counts ? `has-more${on ? ' is-on' : ''}` : undefined}>
                      <label className={`sh-co-extra${on ? ' is-on' : ''}`}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => togglePick(o)}
                        />
                        <span className="sh-co-extra-text">
                          <b>{nameOf(o)}</b>
                          {kind !== 'extras' && !content && o.description ? <small>{boat.offerTexts?.[o.description] ?? o.description}</small> : null}
                        </span>
                        <span className="sh-co-extra-price">
                          <b>{price ? money(o.price) : o.price}</b>
                          <small>{t(`extras.units.${o.unit}`)}</small>
                        </span>
                      </label>
                      {counts && (
                        <div className="sh-co-people" role="group" aria-label={t('extras.howMany', { name: nameOf(o) })}>
                          <span>{t('extras.howManyShort')}</span>
                          <div className="sh-stepper sh-stepper--sm">
                            <button type="button" aria-label={t('extras.fewer')} disabled={peopleOf(o) <= 1} onClick={() => setPicked(prev => ({ ...prev, [o.id]: peopleOf(o) - 1 }))}>
                              <Minus size={15} />
                            </button>
                            <span aria-live="polite">
                              <b>{t('extras.people', { count: peopleOf(o) })}</b>
                            </span>
                            <button type="button" aria-label={t('extras.more1')} disabled={peopleOf(o) >= trip.guests} onClick={() => setPicked(prev => ({ ...prev, [o.id]: peopleOf(o) + 1 }))}>
                              <Plus size={15} />
                            </button>
                          </div>
                        </div>
                      )}
                      {content && (
                        <details className="sh-co-more">
                          <summary aria-label={t('extras.moreOf', { name: nameOf(o) })}>{t('extras.more')}</summary>
                          {content.sections.length > 0 && (
                            <dl>
                              {content.sections.map(s => (
                                <div key={s.title}>
                                  <dt>{offerText('items', s.title, s.title)}</dt>
                                  <dd>{s.items.map(item => offerText('items', item, item)).join(', ')}</dd>
                                </div>
                              ))}
                            </dl>
                          )}
                          {content.note && <p>{offerText('notes', o.name, content.note)}</p>}
                        </details>
                      )}
                    </li>
                  )
                })}
              </ul>
              {kind === 'menus' && menuPeople > 0 && menuPeople !== trip.guests && (
                <p className="sh-co-fine" role="status">
                  {t('extras.menuCount', { count: menuPeople, guests: trip.guests })}
                </p>
              )}
            </div>
          )
        })}
      </>
  )

  const infoStep = (
    <>
        <h3 className="sh-co-sub">{t('info.contact')}</h3>
        {!userEmail && (
          <p className="sh-co-login">
            {t.rich('info.login', {
              b: text => (
                <button type="button" onClick={() => setAuthOpen(true)}>
                  {text}
                </button>
              ),
            })}
          </p>
        )}
        <div className="sh-co-inputs">
          <label className={`sh-co-input${errors.name ? ' is-invalid' : ''}`}>
            <small>{t('info.name')}</small>
            <input {...field('name')} autoComplete="name" placeholder={t('info.namePlaceholder')} />
          </label>
          <label className={`sh-co-input${errors.email ? ' is-invalid' : ''}`}>
            <small>{t('info.email')}</small>
            <input {...field('email')} type="email" autoComplete="email" placeholder={t('info.emailPlaceholder')} />
          </label>
          <div className={`sh-co-input${errors.phone ? ' is-invalid' : ''}`}>
            <small>
              <label htmlFor="co-phone">{t('info.phone')}</label>
            </small>
            <PhoneInput
              id="co-phone"
              value={form.phone}
              invalid={!!errors.phone}
              onChange={phone => {
                setForm(f => ({ ...f, phone }))
                if (errors.phone) clearError('phone')
              }}
            />
          </div>
        </div>
        <p className="sh-co-fine">
          {t('info.phoneHint')}
          {emailKey(userEmail ?? '') !== emailKey(form.email) || !userEmail ? ` ${t('info.codeHint')}` : ''}
        </p>
        {(errors.name || errors.email || errors.phone) && <p className="sh-co-err">{errors.name ?? errors.email ?? errors.phone}</p>}

        <h3 className="sh-co-sub">{t('info.messageTitle')}</h3>
        <div className="sh-co-host">
          <HostAvatar name={hostName} src={owner?.avatarUrl ?? null} size={52} />
          <span>
            <b>{hostName}</b>
            <small>{t('info.messageHint')}</small>
          </span>
        </div>
        <label className="sh-co-field">
          <span className="sr-only">{t('info.message')}</span>
          <textarea
            rows={4}
            value={form.message}
            onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
            placeholder={t('info.messagePlaceholder', { name: hostName })}
            maxLength={900}
            aria-invalid={!!noteLeak}
          />
        </label>
        <LeakNote code={noteLeak} className="sh-co-leak" />
    </>
  )

  const payStep = (
    <>
        <h3 className="sh-co-sub">{t('pay.when')}</h3>
        <div className="sh-co-options" role="radiogroup" aria-label={t('pay.whenLabel')}>
          {fixedPay !== 'split' && (
            <Option checked={payWhen === 'full'} onSelect={() => setPayWhen('full')} title={totalAmount != null ? t('pay.full', { amount: money(totalAmount) }) : t('pay.fullNoAmount')}>
              {t(istanbul ? 'pay.fullTextIstanbul' : 'pay.fullText')}
            </Option>
          )}
          {canSplit && fixedPay !== 'full' && (
            <Option
              checked={payWhen === 'split'}
              onSelect={() => setPayWhen('split')}
              title={istanbul ? t('pay.splitIstanbul', { percent, rest: restPercent }) : t('pay.split')}
            >
              {totalAmount != null
                ? t(istanbul ? 'pay.splitTextIstanbul' : 'pay.splitText', { amount: money(totalAmount * ratio!), percent, rest: money(totalAmount * (1 - ratio!)) })
                : t(istanbul ? 'pay.splitTextIstanbulNoAmount' : 'pay.splitTextNoAmount', { percent, rest: restPercent })}
            </Option>
          )}
        </div>

        <h3 className="sh-co-sub">{t('pay.how')}</h3>
        <div className="sh-co-options" role="radiogroup" aria-label={t('pay.howLabel')}>
          {PAY_OPTIONS.map(({ key, icon: Icon }) => (
            <Option key={key} checked={pay === key} onSelect={() => setPay(key)} title={t(`pay.${key}.title`)} icon={<Icon size={22} strokeWidth={1.6} aria-hidden="true" />}>
              {t(`pay.${key}.text`)}
            </Option>
          ))}
        </div>
        <p className="sh-co-reassure">
          <ShieldCheck size={16} strokeWidth={1.9} aria-hidden="true" /> {t('pay.reassure')}
        </p>
        {ruleItems.length > 0 && (
          <>
            <h3 className="sh-co-sub">{t('rules.title')}</h3>
            <ul className="sh-co-rules">
              {ruleItems.map(({ key, icon: Icon, text }) => (
                <li key={key}>
                  <Icon size={20} strokeWidth={1.6} aria-hidden="true" /> {text}
                </li>
              ))}
            </ul>
          </>
        )}
        <label className={`sh-co-agree${errors.agree ? ' is-invalid' : ''}`}>
          <input
            type="checkbox"
            checked={agree}
            onChange={e => {
              setAgree(e.target.checked)
              if (errors.agree) clearError('agree')
            }}
          />
          <span>{t('pay.agree')}</span>
        </label>
        {errors.agree && <p className="sh-co-err">{errors.agree}</p>}
        {!codeTicket && captcha.widget}
        {submitError && (
          <p className="sh-co-err" role="alert">
            {submitError}
          </p>
        )}
    </>
  )

  const primaryLabel = t(step === last ? (submitting ? 'sending' : 'send') : 'continue')
  const current = steps[step - 1]!

  /* ---------- sayfa ---------- */
  return (
    <div className="sh-co">
      <div className="sh-co-top">
        <div className="sh-container sh-co-head">
          <Link href={listingUrl} className="sh-icon-btn" aria-label={t('backToListing')}>
            <ArrowLeft size={20} />
          </Link>
          <h1>{t('title')}</h1>
        </div>

        <nav className="sh-container" aria-label={t('stepsLabel')}>
          <ol className="sh-co-steps">
            {steps.map((key, i) => {
              const n = i + 1
              return (
                <li key={key} className={n === step ? 'is-active' : n < step ? 'is-done' : undefined}>
                  <button type="button" onClick={() => jump(n)} disabled={n > reached || submitting} aria-current={n === step ? 'step' : undefined}>
                    <span>{n}</span>
                    {t(`steps.${key}.label`)}
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
      </div>

      <div className="sh-container sh-co-grid">
        <div className="sh-co-main">
          {mobileSummary}

          <section key={step} className="sh-co-step" aria-labelledby="co-step-title">
            <h2 id="co-step-title" ref={headingRef} tabIndex={-1}>
              {t(`steps.${current}.title`)}
            </h2>
            {current === 'extras' ? extrasStep : current === 'info' ? infoStep : payStep}
            {errors.trip && <p className="sh-co-err">{errors.trip}</p>}
            <div className="sh-co-step-foot">
              {step > 1 && (
                <button type="button" className="sh-co-prev" onClick={() => goTo(step - 1)} disabled={submitting}>
                  <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" /> {t('back')}
                </button>
              )}
              <button type="button" className="sh-co-next" onClick={next} disabled={submitting}>
                {submitting && <Loader2 size={18} className="sh-spin" aria-hidden="true" />}
                {primaryLabel}
              </button>
            </div>
          </section>
        </div>

        <div className="sh-co-side">
          {summary}
          <ul className="sh-co-notes">
            <li>
              <Gift size={18} strokeWidth={1.8} aria-hidden="true" />
              {t('notes.cashback')}
            </li>
            <li>
              <ShieldCheck size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>
                {t.rich('notes.noCharge', { a: text => <Link href="/yardim-merkezi/tekne-kiralama-nasil-isler">{text}</Link> })}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {breakdown}

      <TripPickerModal
        open={pickerOpen}
        initial={trip}
        hours={hours}
        maxGuests={maxGuests}
        blocked={blocked}
        confirmLabel={t('save')}
        onClose={() => setPickerOpen(false)}
        onConfirm={v => {
          setTrip(v)
          setPickerOpen(false)
          if (errors.trip) clearError('trip')
        }}
      />

      {codeTicket && (
        <EmailCodeDialog
          email={form.email.trim()}
          ticket={codeTicket}
          sending={submitting || proof !== null}
          resendError={codeError}
          captcha={captcha.widget}
          onResend={() => captcha.check() && void sendCode()}
          onVerified={verified => {
            saveProof(form.email, verified)
            setProof(verified)
          }}
          onChangeEmail={() => {
            setCodeTicket(null)
            goTo(steps.indexOf('info') + 1)
          }}
          onClose={() => setCodeTicket(null)}
        />
      )}
      {authOpen && <AuthModal initialMode="signin" onClose={closeAuth} />}
    </div>
  )
}

function houseRuleText(h: HouseRule, t: CheckoutText): string {
  if (h.key === 'pets') return !h.allowed ? t('rules.petsNo') : h.note ? t('rules.petsNote', { note: h.note }) : t('rules.petsYes')
  if (h.key === 'smoking') return `${h.label}.`
  return t(h.allowed ? 'rules.allowed' : 'rules.notAllowed', { rule: h.label })
}

/** Airbnb tarzı seçenek satırı (radyo). */
function Option({
  checked,
  onSelect,
  title,
  icon,
  children,
}: {
  checked: boolean
  onSelect: () => void
  title: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <button type="button" role="radio" aria-checked={checked} className={`sh-co-opt${checked ? ' is-on' : ''}`} onClick={onSelect}>
      {icon && <span className="sh-co-opt-ico">{icon}</span>}
      <span className="sh-co-opt-text">
        <b>{title}</b>
        <small>{children}</small>
      </span>
      <i aria-hidden="true" />
    </button>
  )
}

function PriceBreakdown({ t, onClose, children }: { t: CheckoutText; onClose: () => void; children: ReactNode }) {
  const common = useTranslations('common')
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])
  return createPortal(
    <div className="sh-modal-overlay" onClick={onClose}>
      <div className="sh-modal sh-co-bd-modal" role="dialog" aria-modal="true" aria-label={t('summary.breakdown')} onClick={e => e.stopPropagation()}>
        <div className="sh-modal-head">
          <button type="button" className="sh-icon-btn" onClick={onClose} aria-label={common('close')}>
            <X size={18} />
          </button>
          <h2>{t('summary.breakdown')}</h2>
          <span />
        </div>
        <div className="sh-modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
