'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import Link from '@/i18n/Link'
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { Bus, Check, ChevronLeft, ChevronRight, Info, MapPin, Navigation, PlayCircle, Share, Sparkles, X } from 'lucide-react'
import { ageRangeText, experiencePlan, type ExperienceDTO, type PublicBoatOwnerDTO } from '@ahoy/shared'
import { type AhoyIcon, Basket, CalendarCheck, CalendarX, CaptainNote, FileText, Guests, SignalFlag, Tag } from '@/components/icons/ahoyIcons'
import HostAvatar from '@/components/listing/HostAvatar'
import AhoyGuarantee from '@/components/sh/AhoyGuarantee'
import PickerSheet from '@/components/sh/PickerSheet'
import ShareModal from '@/components/sh/ShareModal'
import { dayOf } from '@/lib/bookingDisplay'
import { formatLongDate } from '@/lib/boatFormat'
import { typeHref, typeOfCategory } from '@/lib/content/experienceTypes'
import {
  ageGroupsOf,
  cancellationText,
  cancellationTitle,
  categoryLabel,
  dayFromISO,
  difficultyLabel,
  durationLabel,
  estimate,
  isFreeCancellation,
  meetingTimes,
  money,
  panelValue,
  pickupText,
  placeOf,
  priceUnitLabel,
  productTypeLabel,
  ticketLabel,
  tierWhen,
  type ExperienceCard,
  type Party,
} from '@/lib/experienceFormat'
import ExperienceAvailability from './ExperienceAvailability'
import ExperienceBookingCard, { type BookingState } from './ExperienceBookingCard'
import ExperienceGallery from './ExperienceGallery'
import { HostSection, PhoneDock, PhoneTop, UpcomingDays } from './ExperiencePhone'
import ExperienceListCard from './ExperienceListCard'
import { ClockArt, GroupArt, MapTileArt, type FactArt } from './FactArt'
import { staticMapUrl } from '@/lib/googleMaps'

/** Yapışkan başlığın altında kalmasın diye kaydırmada bırakılan boşluk. */
const SCROLL_OFFSET = 112

/** Başlığın altındaki kısa bilgi satırı: küçük renkli çizim, kalın başlık, açıklama. */
interface Fact {
  key: string
  art: FactArt
  title: string
  text?: string | null
}

/** "Bilinmesi gerekenler" kutusu. */
interface Know {
  key: string
  icon: AhoyIcon
  title: string
  body: ReactNode
}

const toIso = (d: string | Date) => (typeof d === 'string' ? d : d.toISOString())

/** "16:30" + 240 dk → "20:30" */
function addMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number)
  const t = ((h ?? 0) * 60 + (m ?? 0) + minutes) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** Katılım tarihinden geçen süre; bir aydan azsa null (ListingDetail ile aynı hesap). */
function hostSince(joinedAt: string): { unit: 'Months' | 'Years'; count: number } | null {
  const joined = new Date(joinedAt)
  const now = new Date()
  const months = (now.getFullYear() - joined.getFullYear()) * 12 + (now.getMonth() - joined.getMonth()) - (now.getDate() < joined.getDate() ? 1 : 0)
  if (!Number.isFinite(months) || months < 1) return null
  return months < 12 ? { unit: 'Months', count: months } : { unit: 'Years', count: Math.floor(months / 12) }
}

function Lines({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map(i => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  )
}

/**
 * Deneyim sayfası: solda fotoğraflar ve bölümler ("Neler yapacaksın?", dahil olanlar, buluşma yeri,
 * bilinmesi gerekenler); sağda başlık, kısa bilgi satırları ve yapışkan rezervasyon kartı.
 * "Uygunluk durumu" seçim panelini açar. Telefonda tek sütun; üst çubuk, yakın tarihler, düzenleyen
 * bölümü ve alttaki kapsül ExperiencePhone'da, rezervasyon kartı alttan açılan penceredir.
 * Tekne ilan sayfasından (ListingDetail) bilerek farklı bir düzendir. Stiller: ahoy-experience.css.
 */
export default function ExperienceDetail({
  exp,
  owner = null,
  similar,
  sample,
  initialDay = null,
}: {
  exp: ExperienceDTO
  /** Deneyimi düzenleyen kaptan (yalnız ilk ad, fotoğraf, katılma tarihi); örnek deneyimlerde yok. */
  owner?: PublicBoatOwnerDTO | null
  similar: ExperienceCard[]
  sample: boolean
  /** Ana sayfa aramasında seçilen gün ("2026-12-05"); rezervasyon kartı bununla dolu açılır. */
  initialDay?: string | null
}) {
  const t = useTranslations('experience')
  const locale = useLocale()
  const values = (list: string[]) => list.map(v => panelValue(v, t, locale))
  const times = meetingTimes(exp.meetingTime)
  const [party, setParty] = useState<Party>({ adults: Math.max(1, Math.min(2, exp.maxParticipants || 2)), children: 0, ...(ageGroupsOf(exp).length > 0 ? { groups: ageGroupsOf(exp).map(() => 0) } : {}) })
  const [date, setDate] = useState<Date | null>(() => (initialDay ? dayFromISO(initialDay) : null))
  const [language, setLanguage] = useState<string | null>(exp.languages[0] ?? null)
  const [time, setTime] = useState<string | null>(times[0] ?? null)
  const [pickup, setPickup] = useState(false)
  const [checked, setChecked] = useState(false)
  /** Telefondaki rezervasyon penceresi: seçim ya da sonuç; kapalıyken null. */
  const [sheet, setSheet] = useState<'pick' | 'result' | null>(null)
  const [sheetChecked, setSheetChecked] = useState(false)
  const closeSheet = useCallback(() => setSheet(null), [])
  const [descOpen, setDescOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const closeShare = useCallback(() => setShareOpen(false), [])
  const similarRef = useRef<HTMLDivElement>(null)

  const booking: BookingState = { party, setParty, date, setDate, language, setLanguage }

  const gallery = useMemo(
    () => [exp.coverPhotoUrl, ...exp.photoUrls].filter(Boolean).map((url, i) => ({ url, alt: i === 0 ? exp.title : t('gallery.photo', { title: exp.title, index: i + 1 }) })),
    [exp, t],
  )
  const type = typeOfCategory(exp.category)
  const category = categoryLabel(exp.category, t)
  const place = placeOf(exp.meetingPoint, locale)
  const duration = durationLabel(exp.durationMinutes, t)
  const free = isFreeCancellation(exp.cancellationPolicy)
  const pickupFee = exp.pickupFee ? money(exp.pickupFee, exp.currency, locale) : null
  const est = estimate(exp, party, date, t, locale)

  const scrollToEl = (el: HTMLElement | null) => {
    if (!el) return
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - SCROLL_OFFSET, behavior: 'smooth' })
  }

  const onCheck = () => {
    setChecked(true)
    // Panel bir sonraki çizimde oluşur; ardından oraya kaydırılır ve odak taşınır.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.getElementById('uygunluk')
        scrollToEl(el)
        el?.focus({ preventScroll: true })
      }),
    )
  }

  const onEdit = () => document.querySelector<HTMLButtonElement>('.sh-xb--aside .sh-xb-select')?.focus()

  /* ---------- başlığın altındaki satırlar: düzenleyen, buluşma noktası, süre, grup ---------- */
  const joined = owner ? hostSince(owner.joinedAt) : null
  const since = joined ? t(`detail.host${joined.unit}`, { count: joined.count }) : t('detail.hostNew')
  const facts = [
    exp.meetingPoint && { key: 'meet', art: MapTileArt, title: t('detail.meetingPoint'), text: exp.meetingPoint },
    {
      key: 'time',
      art: ClockArt,
      title: t('detail.duration', { duration }),
      text: times.length ? t('detail.startTimes', { times: times.join(', ') }) : t('detail.startAsk'),
    },
    exp.maxParticipants > 0 && {
      key: 'group',
      art: GroupArt,
      title: t(exp.maxParticipants <= 12 ? 'detail.smallGroup' : 'detail.groupSize'),
      text: exp.minParticipants > 1 ? t('detail.range', { min: exp.minParticipants, max: exp.maxParticipants }) : t('detail.upTo', { count: exp.maxParticipants }),
    },
  ].filter(Boolean) as Fact[]

  /* ---------- bölümlerin içeriği ---------- */
  const plan = experiencePlan(exp)
  const desc = exp.fullDescription.trim()
  const paragraphs = desc ? desc.split(/\n{2,}/).map(p => p.trim()).filter(Boolean) : []
  const longDesc = desc.length > 420
  const difficulty = difficultyLabel(exp.difficultyLevel, t)
  const who = [
    exp.minAge ? t('detail.age', { age: exp.minAge }) : null,
    difficulty ? t('detail.level', { level: difficulty }) : null,
    ...exp.requiredEquipment,
    ...values(exp.accessibilityOptions),
    exp.accessibilityInfo,
  ].filter(Boolean) as string[]
  const basePrice = `${money(exp.basePrice, exp.currency, locale)} ${priceUnitLabel(exp.pricingType, t)}`
  const prices = [
    exp.pricingType === 'PER_GROUP' && exp.maxParticipants ? t('detail.upToGroup', { price: basePrice, count: exp.maxParticipants }) : basePrice,
    ...ageGroupsOf(exp).map(g => t('detail.agePrice', { ages: ageRangeText(g), price: g.price ? money(g.price, exp.currency, locale) : t('pickup.free') })),
    exp.childDiscountPercent && exp.pricingType !== 'PER_GROUP' && ageGroupsOf(exp).length === 0 ? t('detail.childDiscount', { percent: exp.childDiscountPercent }) : null,
    ...exp.seasonalPricingRules.map(
      r => `${r.label} (${formatLongDate(dayOf(toIso(r.startDate)), locale)} – ${formatLongDate(dayOf(toIso(r.endDate)), locale)}): ${money(r.price, exp.currency, locale)}`,
    ),
    exp.pickupOffered ? (pickupFee ? t('detail.pickupFee', { amount: pickupFee }) : t('detail.pickupFree')) : null,
  ].filter(Boolean) as string[]
  const fields = [...exp.customerInfoFields].sort((a, b) => a.sortOrder - b.sortOrder)
  const ticket = ticketLabel(exp.ticketType, t)
  const tiers = [...exp.cancellationTiers].sort((a, b) => b.daysBefore - a.daysBefore)
  const know = [
    who.length > 0 && { key: 'who', icon: Guests, title: t('detail.who'), body: <Lines items={who} /> },
    exp.toBring.length > 0 && { key: 'bring', icon: Basket, title: t('detail.toBring'), body: <Lines items={values(exp.toBring)} /> },
    exp.notAllowed.length > 0 && { key: 'no', icon: SignalFlag, title: t('detail.notAllowed'), body: <Lines items={values(exp.notAllowed)} /> },
    exp.knowBeforeYouGo.length > 0 && { key: 'before', icon: CaptainNote, title: t('detail.before'), body: <Lines items={exp.knowBeforeYouGo} /> },
    { key: 'prices', icon: Tag, title: t('detail.prices'), body: <Lines items={prices} /> },
    {
      key: 'cancel',
      icon: free ? CalendarCheck : CalendarX,
      title: t('detail.cancellation'),
      body: (
        <>
          <p>
            <b>{cancellationTitle(exp.cancellationPolicy, exp.cancellationPolicyText, t)}</b>
          </p>
          <p>{cancellationText(exp.cancellationPolicy, exp.cancellationPolicyText, t)}</p>
          {tiers.length > 0 && (
            <Lines
              items={tiers.map(tier =>
                t('detail.tierLine', {
                  when: tierWhen(tier.daysBefore, t),
                  refund: tier.refundPercent > 0 ? t('detail.percent', { percent: tier.refundPercent }) : t('detail.noRefund'),
                }),
              )}
            />
          )}
        </>
      ),
    },
    (fields.length > 0 || ticket) && {
      key: 'info',
      icon: FileText,
      title: t('detail.bookingInfo'),
      body: (
        <>
          {fields.length > 0 && (
            <ul>
              {fields.map(fld => (
                <li key={fld.id}>
                  {t('detail.fieldKind', { label: fld.label, kind: t(fld.required ? 'detail.required' : 'detail.optional') })}
                  {fld.helpText && <small>{fld.helpText}</small>}
                  {fld.options.length > 0 && <small>{t('detail.options', { list: fld.options.join(', ') })}</small>}
                </li>
              ))}
            </ul>
          )}
          {ticket && <p>{t('detail.ticket', { ticket })}</p>}
        </>
      ),
    },
  ].filter(Boolean) as Know[]

  /* ---------- buluşma ve güzergah ---------- */
  const lat = exp.meetingPointLat
  const lng = exp.meetingPointLng
  const mapUrl = lat != null && lng != null ? staticMapUrl({ lat, lng, zoom: 14, width: 900, height: 640 }) : null
  // Telefonda harita karedir; Google'ın alt köşelerdeki yazıları kırpılmasın diye kare görsel istenir.
  const mapSquareUrl = lat != null && lng != null ? staticMapUrl({ lat, lng, zoom: 14, width: 640, height: 640 }) : null
  const directionsUrl =
    lat != null && lng != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      : exp.meetingPoint
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(exp.meetingPoint)}`
        : null
  // Buluşma saati tekse dönüş saati süreden hesaplanır (yaklaşık).
  const clockTimes = times.filter(t => /^\d{2}:\d{2}$/.test(t))
  const endChip =
    clockTimes.length === 1 && exp.durationMinutes > 0 && exp.durationMinutes < 1440 ? `≈ ${addMinutes(clockTimes[0]!, exp.durationMinutes)}` : null
  // Haritanın üstünde: yerin adı ve adresin kalanı. Altında düz satırlar: başlangıç saati, otelden alınma, bitiş.
  const [placeName = '', ...placeRest] = exp.meetingPoint.split(',').map(part => part.trim()).filter(Boolean)
  const route = [
    times.length > 0 && { key: 'start', title: t('availability.startTime'), text: times.join(', ') },
    exp.pickupOffered && { key: 'pickup', title: t('detail.pickupStep'), text: pickupText(exp, t) ?? t('detail.pickupAreas') },
    {
      key: 'end',
      title: t(endChip ? 'detail.returnTime' : 'detail.end'),
      text: [endChip, exp.isSameEndPoint || !exp.endPoint ? t('detail.sameEnd') : exp.endPoint].filter(Boolean).join(' · '),
    },
  ].filter(Boolean) as { key: string; title: string; text: string }[]

  const scrollSimilar = (dir: number) => {
    const el = similarRef.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  // Örnek deneyim notu: masaüstünde sayfanın başında, telefonda başlığın altında.
  const sampleNote = (className: string) =>
    sample && (
      <p className={`sh-xp-sample ${className}`} role="note">
        <Info size={18} strokeWidth={1.9} aria-hidden="true" />
        <span>{t.rich('detail.sampleNote', { b: text => <b>{text}</b> })}</span>
      </p>
    )
  const availability = (edit: () => void) =>
    date && (
      <ExperienceAvailability
        exp={exp}
        sample={sample}
        party={party}
        date={date}
        language={language}
        time={time}
        setTime={setTime}
        pickup={pickup}
        setPickup={setPickup}
        onEdit={edit}
      />
    )

  return (
    <div className="sh-xp">
      <PhoneTop label={[place, type ? t(`types.${type.slug}.label`) : null].filter(Boolean).join(' · ')} onShare={() => setShareOpen(true)} />

      <div className="sh-container">
        {sampleNote('sh-xd-only')}

        <nav className="sh-crumbs sh-xp-crumbs" aria-label={t('crumbs')}>
          <Link href="/">{t('home')}</Link>
          <span aria-hidden="true">/</span>
          <Link href="/deneyimler">{t('title')}</Link>
          {type && (
            <>
              <span aria-hidden="true">/</span>
              <Link href={typeHref(type)}>{t(`types.${type.slug}.label`)}</Link>
            </>
          )}
        </nav>

        <div className="sh-xd-grid">
          <div className="sh-xd-gal">
            <ExperienceGallery photos={gallery} title={exp.title} />
          </div>

          <div className="sh-xd-rail">
            {/* ---------- başlık ve kısa bilgiler ---------- */}
            <header className="sh-xd-intro">
              <h1 className="sh-xd-title">{exp.title}</h1>
              {exp.shortDescription && <p className="sh-xd-lede">{exp.shortDescription}</p>}
              <p className="sh-xd-new">
                <Sparkles size={16} strokeWidth={2} aria-hidden="true" /> {t('detail.new')}
              </p>
              {(place || productTypeLabel(exp.productType, t)) && (
                <p className="sh-xd-meta">
                  {place && <span>{place}</span>}
                  {productTypeLabel(exp.productType, t) && <span>{productTypeLabel(exp.productType, t)}</span>}
                </p>
              )}
              <button type="button" className="sh-xp-act" onClick={() => setShareOpen(true)}>
                <Share size={18} strokeWidth={2} aria-hidden="true" />
                <span>{t('detail.share')}</span>
              </button>
              {(free || exp.pickupOffered) && (
                <div className="sh-xd-chips">
                  {free && (
                    <span className="sh-xd-chip">
                      <CalendarCheck size={18} /> {t('freeCancellation')}
                    </span>
                  )}
                  {exp.pickupOffered && (
                    <span className="sh-xd-chip">
                      <Bus size={16} strokeWidth={1.6} aria-hidden="true" /> {t('detail.pickup')}
                    </span>
                  )}
                </div>
              )}
              {sampleNote('sh-xm-only')}
            </header>

            {/* ---------- kim düzenliyor, nerede, ne kadar sürüyor ---------- */}
            <ul className="sh-xd-facts">
              {owner?.name && (
                <li>
                  <HostAvatar name={owner.name} src={owner.avatarUrl} size={44} />
                  <div>
                    <b>{t('detail.host', { name: owner.name })}</b>
                    <p>{since}</p>
                  </div>
                </li>
              )}
              {facts.map(({ key, art: Art, title, text }) => (
                <li key={key}>
                  <Art size={44} />
                  <div>
                    <b>{title}</b>
                    {text && <p>{text}</p>}
                  </div>
                </li>
              ))}
            </ul>

            <div className="sh-xd-side">
              <ExperienceBookingCard exp={exp} variant="aside" state={booking} onCheck={onCheck} />
            </div>
          </div>

          <div className="sh-xd-main">
            <AhoyGuarantee className="sh-xp-ag sh-xd-only" />

            {checked && availability(onEdit)}

            {/* ---------- neler yapacaksın ---------- */}
            {(plan.length > 0 || paragraphs.length > 0) && (
              <section className="sh-xd-sec" aria-labelledby="xp-plan">
                <h2 className="sh-xd-h2" id="xp-plan">
                  {t('detail.plan')}
                </h2>
                {plan.length > 0 && (
                  <ol className={`sh-xd-plan${gallery.length ? '' : ' is-plain'}`}>
                    {plan.map((step, i) => {
                      // Kaptan adıma fotoğraf seçmediyse deneyimin fotoğrafları sırayla kullanılır.
                      const shot = step.photoUrl ?? (gallery.length ? gallery[i % gallery.length]!.url : null)
                      return (
                        <li key={`${i}-${step.title}`}>
                          {shot ? (
                            <span className="sh-xd-shot">
                              <Image src={shot} alt="" fill sizes="96px" />
                            </span>
                          ) : (
                            <span className="sh-xd-num" aria-hidden="true">
                              {i + 1}
                            </span>
                          )}
                          <div>
                            <b>{step.title}</b>
                            {step.text && <p>{step.text}</p>}
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                )}
                {paragraphs.length > 0 && (
                  <div className="sh-xd-about">
                    <div className={`sh-xp-desc${longDesc && !descOpen ? ' is-clamped' : ''}`}>
                      {paragraphs.map(p => (
                        <p key={p.slice(0, 40)}>{p}</p>
                      ))}
                    </div>
                    {longDesc && (
                      <button type="button" className="sh-xp-more" onClick={() => setDescOpen(o => !o)} aria-expanded={descOpen}>
                        {t(descOpen ? 'detail.less' : 'detail.more')}
                      </button>
                    )}
                  </div>
                )}
                {exp.videoUrl && /^https?:\/\//.test(exp.videoUrl) && (
                  <a href={exp.videoUrl} target="_blank" rel="noopener noreferrer" className="sh-xp-video">
                    <PlayCircle size={19} strokeWidth={1.8} aria-hidden="true" /> {t('detail.video')}
                  </a>
                )}
              </section>
            )}

            {/* ---------- dahil olanlar ---------- */}
            {(exp.included.length > 0 || exp.notIncluded.length > 0) && (
              <section className="sh-xd-sec" aria-labelledby="xp-inc">
                <h2 className="sh-xd-h2" id="xp-inc">
                  {t('detail.includes')}
                </h2>
                <div className="sh-xd-inc">
                  {exp.included.length > 0 && (
                    <div className="sh-xd-inc-box is-yes">
                      <h3>
                        <span className="sh-xd-inc-mark" aria-hidden="true">
                          <Check size={15} strokeWidth={2.8} />
                        </span>
                        {t('detail.included')}
                      </h3>
                      <ul>
                        {values(exp.included).map(i => (
                          <li key={i}>{i}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {exp.notIncluded.length > 0 && (
                    <div className="sh-xd-inc-box is-no">
                      <h3>
                        <span className="sh-xd-inc-mark" aria-hidden="true">
                          <X size={15} strokeWidth={2.8} />
                        </span>
                        {t('detail.notIncluded')}
                      </h3>
                      <ul>
                        {values(exp.notIncluded).map(i => (
                          <li key={i}>{i}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            )}

            <UpcomingDays
              exp={exp}
              onPick={(day, at) => {
                setDate(day)
                if (at) setTime(at)
                setSheet('pick')
              }}
            />

            {/* ---------- buluşma yeri ---------- */}
            {exp.meetingPoint && (
              <section className="sh-xd-sec sh-xd-meet" aria-labelledby="xp-route">
                <h2 className="sh-xd-h2" id="xp-route">
                  {t('detail.meet')}
                </h2>
                <p className="sh-xd-place">
                  <b>{placeName}</b>
                  {placeRest.length > 0 && <span>{placeRest.join(', ')}</span>}
                </p>
                <div className="sh-xp-map">
                  {mapUrl ? (
                    <picture>
                      {mapSquareUrl && <source media="(max-width: 860px)" srcSet={mapSquareUrl} />}
                      {/* Google statik harita — next/image optimizasyonu gerekmiyor. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mapUrl} alt={t('detail.map', { title: exp.title })} loading="lazy" />
                    </picture>
                  ) : (
                    <div className="sh-xp-map-fallback">
                      <MapPin size={28} aria-hidden="true" />
                      <span>{exp.meetingPoint}</span>
                    </div>
                  )}
                  {directionsUrl && (
                    <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="sh-btn sh-btn--white sh-xp-map-btn">
                      {t('detail.directions')} <Navigation size={16} fill="currentColor" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <dl className="sh-xd-route">
                  {route.map(({ key, title, text }) => (
                    <div key={key}>
                      <dt>{title}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* ---------- bilinmesi gerekenler ---------- */}
            <section className="sh-xd-sec sh-xd-sec--know" aria-labelledby="xp-know">
              <h2 className="sh-xd-h2" id="xp-know">
                {t('detail.knowTitle')}
              </h2>
              <ul className="sh-xd-know">
                {know.map(({ key, icon: Icon, title, body }) => (
                  <li key={key}>
                    <Icon size={30} tone="blob" />
                    <h3>{title}</h3>
                    {body}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        {/* ---------- benzer deneyimler ---------- */}
        {similar.length > 0 && (
          <section className="sh-xp-similar" aria-labelledby="xp-similar">
            <div className="sh-xp-similar-head">
              <h2 className="sh-xp-h2" id="xp-similar">
                {t('detail.similar')}
              </h2>
              <div className="sh-xh-arrows">
                <button type="button" className="sh-xh-arrow" onClick={() => scrollSimilar(-1)} aria-label={t('detail.previous')}>
                  <ChevronLeft size={18} strokeWidth={2.4} />
                </button>
                <button type="button" className="sh-xh-arrow" onClick={() => scrollSimilar(1)} aria-label={t('detail.next')}>
                  <ChevronRight size={18} strokeWidth={2.4} />
                </button>
              </div>
            </div>
            <div className="sh-xp-similar-track" ref={similarRef}>
              {similar.slice(0, 10).map(e => (
                <ExperienceListCard key={e.id} exp={e} sizes="300px" />
              ))}
            </div>
          </section>
        )}

        {/* ---------- telefon: düzenleyen ve güvence, sayfanın sonunda ---------- */}
        {owner?.name && <HostSection owner={owner} since={since} title={exp.title} />}
        <AhoyGuarantee className="sh-xp-ag sh-xm-only" />
      </div>

      {/* ---------- telefon: alttaki kapsül ve rezervasyon penceresi ---------- */}
      <PhoneDock exp={exp} date={date} price={est.price} chosen={sheetChecked && !!date} onOpen={() => setSheet(sheetChecked && date ? 'result' : 'pick')} />
      {sheet && (
        <PickerSheet title={t('booking.label')} onClose={closeSheet}>
          {sheet === 'result' && date ? (
            availability(() => setSheet('pick'))
          ) : (
            <ExperienceBookingCard
              exp={exp}
              variant="sheet"
              state={booking}
              onCheck={() => {
                setSheetChecked(true)
                setSheet('result')
              }}
            />
          )}
        </PickerSheet>
      )}

      {shareOpen && (
        <ShareModal
          url={window.location.href}
          title={exp.title}
          heading={t('detail.shareHeading')}
          image={gallery[0]?.url ?? null}
          subtitle={[category, place].filter(Boolean).join(' · ')}
          onClose={closeShare}
        />
      )}
    </div>
  )
}
