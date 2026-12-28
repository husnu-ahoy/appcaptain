'use client'

import Link from '@/i18n/Link'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Heart, MessageCircleMore, Navigation, Share, Star } from 'lucide-react'
import {
  Anchor,
  CalendarCheck,
  CalendarDays,
  CalendarX as CalendarX2,
  CaptainNote as NotebookPen,
  CircleCheck,
  FileText,
  FoodService as Utensils,
  FuelPump as Fuel,
  Gift,
  Hourglass,
  InstantBolt as Zap,
  Medal as Award,
  Tag,
  MeetingPin as MapPin,
  Moon,
  Party as PartyPopper,
  Paw as PawPrint,
  SecurePayment as CreditCard,
  ShieldCheck,
  CaptainHat as ShipWheel,
  Smoking as Cigarette,
  Snowflake,
  Sparkle as SprayCan,
  Sun,
  Wine,
  type AhoyIcon,
} from '@/components/icons/ahoyIcons'
import {
  ApprovalType,
  istanbulHourPriceList,
  istanbulServiceFee,
  isIstanbulBoat,
  isSampleListing,
  nearestIstanbulHarbour,
  winterReady,
  type SerializedBoatDTO,
} from '@ahoy/shared'
import { fetchBoatsNear, fetchTakenBoats, type PublicBoatDetail, type PublicBoatSummary } from '@/lib/api'
import { NEARBY_KM, alternativeText, nearbyBoats, nearbyText, searchQuery, searchText } from '@/lib/alternatives'
import BoatListCard from '@/components/boats/BoatListCard'
import AuthModal from '@/components/auth/AuthModal'
import ShareModal from '@/components/sh/ShareModal'
import RangeCalendar, { type DateRangeValue } from '@/components/sh/RangeCalendar'
import { INTL_LOCALE } from '@/i18n/config'
import { placeName } from '@/i18n/text'
import { boatTypeLabel, cleanText, formatDayMonth, formatMoney as money, listingRef, offerName, prettyValue } from '@/lib/boatFormat'
import { boatView } from '@/lib/boatView'
import { staticMapUrl } from '@/lib/googleMaps'
import { calendarLimits, durationLabel, estimatePrice, fitTimes, parseDate } from '@/lib/bookingPrice'
import { setPendingFavorite, useFavorites } from '@/lib/favorites'
import { countListing } from '@/lib/listingStats'
import ListingGallery from './ListingGallery'
import BookingPanel, { useBookingState, type ListingSection } from './BookingPanel'
import CashbackNote from './CashbackNote'
import HostAvatar from './HostAvatar'
import MeetCaptain from './MeetCaptain'
import MessageCaptainModal from './MessageCaptainModal'
import AhoyAssistant from '@/components/chat/AhoyAssistant'
import { groupAmenities, missingAmenities } from './amenityCatalog'
import { DEFAULT_SPEC_ICON, SPEC_GROUPS, SPEC_ICONS, boatTypeIcon, type FeatureIcon } from './featureIcons'
import { AcArt, CalendarDayArt, CancelArt, FoodArt, FuelArt, HourglassArt, PawArt, PaymentArt, PriceTagArt, SmokeArt, WineArt, type TermsArt } from './TermsArt'
import { buildRules } from './listingRules'
import ListingFaq from './ListingFaq'
import FeatureSheet, { type SheetGroup } from './FeatureSheet'
import ListingReviews, { FavoriteBand } from './ListingReviews'
import type { FaqItem } from '@/lib/listingFaq'

interface Props {
  boat: SerializedBoatDTO & Pick<PublicBoatDetail, 'tourPlaces' | 'offerTexts' | 'rating' | 'reviewCount' | 'guestFavorite' | 'breakdown' | 'reviews'>
  similar: PublicBoatSummary[]
  /** Aramadan gelen tarihler ("2026-11-29"); rezervasyon kartı bunlarla dolu açılır. */
  initialStart?: string
  initialEnd?: string
  /** Aramadan gelen saatlik kiralama saatleri; tek günlük aramada saatlik fiyatla dolu açılır. */
  initialTimes?: { from: string; to: string } | null
  /** Ahoy Asistan açık mı (API'de anahtar var mı): "Kaptana mesaj gönder"in altında soru çubuğu. */
  assistant?: boolean
  /** Bölgeye göre sıkça sorulan sorular (lib/listingFaq); sayfanın sonunda, benzer teknelerin altında. */
  faq?: FaqItem[]
  /** En altta: yakındaki destinasyonlar ve bu konumdaki tekne tipleri (sunucuda çizilir). */
  placeLinks?: ReactNode
  /** Kaptan panelindeki önizleme (app/onizleme): sayfa aynıdır; rezervasyon, mesaj ve favori çalışmaz. */
  preview?: boolean
}

type AnyIcon = FeatureIcon

/** "Etiket: değer" satırı (hizmetler, ilan özellikleri). */
interface Row {
  key: string
  icon: AnyIcon
  label: string
  value: string
}

/** Başlık + açıklama (öne çıkanlar, koşullar, kurallar). */
interface Note {
  icon?: AnyIcon
  /** Renkli, üç boyutlu görünümlü çizim; varsa çizgi ikonun yerine geçer (ücret/koşul ve kural satırları). */
  art?: TermsArt
  title: string
  text: string
}

const FEE_ICONS: Record<string, AhoyIcon> = {
  mooring_fees_included: Anchor,
  final_cleaning_included: SprayCan,
  transit_log_included: FileText,
}

const EXTRA_UNITS = ['PER_BOOKING', 'PER_PERSON', 'PER_DAY', 'PER_HOUR'] as const

/** Özellikler popup'ında "Tekne" grubunun başına eklenen genel satırlar. */
const GENERAL_SPEC_KEYS = ['boat_type', 'manufacturer_brand', 'model']

const AMENITY_PREVIEW = 8
/** Önizlemede imkanların sonunda gösterilen, teknede olmayan (üstü çizili) imkan sayısı. */
const MISSING_PREVIEW = 2
const SERVICE_PREVIEW = 5
const SPEC_PREVIEW = 6

export default function ListingDetail({
  boat,
  similar,
  initialStart,
  initialEnd,
  initialTimes = null,
  assistant = false,
  faq = [],
  placeLinks = null,
  preview = false,
}: Props) {
  const t = useTranslations('listing')
  const boatT = useTranslations('boat')
  const locale = useLocale()
  const formatMoney = (amount: number, currency: string) => money(amount, currency, locale)
  const model = useMemo(() => boatView(boat, boatT), [boat, boatT])
  const booking = useBookingState(boat, searchRange(initialStart, initialEnd), initialTimes)
  // Örnek ilan: sitenin nasıl çalıştığını gösterir; rezervasyon ve mesaj almaz.
  const sample = isSampleListing(boat.structuredRules)
  useEffect(() => {
    if (!sample && !preview) countListing(boat.id, 'view', 'listing')
  }, [boat.id, sample, preview])
  // "Tümünü göster" listeleri sayfayı uzatmak yerine popup'ta açılır.
  const [sheet, setSheet] = useState<'amenities' | 'services' | 'specs' | null>(null)
  const closeSheet = useCallback(() => setSheet(null), [])
  const [descOpen, setDescOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  // giriş penceresi hangi işlem için açıldı (favori / kaptana mesaj)
  const [authFor, setAuthFor] = useState<'favorite' | 'message' | null>(null)
  const [msgOpen, setMsgOpen] = useState(false)
  const [toast, setToast] = useState<{ text: string; link?: boolean } | null>(null)
  const closeShare = useCallback(() => setShareOpen(false), [])
  const closeAuth = useCallback(() => setAuthFor(null), [])
  const closeMsg = useCallback(() => setMsgOpen(false), [])

  const showToast = useCallback((text: string, link = false) => {
    setToast({ text, link })
    window.setTimeout(() => setToast(old => (old?.text === text ? null : old)), 3200)
  }, [])
  // Giriş öncesi kalbe basıldıysa giriş yapılınca otomatik eklenir.
  const fav = useFavorites({ onPendingAdded: id => id === boat.id && showToast(t('toast.added'), true) })
  const saved = fav.isFavorite(boat.id)

  /* ---------- ilan sahibi + kaptana mesaj ---------- */
  const owner = boat.owner ?? null
  const hostName = owner?.name ?? boatT('captain')
  const joined = owner ? hostSince(owner.joinedAt) : null
  const previewNote = () => showToast(t('toast.preview'))
  const openMessage = () => {
    if (preview) return previewNote()
    if (!fav.ready) return
    if (!fav.user) setAuthFor('message')
    else setMsgOpen(true)
  }
  const toggleFavorite = async () => {
    if (preview) return previewNote()
    if (!fav.ready) return
    if (!fav.user) {
      setPendingFavorite(boat.id)
      setAuthFor('favorite')
      return
    }
    try {
      const added = await fav.toggle(boat.id, 'listing')
      showToast(added ? t('toast.added') : t('toast.removed'), !!added)
    } catch {
      showToast(t('toast.error'))
    }
  }

  const feature = (key: string) => boat.features.find(f => f.key === key)?.value?.trim() || null
  const num = (key: string) => {
    const n = Number(feature(key) ?? 0)
    return Number.isFinite(n) ? n : 0
  }
  const capacityRaw = Number(feature('capacity') ?? 8)
  const maxGuests = Number.isFinite(capacityRaw) && capacityRaw > 0 ? capacityRaw : 8
  // Fiyatın yanındaki "N kişiye kadar grup fiyatı" yalnızca kaptanın girdiği kapasiteyle (varsayılan 8 yazılmaz).
  const capacityKnown = feature('capacity') != null && Number.isFinite(capacityRaw) && capacityRaw > 0 ? capacityRaw : null
  const year = feature('year_of_manufacture')
  const refit = feature('year_of_refit')
  const type = boatTypeLabel(boat.boatType, boatT) ?? model.boatTypeLabel
  const loc = model.location
  const place = placeName(cleanText([loc?.marina, loc?.city, loc?.region].filter(Boolean).join(', ') || 'Türkiye'), locale)
  const instant = boat.approvalType === ApprovalType.INSTANT
  const crew = num('number_of_crew_members')
  const crewIncluded = num('crew_members_included_in_the_price')

  const r = useMemo(() => buildRules(boat.structuredRules as Record<string, unknown> | null, boatT, locale), [boat.structuredRules, boatT, locale])
  const { minDuration, weeklyDay, acUsage } = r
  const istanbul = isIstanbulBoat(boat.structuredRules as Record<string, unknown> | null)

  /* ---------- özet satırı: "Yelkenli · 8 kişi · 1 kabin · 14 m · 2019" ---------- */
  const facts = [
    type,
    ...model.stats,
    year ? (refit && refit !== year ? t('refit', { year, refit }) : year) : null,
  ].filter(Boolean) as string[]

  /* ---------- öne çıkanlar: rezervasyon şekli, kışa uygunluk (İstanbul), kalkışın yakınındaki yerler ---------- */
  const winter = winterReady(boat.structuredRules, boat.amenities.map(a => a.key))
  // Bölge sorusundan önce açılmış ilanlarda İstanbul'u konum söyler.
  const inIstanbul = istanbul || (loc?.latitude != null && loc.longitude != null && !!nearestIstanbulHarbour(loc.latitude, loc.longitude))
  const winterText = winter.cover && winter.heating ? 'winterBoth' : winter.cover ? 'winterCover' : 'winterHeating'
  const crewNote: Note | false = crew > 0 && { icon: ShipWheel, title: t('highlights.crew'), text: t('highlights.crewText', { count: crew }) }
  const cancelNote: Note | null | false = !!model.cancellationLabel && { icon: CalendarCheck, title: model.cancellationLabel, text: model.cancellationText! }
  const winterNote: Note | false = inIstanbul && (winter.cover || winter.heating) && { icon: Snowflake, title: t('highlights.winter'), text: t(`highlights.${winterText}`) }
  const placesNote: Note | false = boat.tourPlaces
    ? { icon: MapPin, title: t('highlights.places', { place: placeName(boat.tourPlaces.from, locale) }), text: boat.tourPlaces.text }
    : preview && { icon: MapPin, title: t('highlights.placesSoon'), text: t('highlights.placesSoonText') }
  // Kışa uygunluk ya da yakın yerler yazılamıyorsa yerini mürettebat veya iptal koşulu alır.
  const highlights = [
    instant
      ? { icon: Zap, title: boatT('approval.instant'), text: t('highlights.instantText') }
      : { icon: ShieldCheck, title: t('highlights.request'), text: t('highlights.requestText') },
    winterNote || crewNote || cancelNote,
    placesNote || (winterNote && crewNote) || cancelNote,
  ].filter((note, i, all): note is Note => !!note && all.indexOf(note) === i)

  /* ---------- imkanlar ---------- */
  const amenityGroups = useMemo(() => groupAmenities(boat.amenities, boatT, locale), [boat.amenities, boatT, locale])
  const amenities = amenityGroups.flatMap(g => g.items)
  const missing = useMemo(() => missingAmenities(boat.amenities, boatT), [boat.amenities, boatT])

  /* ---------- hizmetler ve ekstralar ---------- */
  const rulesMap = boat.structuredRules as Record<string, unknown> | null
  const serviceFee = istanbulServiceFee(rulesMap)
  const hourPrices = istanbulHourPriceList(rulesMap)
  const services: Row[] = [
    crew > 0 && {
      key: 'crew',
      icon: ShipWheel,
      label: t('services.crew', { count: crew }),
      value: crewIncluded >= crew ? boatT('fees.included') : crewIncluded > 0 ? t('services.crewSome', { count: crewIncluded }) : boatT('fees.notIncluded'),
    },
    ...r.included.map(f => ({ key: `inc-${f.key}`, icon: FEE_ICONS[f.key] ?? CircleCheck, label: f.label, value: boatT('fees.included') })),
    ...r.extras.map(f => ({ key: `ext-${f.key}`, icon: FEE_ICONS[f.key] ?? CircleCheck, label: f.label, value: f.value ? t('services.paidSeparatelyFee', { fee: f.value }) : t('services.paidSeparately') })),
    model.contactForFuelCost
      ? { key: 'fuel', icon: Fuel, label: t('services.fuel'), value: t('services.fuelAsk') }
      : model.fuelCostNote
        ? { key: 'fuel', icon: Fuel, label: t('services.fuel'), value: model.fuelCostNote }
        : null,
    serviceFee !== null && {
      key: 'service-fee',
      icon: Utensils,
      label: t('services.serviceFee'),
      value: serviceFee.amount
        ? `${formatMoney(serviceFee.amount, 'TRY')} · ${t(serviceFee.unit === 'person' ? 'extraUnits.PER_PERSON' : 'extraUnits.PER_BOOKING')}`
        : t(serviceFee.charged ? 'services.yes' : 'services.no'),
    },
    ...amenities
      .filter(a => a.isExtra)
      .map(a => ({ key: `am-${a.key}`, icon: a.icon, label: a.label, value: a.price ? t('services.paidPrice', { price: a.price.replace('+', '') }) : t('services.paid') })),
    ...boat.extras.map(e => {
      const unit = EXTRA_UNITS.find(u => u === e.pricingType)
      return { key: `x-${e.id}`, icon: Gift, label: e.name, value: `${formatMoney(e.price, e.currency)}${unit ? ` · ${t(`extraUnits.${unit}`)}` : ''}` }
    }),
    r.services && { key: 'services', icon: PartyPopper, label: t('services.other'), value: r.services === 'Yok' ? t('services.no') : r.services.split(', ').map(name => offerName(name, boatT, locale, boat.offerTexts)).join(', ') },
  ].filter(Boolean) as Row[]

  /* ---------- ilan özellikleri ---------- */
  const brand = feature('manufacturer_brand')
  const modelName = feature('model')
  const specRows: Row[] = [
    type && { key: 'boat_type', icon: boatTypeIcon(boat.boatType?.key), label: boatT('specs.boat_type'), value: type },
    brand && { key: 'manufacturer_brand', icon: Award, label: boatT('specs.manufacturer_brand'), value: brand },
    modelName && { key: 'model', icon: Tag, label: boatT('specs.model'), value: modelName },
    ...model.specs.map(sp => ({
      key: sp.key ?? sp.label,
      icon: (sp.key && SPEC_ICONS[sp.key]) || DEFAULT_SPEC_ICON,
      label: sp.label,
      value: prettyValue(sp.value, boatT),
    })),
  ].filter(Boolean) as Row[]

  /* ---------- ücret ve koşullar ---------- */
  const terms: Note[] = [
    hourPrices.length > 0 && {
      icon: Tag,
      art: PriceTagArt,
      title: t('terms.hourPrices'),
      text: t(hourPrices.some(p => p.hours === 7) ? 'terms.hourPricesLong' : 'terms.hourPricesText', {
        list: hourPrices.map(p => t('terms.hourPrice', { hours: p.hours, price: formatMoney(p.price, 'TRY') })).join(' · '),
      }),
    },
    minDuration && { icon: Hourglass, art: HourglassArt, title: t('terms.minDuration', { duration: minDuration }), text: t('terms.minDurationText', { duration: minDuration }) },
    weeklyDay && { icon: CalendarDays, art: CalendarDayArt, title: t('terms.weeklyDay', { day: weeklyDay }), text: t('terms.weeklyDayText', { day: weeklyDay }) },
    model.contactForFuelCost
      ? { icon: Fuel, art: FuelArt, title: t('terms.fuelAsk'), text: t('terms.fuelAskText') }
      : model.fuelCostNote
        ? model.fuelIncluded
          ? { icon: Fuel, art: FuelArt, title: t('terms.fuelIncluded'), text: t('terms.fuelIncludedText') }
          : { icon: Fuel, art: FuelArt, title: t('terms.fuelNote', { note: model.fuelCostNote }), text: t('terms.fuelNoteText') }
        : null,
    acUsage && { icon: Snowflake, art: AcArt, title: t('terms.ac', { usage: acUsage }), text: t('terms.acText') },
    {
      icon: CreditCard,
      art: PaymentArt,
      title: model.depositLabel ? t('terms.paymentDeposit', { deposit: model.depositLabel }) : t('terms.payment'),
      text: model.depositLabel ? t('terms.paymentDepositText', { deposit: model.depositLabel.toLocaleLowerCase(locale) }) : t('terms.paymentText'),
    },
    model.cancellationLabel && {
      icon: CalendarX2,
      art: CancelArt,
      title: model.cancellationLabel,
      text: model.cancellationText!,
    },
  ].filter(Boolean) as Note[]

  /* ---------- tekne kuralları ---------- */
  const house: Note[] = r.house.map(h => {
    const allowed = t(h.allowed ? 'rules.allowed' : 'rules.notAllowed')
    switch (h.key) {
      case 'pets':
        return { icon: PawPrint, art: PawArt, title: h.label, text: !h.allowed ? t('rules.petsNo') : h.note ? t('rules.petsYesNote', { note: h.note }) : t('rules.petsYes') }
      case 'smoking':
        return { icon: Cigarette, art: SmokeArt, title: t('rules.smoking'), text: t('rules.smokingText') }
      case 'alcohol':
        return { icon: Wine, art: WineArt, title: h.label, text: allowed }
      default:
        return { icon: Utensils, art: FoodArt, title: h.label, text: allowed }
    }
  })

  const desc = model.description ?? ''
  const longDesc = desc.length > 420

  const mapUrl =
    loc?.latitude != null && loc.longitude != null
      ? staticMapUrl({ lat: loc.latitude, lng: loc.longitude, zoom: 13, width: 1280, height: 440 })
      : null
  const directionsUrl =
    loc?.latitude != null && loc.longitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${loc.latitude},${loc.longitude}`
      : loc?.summary
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc.summary)}`
        : null

  const hasReviews = !!boat.rating && !!boat.reviewCount
  const hasInfo = r.schedules.length > 0 || terms.length > 0 || house.length > 0 || !!model.rules
  const sections = useMemo<ListingSection[]>(
    () =>
      [
        { id: 'fotograflar', label: t('sections.photos') },
        amenities.length > 0 && { id: 'imkanlar', label: t('sections.amenities') },
        services.length > 0 && { id: 'hizmetler', label: t('sections.services') },
        specRows.length > 0 && { id: 'ozellikler', label: t('sections.specs') },
        { id: 'musaitlik', label: t('sections.availability') },
        hasReviews && { id: 'yorumlar', label: t('sections.reviews') },
        loc && { id: 'konum', label: t('sections.location') },
        hasInfo && { id: 'bilinmesi-gerekenler', label: t('sections.info') },
      ].filter(Boolean) as ListingSection[],
    [amenities.length, services.length, specRows.length, hasReviews, loc, hasInfo, t],
  )

  /* ---------- aranan tarih doluysa: aynı tarihte yakında boş olan tekneler ---------- */
  const missed = sample || preview ? null : booking.missed
  const missedKey = missed ? searchQuery(missed.wanted) : ''
  const [nearFree, setNearFree] = useState<ReturnType<typeof nearbyBoats>>([])
  const [lat, lng] = [loc?.latitude ?? null, loc?.longitude ?? null]
  useEffect(() => {
    if (!missed) return
    const controller = new AbortController()
    const at = lat != null && lng != null ? { lat, lng } : null
    Promise.all([at ? fetchBoatsNear(at, NEARBY_KM, locale, controller.signal) : similar, fetchTakenBoats(missed.wanted, controller.signal)])
      .then(([pool, taken]) => setNearFree(nearbyBoats(pool.filter(b => b.id !== boat.id && !taken.has(b.id)), at, loc?.city ?? null).slice(0, 3)))
      .catch(() => {}) // öneri gelmezse sayfa benzer teknelerle kalır
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- arama değişmedikçe bir kez
  }, [missedKey, lat, lng, locale, boat.id])

  /* ---------- satır içi takvim ---------- */
  const { trip, setTrip, blocked, hourly, hours } = booking
  // Süre etiketi fiyat hesabıyla aynı: günlükte "5 gün", konaklamalıda "4 gece", haftalıkta "1 hafta".
  const length = estimatePrice(booking.price, trip.range.start, trip.range.end)
  const span = length ? durationLabel(length, boatT) : null
  const calStatus = trip.range.start
    ? trip.range.end && !hourly
      ? `${formatDayMonth(trip.range.start, locale)} — ${formatDayMonth(trip.range.end, locale)}${span ? ` · ${span}` : ''}`
      : hourly
        ? t('availability.hourly', { date: formatDayMonth(trip.range.start, locale) })
        : t('availability.chooseEnd')
    : t('availability.chooseStart')

  const sheetGroups: Record<NonNullable<typeof sheet>, SheetGroup[]> = {
    amenities: [
      ...amenityGroups.map(g => ({
        title: g.title,
        items: g.items.map(a => ({ ...a, note: a.isExtra ? (a.price ? t('services.paidPrice', { price: a.price.replace('+', '') }) : t('services.paid')) : null })),
      })),
      { title: t('amenities.missingTitle'), items: missing.map(m => ({ ...m, off: true, note: m.safety ? t('amenities.safety') : null })) },
    ],
    services: [{ items: services }],
    specs: specGroups(specRows, id => boatT(`specGroups.${id}`)),
  }

  return (
    <div className="sh-ld">
      <div className="sh-container">
        {/* ---------- başlık + galeri ---------- */}
        <div className="sh-ld-top">
          <header className="sh-ld-head">
            <div className="sh-ld-titlewrap">
              {sample && <span className="sh-ld-sample-tag">{boatT('sample')}</span>}
              <h1 className="sh-ld-title">{model.title}</h1>
              {/* /tekne-kiralama'daki "İlan no ile ara" bu numarayı arar. */}
              <p className="sh-ld-ref">{t.rich('ref', { ref: listingRef(boat), b: text => <b>{text}</b> })}</p>
            </div>
            <div className="sh-ld-actions">
              <button type="button" className="sh-ld-act" onClick={() => (preview ? previewNote() : setShareOpen(true))} aria-label={t('share')}>
                <Share size={18} strokeWidth={2} aria-hidden="true" />
                <span>{t('share')}</span>
              </button>
              <button
                type="button"
                className={`sh-ld-act${saved ? ' is-saved' : ''}`}
                onClick={toggleFavorite}
                aria-pressed={saved}
                aria-label={boatT(saved ? 'card.removeFavorite' : 'card.addFavorite')}
              >
                <Heart size={18} strokeWidth={2} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
                <span>{saved ? t('saved') : boatT('card.addFavorite')}</span>
              </button>
            </div>
          </header>
          <div id="fotograflar" className="sh-ld-gal">
            <ListingGallery photos={model.gallery} title={model.title} />
          </div>
        </div>

        {/* ---------- iki sütun: ayrıntılar + rezervasyon kartı ---------- */}
        <div className="sh-ld-body">
          <div className="sh-ld-main">
            {missed && !trip.range.start && (
              <section className="sh-ld-missed" role="status">
                <h2>{t('missed.title', { when: searchText(missed.wanted, locale) })}</h2>
                {missed.alternatives.length > 0 ? (
                  <>
                    <p>{t('missed.text')}</p>
                    <div className="sh-ld-missed-times">
                      {missed.alternatives.map(a => (
                        <button key={searchQuery(a)} type="button" onClick={() => booking.pickAlternative(a)}>
                          {alternativeText(missed.wanted, a, boatT, locale)}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p>{t('missed.none')}</p>
                )}
                {nearFree.length > 0 && (
                  <a href="#benzer-tekneler" className="sh-link-btn">
                    {t('missed.nearby')}
                  </a>
                )}
              </section>
            )}
            <section className="sh-ld-sec sh-ld-overview">
              <div className="sh-ld-place">
                <h2>{place}</h2>
                {instant && (
                  <span className="sh-ld-instant">
                    <Zap size={14} strokeWidth={2.2} aria-hidden="true" /> {boatT('approval.instant')}
                  </span>
                )}
              </div>
              {facts.length > 0 && (
                <p className="sh-ld-facts">
                  {/* ayraç öncekine bağlı: satır kırılınca nokta satır sonunda kalır */}
                  {facts.map((f, i) => (
                    <span key={f}>
                      {f}
                      {i < facts.length - 1 && (
                        <i className="sh-ld-dot" aria-hidden="true">
                          ·
                        </i>
                      )}
                    </span>
                  ))}
                </p>
              )}
              {hasReviews && boat.guestFavorite ? (
                <FavoriteBand rating={boat.rating!} count={boat.reviewCount!} />
              ) : hasReviews ? (
                <a href="#yorumlar" className="sh-ld-new sh-ld-new--link">
                  <Star size={16} strokeWidth={0} fill="currentColor" aria-hidden="true" /> {boat.rating!.toLocaleString(INTL_LOCALE[locale])} ·{' '}
                  <u>{t('reviews.count', { count: boat.reviewCount! })}</u>
                </a>
              ) : (
                <p className="sh-ld-new">
                  <Star size={16} strokeWidth={0} fill="currentColor" aria-hidden="true" /> {t('newListing')}
                </p>
              )}
            </section>

            {owner && (
              <section className="sh-ld-sec sh-ld-host" aria-label={t('host.section')}>
                <HostAvatar name={hostName} src={owner.avatarUrl} size={56} />
                <div className="sh-ld-host-text">
                  <b>{t('host.name', { name: hostName })}</b>
                  <p>
                    {joined ? t(`host.${joined.unit}`, { count: joined.count }) : t('host.justJoined')}
                    {owner.badge ? ` · ${owner.badge}` : ''}
                  </p>
                </div>
                {!sample && (
                  <button type="button" className="sh-ld-outline sh-ld-host-btn" onClick={openMessage}>
                    <MessageCircleMore size={19} strokeWidth={1.8} aria-hidden="true" />
                    {t('host.message')}
                  </button>
                )}
                {assistant && <AhoyAssistant variant="listing" />}
              </section>
            )}
            {!owner && assistant && (
              <section className="sh-ld-sec" aria-label={t('assistant')}>
                <AhoyAssistant variant="listing" />
              </section>
            )}

            <section className="sh-ld-sec">
              <ul className="sh-ld-hl">
                {highlights.map(({ icon: Icon, title, text }) => (
                  <li key={title}>
                    {Icon && (
                      <span className="sh-ld-hl-ico">
                        <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
                      </span>
                    )}
                    <div>
                      <b>{title}</b>
                      <p>{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {desc && (
              <section className="sh-ld-sec" id="hakkinda">
                <h2 className="sh-ld-h2">{t('about.title')}</h2>
                <p lang={locale === 'tr' ? undefined : 'tr'} className={`sh-ld-text${longDesc && !descOpen ? ' is-clamped' : ''}`}>{desc}</p>
                {longDesc && (
                  <button type="button" className="sh-ld-more" onClick={() => setDescOpen(o => !o)}>
                    {t(descOpen ? 'about.less' : 'about.more')}
                  </button>
                )}
              </section>
            )}

            {amenities.length > 0 && (
              <section className="sh-ld-sec" id="imkanlar">
                <h2 className="sh-ld-h2">{t('amenities.title')}</h2>
                {/* iki sütun; teknede olmayan önemli imkanlar sonda, üstü çizili */}
                <ul className="sh-ld-list sh-ld-list--2">
                  {amenities.slice(0, AMENITY_PREVIEW).map(({ key, label, icon: Icon, isExtra }) => (
                    <li key={key}>
                      <Icon size={24} strokeWidth={1.5} />
                      <span>
                        {label}
                        {isExtra && <small> · {t('amenities.paid')}</small>}
                      </span>
                    </li>
                  ))}
                  {missing.slice(0, MISSING_PREVIEW).map(({ key, label, icon: Icon }) => (
                    <li key={key} className="is-off">
                      <span className="sh-ico-off">
                        <Icon size={24} strokeWidth={1.5} />
                      </span>
                      <s>
                        <span className="sr-only">{t('amenities.missing')}</span>
                        {label}
                      </s>
                    </li>
                  ))}
                </ul>
                {(amenities.length > AMENITY_PREVIEW || missing.length > MISSING_PREVIEW) && (
                  <button type="button" className="sh-ld-outline" onClick={() => setSheet('amenities')}>
                    {t('amenities.showAll', { count: amenities.length })}
                  </button>
                )}
              </section>
            )}

            {services.length > 0 && (
              <section className="sh-ld-sec" id="hizmetler">
                <h2 className="sh-ld-h2">{t('services.title')}</h2>
                <RowList rows={services.slice(0, SERVICE_PREVIEW)} />
                {services.length > SERVICE_PREVIEW && (
                  <button type="button" className="sh-ld-outline" onClick={() => setSheet('services')}>
                    {t('services.showAll', { count: services.length })}
                  </button>
                )}
              </section>
            )}

            {specRows.length > 0 && (
              <section className="sh-ld-sec" id="ozellikler">
                <h2 className="sh-ld-h2">{t('specs.title')}</h2>
                <RowList rows={specRows.slice(0, SPEC_PREVIEW)} />
                {specRows.length > SPEC_PREVIEW && (
                  <button type="button" className="sh-ld-outline" onClick={() => setSheet('specs')}>
                    {t('specs.showAll', { count: specRows.length - SPEC_PREVIEW })}
                  </button>
                )}
              </section>
            )}

            <section className="sh-ld-sec" id="musaitlik">
              <h2 className="sh-ld-h2">{t('sections.availability')}</h2>
              <p className="sh-ld-sub">{calStatus}</p>
              <div className="sh-ld-cal">
                <RangeCalendar value={trip.range} {...calendarLimits(hours, blocked)} single={hourly} onChange={range => setTrip(t => fitTimes({ ...t, range }, hours, blocked))} />
              </div>
              {(minDuration || weeklyDay) && (
                <p className="sh-ld-cal-note">
                  {minDuration && (
                    <>{t.rich('availability.min', { duration: minDuration, b: text => <b>{text}</b> })} </>
                  )}
                  {weeklyDay && t.rich('availability.weekly', { day: weeklyDay, b: text => <b>{text}</b> })}
                </p>
              )}
            </section>
          </div>

          <div className="sh-ld-side">
            {sample ? (
              <aside className="sh-bk-card sh-ld-sample" aria-label={boatT('sample')}>
                <span className="sh-ld-sample-tag">{boatT('sample')}</span>
                <p className="sh-ld-sample-text">{boatT('sampleNotice')}</p>
                <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy sh-bk-cta">
                  {t('sample.browse')}
                </Link>
                <p className="sh-bk-note">
                  {t.rich('sample.owner', { a: text => <a href="https://partner.ahoyboat.com">{text}</a> })}
                </p>
              </aside>
            ) : (
              <>
                <BookingPanel
                  boat={boat}
                  booking={booking}
                  sections={sections}
                  maxGuests={maxGuests}
                  capacity={capacityKnown}
                  approvalLabel={model.approvalLabel}
                  instant={instant}
                  cancellationLabel={model.cancellationLabel}
                  minDuration={minDuration}
                  onPreview={preview ? previewNote : undefined}
                />
                {/* rezervasyon kutusunun altında ayrı cashback kartı (12-21; içerikteki cashback ve "ahoy! güvende" kutuları kaldırıldı) */}
                <CashbackNote />
              </>
            )}
          </div>
        </div>

        {/* ---------- tam genişlik bölümler ---------- */}
        {hasReviews && <ListingReviews rating={boat.rating!} count={boat.reviewCount!} favorite={!!boat.guestFavorite} breakdown={boat.breakdown} reviews={boat.reviews ?? []} />}

        {loc && (
          <section className="sh-ld-sec sh-ld-wide" id="konum">
            <h2 className="sh-ld-h2">{t('location.title')}</h2>
            <p className="sh-ld-loc">{place}</p>
            {loc.summary && <p className="sh-ld-sub">{placeName(cleanText(loc.summary), locale)}</p>}
            <div className="sh-ld-map">
              {mapUrl ? (
                // Mapbox statik harita — next/image optimizasyonu gerekmiyor.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mapUrl} alt={t('location.alt', { title: model.title })} loading="lazy" />
              ) : (
                <div className="sh-ld-map-fallback">
                  <MapPin size={28} aria-hidden="true" />
                </div>
              )}
              {directionsUrl && (
                <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="sh-btn sh-btn--white sh-ld-map-btn">
                  {t('location.directions')} <Navigation size={16} fill="currentColor" aria-hidden="true" />
                </a>
              )}
            </div>
          </section>
        )}

        {owner && <MeetCaptain owner={owner} name={hostName} joined={joined} onMessage={sample ? undefined : openMessage} />}

        {hasInfo && (
          <div id="bilinmesi-gerekenler">
            {r.schedules.length > 0 && (
              <section className="sh-ld-sec sh-ld-wide">
                <h2 className="sh-ld-h2">{t('schedule.title')}</h2>
                <ul className="sh-ld-cols sh-ld-cols--ico">
                  {r.schedules.map(s => {
                    const Icon = s.key === 'daily' ? Sun : Moon
                    return (
                      <li key={s.title}>
                        <Icon size={28} strokeWidth={1.4} aria-hidden="true" />
                        <div>
                          <b>{s.title}</b>
                          <p>{t('schedule.in', { time: s.checkIn ?? '—' })}</p>
                          <p>{t('schedule.out', { time: s.checkOut ?? '—' })}</p>
                        </div>
                      </li>
                    )
                  })}
                  {(boat.checkInNotes || boat.checkOutNotes) && (
                    <li>
                      <NotebookPen size={28} strokeWidth={1.4} aria-hidden="true" />
                      <div>
                        <b>{t('schedule.note')}</b>
                        {boat.checkInNotes && <p>{boat.checkInNotes}</p>}
                        {boat.checkOutNotes && <p>{boat.checkOutNotes}</p>}
                      </div>
                    </li>
                  )}
                </ul>
              </section>
            )}

            {terms.length > 0 && (
              <section className="sh-ld-sec sh-ld-wide">
                <h2 className="sh-ld-h2">{t('terms.title')}</h2>
                <ul className="sh-ld-cols sh-ld-cols--ico sh-ld-cols--art">
                  {terms.map(({ icon: Icon, art: Art, title, text }) => (
                    <li key={title}>
                      {Art ? <Art size={30} /> : Icon && <Icon size={28} strokeWidth={1.4} aria-hidden="true" />}
                      <div>
                        <b>{title}</b>
                        <p>{text}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                {!sample && (
                  <button type="button" className="sh-ld-ask" onClick={openMessage}>
                    <MessageCircleMore size={22} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t.rich('terms.ask', { u: text => <u>{text}</u> })}</span>
                  </button>
                )}
              </section>
            )}

            {(house.length > 0 || model.rules) && (
              <section className="sh-ld-sec sh-ld-wide">
                <h2 className="sh-ld-h2">{t('rules.title')}</h2>
                {house.length > 0 && (
                  <ul className="sh-ld-cols sh-ld-cols--ico sh-ld-cols--art">
                    {house.map(({ icon: Icon, art: Art, title, text }) => (
                      <li key={title}>
                        {Art ? <Art size={30} /> : Icon && <Icon size={28} strokeWidth={1.4} aria-hidden="true" />}
                        <div>
                          <b>{title}</b>
                          <p>{text}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {model.rules && (
                  <p className="sh-ld-foot">{t.rich('rules.note', { note: model.rules, b: text => <b>{text}</b> })}</p>
                )}
              </section>
            )}
          </div>
        )}

        {(similar.length > 0 || nearFree.length > 0) && (
          <section className="sh-ld-sec sh-ld-wide sh-ld-similar" id="benzer-tekneler" aria-labelledby="similar-title">
            <div className="sh-ld-similar-head">
              <h2 className="sh-ld-h2" id="similar-title">
                {nearFree.length > 0 && missed ? t('similar.free', { when: searchText(missed.wanted, locale) }) : t('similar.title')}
              </h2>
              <Link href="/tekne-kiralama" className="sh-link-arrow">
                {t('similar.all')}
              </Link>
            </div>
            <div className="sh-bgrid">
              {nearFree.length > 0
                ? nearFree.map(n => <BoatListCard key={n.boat.id} boat={n.boat} surface="nearby" query={missedKey} mark={{ kind: 'place', text: nearbyText(n, boatT, locale) }} />)
                : similar.slice(0, 3).map(b => <BoatListCard key={b.id} boat={b} surface="similar" />)}
            </div>
          </section>
        )}

        <ListingFaq items={faq} onAsk={sample ? undefined : openMessage} />
        {placeLinks}
      </div>

      {shareOpen && (
        <ShareModal
          url={window.location.href}
          title={model.title}
          image={model.gallery[0]?.url ?? null}
          subtitle={[type, place].filter(Boolean).join(' · ')}
          onClose={closeShare}
        />
      )}
      {authFor && (
        <AuthModal
          reason={
            authFor === 'message'
              ? t('signIn.message', { name: hostName })
              : t('signIn.favorite')
          }
          // Mesaj için giriş yapıldıysa pencere kapanınca mesaj penceresi açılır.
          onSuccess={authFor === 'message' ? () => setMsgOpen(true) : undefined}
          onClose={closeAuth}
        />
      )}
      {msgOpen && (
        <MessageCaptainModal
          boatId={boat.id}
          boatTitle={model.title}
          hostName={hostName}
          hostAvatar={owner?.avatarUrl ?? null}
          onClose={closeMsg}
          onAuthRequired={() => {
            setMsgOpen(false)
            setAuthFor('message')
          }}
        />
      )}
      {toast && (
        <div className="sh-toast" role="status">
          <Heart size={16} strokeWidth={2.2} fill={toast.link ? 'currentColor' : 'none'} aria-hidden="true" />
          <span>{toast.text}</span>
          {toast.link && <Link href="/favorilerim">{t('toast.link')}</Link>}
        </div>
      )}

      {sheet && <FeatureSheet title={t(`${sheet}.title`)} placeholder={t(`${sheet}.search`)} groups={sheetGroups[sheet]} onClose={closeSheet} />}
    </div>
  )
}

function RowList({ rows }: { rows: Row[] }) {
  return (
    <ul className="sh-ld-list">
      {rows.map(({ key, icon: Icon, label, value }) => (
        <li key={key}>
          <Icon size={24} strokeWidth={1.5} />
          <span>
            {label}: <b>{value}</b>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Teknik özellikler penceresi: satırlar SPEC_GROUPS'a göre gruplanır, bilinmeyenler sonda. */
function specGroups(rows: Row[], title: (id: (typeof SPEC_GROUPS)[number]['id'] | 'other') => string): SheetGroup[] {
  const known = new Set([...GENERAL_SPEC_KEYS, ...SPEC_GROUPS.flatMap(g => g.keys)])
  return [
    ...SPEC_GROUPS.map((g, i) => ({
      title: title(g.id),
      items: (i === 0 ? [...GENERAL_SPEC_KEYS, ...g.keys] : g.keys).flatMap(k => rows.filter(row => row.key === k)),
    })),
    { title: title('other'), items: rows.filter(row => !known.has(row.key)) },
  ].filter(g => g.items.length > 0)
}

/** Aramadan gelen tarih aralığı: geçmiş ya da ters sıralı tarihler yok sayılır. */
function searchRange(start?: string, end?: string): DateRangeValue | undefined {
  const s = parseDate(start)
  if (!s) return undefined
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (s < today) return undefined
  const e = parseDate(end)
  return { start: s, end: e && e >= s ? e : null }
}

/** Katılım tarihinden geçen süre ("4 aydır ilan sahibi", "2 yıldır ilan sahibi"); bir aydan azsa null. */
function hostSince(joinedAt: string): { unit: 'months' | 'years'; count: number } | null {
  const joined = new Date(joinedAt)
  const now = new Date()
  const months = (now.getFullYear() - joined.getFullYear()) * 12 + (now.getMonth() - joined.getMonth()) - (now.getDate() < joined.getDate() ? 1 : 0)
  if (!Number.isFinite(months) || months < 1) return null
  return months < 12 ? { unit: 'months', count: months } : { unit: 'years', count: Math.floor(months / 12) }
}
