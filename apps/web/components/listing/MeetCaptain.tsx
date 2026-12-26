import { MessageCircleMore, Star } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { CAPTAIN_QUESTION_ORDER, CAPTAIN_TEXT_QUESTIONS, type CaptainQuestion, type CaptainTextQuestion, type PublicBoatOwnerDTO } from '@ahoy/shared'
import {
  Anchor,
  Balloon,
  Briefcase,
  CaptainHat,
  ChatBubble,
  Chef,
  Compass,
  Guidebook,
  MeetingPin,
  Music,
  Paw,
  Sailboat,
  ShieldCheck,
  ShipWheel,
  Smile,
  Sparkle,
  type AhoyIcon,
} from '@/components/icons/ahoyIcons'
import { INTL_LOCALE } from '@/i18n/config'
import HostAvatar from './HostAvatar'

const ICONS: Record<CaptainQuestion, AhoyIcon> = {
  seaSince: ShipWheel,
  languages: ChatBubble,
  home: MeetingPin,
  favoriteBay: Anchor,
  guestsAlways: Smile,
  boatLove: Sailboat,
  galley: Chef,
  work: Briefcase,
  bornDecade: Balloon,
  dreamRoute: Compass,
  song: Music,
  pet: Paw,
  funFact: Sparkle,
  bookTitle: Guidebook,
}

/** İlk bakışta görünen cevap sayısı; kalanı düğmeyle açılır. */
const FACT_PREVIEW = 6

const isText = (key: CaptainQuestion): key is CaptainTextQuestion => key in CAPTAIN_TEXT_QUESTIONS

interface Props {
  owner: PublicBoatOwnerDTO
  name: string
  joined: { unit: 'months' | 'years'; count: number } | null
  /** Yoksa (örnek ilan) mesaj düğmesi çizilmez. */
  onMessage?: () => void
}

/** "Kaptanınla tanış": solda kaptan kartı, sağda kendini anlattığı metin ve cevapları (kaptan paneli, Misafir profilim). */
export default function MeetCaptain({ owner, name, joined, onMessage }: Props) {
  const t = useTranslations('listing.captain')
  const locale = useLocale()
  const [open, setOpen] = useState(false)
  const { about = null, answers = {} } = owner.story ?? {}
  const stats = owner.stats
  const seaYears = answers.seaSince ? new Date().getFullYear() - answers.seaSince : 0
  // Kaptan Türkçe yazar: İngilizce sayfada metinlerin dili ayrıca belirtilir.
  const lang = locale === 'tr' ? undefined : 'tr'

  /* Karttaki rakamlar: yalnız gerçekten olanlar, en fazla üç tane. */
  const numbers = [
    stats && stats.reviewCount > 0 && { key: 'reviews', value: String(stats.reviewCount), label: t('stats.reviews', { count: stats.reviewCount }) },
    stats && stats.rating != null && { key: 'rating', value: stats.rating.toLocaleString(INTL_LOCALE[locale], { minimumFractionDigits: 1 }), label: t('stats.rating') },
    seaYears > 0 && { key: 'sea', value: String(seaYears), label: t('stats.sea', { count: seaYears }) },
    stats && stats.boats > 1 && { key: 'boats', value: String(stats.boats), label: t('stats.boats') },
    joined && { key: 'joined', value: String(joined.count), label: t(`stats.${joined.unit}`, { count: joined.count }) },
  ]
    .filter((n): n is { key: string; value: string; label: string } => !!n)
    .slice(0, 3)

  const facts = CAPTAIN_QUESTION_ORDER.flatMap((key): { key: CaptainQuestion; body: ReactNode }[] => {
    const value = answers[key]
    // Denizdeki yılları kartta zaten yazıyor.
    if (value == null || (key === 'seaSince' && (seaYears < 1 || numbers.some(n => n.key === 'sea')))) return []
    const text = (chunks: ReactNode) => <b>{chunks}</b>
    if (key === 'seaSince') return [{ key, body: t('facts.seaSince', { count: seaYears }) }]
    if (key === 'bornDecade') return [{ key, body: t(`born.d${answers.bornDecade!}`) }]
    if (key === 'languages') return [{ key, body: t.rich('facts.languages', { value: languageList(answers.languages!, INTL_LOCALE[locale]), b: text }) }]
    return isText(key) ? [{ key, body: t.rich(`facts.${key}`, { value: String(value), b: chunks => <b lang={lang}>{chunks}</b> }) }] : []
  })
  const shown = open ? facts : facts.slice(0, FACT_PREVIEW)
  const replies = stats?.replies ?? null

  // Örnek ilanda anlatılacak bir şey yoksa bölüm hiç çizilmez.
  if (!onMessage && !about && facts.length === 0) return null

  return (
    <section className="sh-ld-sec sh-ld-wide sh-cap" id="kaptan" aria-labelledby="kaptan-baslik">
      <h2 className="sh-ld-h2" id="kaptan-baslik">
        {t('title')}
      </h2>
      <div className="sh-cap-grid">
        <div className="sh-cap-card">
          <div className="sh-cap-sea">
            <svg viewBox="0 0 400 64" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <path d="M0 26c34 0 34-14 67-14s33 14 66 14 34-14 67-14 33 14 67 14 33-14 66-14 34 14 67 14v38H0z" fill="#BFE3F4" />
              <path d="M0 44c25 0 25-11 50-11s25 11 50 11 25-11 50-11 25 11 50 11 25-11 50-11 25 11 50 11 25-11 50-11 25 11 50 11v20H0z" fill="#fff" />
            </svg>
          </div>
          <div className="sh-cap-who">
            <span className="sh-cap-photo">
              <HostAvatar name={name} src={owner.avatarUrl} size={112} />
              <span className="sh-cap-hat">
                <CaptainHat size={24} />
              </span>
            </span>
            <h3>{name}</h3>
            <p>{owner.badge ?? (joined ? t('role') : t('new'))}</p>
          </div>
          {numbers.length > 0 && (
            <dl className="sh-cap-stats">
              {numbers.map(n => (
                <div key={n.key}>
                  <dt>{n.label}</dt>
                  <dd>
                    {n.value}
                    {n.key === 'rating' && <Star size={15} strokeWidth={0} fill="currentColor" aria-hidden="true" />}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="sh-cap-main">
          {about && (
            <p className="sh-cap-about" lang={lang}>
              {about}
            </p>
          )}
          {facts.length > 0 && (
            <ul className="sh-cap-facts" id="kaptan-cevaplar">
              {shown.map(({ key, body }) => {
                const Icon = ICONS[key]
                return (
                  <li key={key}>
                    <Icon size={24} />
                    <span>{body}</span>
                  </li>
                )
              })}
            </ul>
          )}
          {facts.length > FACT_PREVIEW && (
            <button type="button" className="sh-cap-more" aria-expanded={open} aria-controls="kaptan-cevaplar" onClick={() => setOpen(o => !o)}>
              {open ? t('less') : t('more', { name })}
            </button>
          )}
          {!about && facts.length === 0 && <p className="sh-cap-about">{t('empty', { name })}</p>}

          {replies && (
            <p className="sh-cap-reply">
              {t('reply.rate', { rate: replies.rate })}
              {replies.speed && (
                <>
                  <br />
                  {t(`reply.${replies.speed}`)}
                </>
              )}
            </p>
          )}
          {onMessage && (
            <>
              <button type="button" className="sh-ld-outline sh-cap-btn" onClick={onMessage}>
                <MessageCircleMore size={19} strokeWidth={1.8} aria-hidden="true" />
                {t('message')}
              </button>
              <p className="sh-cap-safe">
                <ShieldCheck size={24} />
                <span>{t('safe')}</span>
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

/** "Türkçe, İngilizce ve Almanca" */
function languageList(codes: readonly string[], locale: string): string {
  const names = new Intl.DisplayNames([locale], { type: 'language' })
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(codes.map(code => names.of(code) ?? code))
}
