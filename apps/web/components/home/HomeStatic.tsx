import { useTranslations } from 'next-intl'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { ArrowRight, Headset, ShieldCheck, Ship, UserRoundCheck } from 'lucide-react'
import { Logo } from './Logo'
import { TRUST_FEATURES } from './content'
import JoinButton from './JoinButton'
import CashbackBoat from './CashbackBoat'
import { HomeImage } from './HomeImages'

export { BoatTypeCards, ExperienceCards } from './TypeCards'

export function CashbackCard() {
  const t = useTranslations('home.cashback')
  return (
    <div className="sh-cash-wrap">
      <div className="sh-container">
        <div className="sh-cash">
          {/* Görsel: kullanıcının Figma'da ürettirdiği flybridge motoryat (12-19), şeffaf PNG'den webp'e çevrildi;
              pruva dosyada sola bakar, CSS aynalar. Önceki sürümler (ahşap tekne, Pexels kesimi) git'te. */}
          <CashbackBoat />
          <div className="sh-cash-copy">
            <div className="sh-cash-brand">
              <Logo />
              <span className="sh-cash-chip">Cashback</span>
            </div>
            {/* "%10’a varan" logodaki "ahoy!" gibi eğik turkuaz hap; kalan yazı logodaki "boat" lacivertinde */}
            <h2 className="sh-cash-title sh-cash-title--brand">
              {t.rich('title', { br: () => <br />, hl: text => <span className="sh-cash-hl">{text}</span> })}
            </h2>
            <p className="sh-cash-desc">
              {t('text')}
            </p>
            <Link href="/cashback" className="sh-btn sh-btn--white">
              {t('cta')} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

const TRUST_ICONS = { shield: ShieldCheck, ship: Ship, headset: Headset, user: UserRoundCheck }

/** Keşfet bandı: fotoğraf, başlık ve butonlar; altında güven maddeleri (eski ayrı güven bölümü buraya taşındı). */
export function DiscoverBanner() {
  const t = useTranslations('home.discover')
  const trust = useTranslations('home.trust')
  return (
    <div className="sh-disc-wrap" id="neden-ahoy">
      <div className="sh-container">
        <div className="sh-disc sh-disc--trust">
          <HomeImage place="discover" alt="" fill sizes="(max-width: 860px) 100vw, 1280px" />
          <div className="sh-disc-body">
            <h2 className="sh-disc-title">
              {t.rich('title', { br: () => <br /> })}
            </h2>
            <p className="sh-disc-desc">{t('text')}</p>
            <div className="sh-disc-ctas">
              {/* Müşteri kayıt penceresini açar (giriş yapmış üyeyi hesabına götürür) */}
              <JoinButton />
              <Link href="/neden-ahoy" className="sh-btn sh-btn--glass">
                {t('why')}
              </Link>
            </div>
          </div>
          <ul className="sh-disc-trust">
            {TRUST_FEATURES.map(f => {
              const Icon = TRUST_ICONS[f.icon]
              return (
                <li key={f.key}>
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                  <h3>{trust(`${f.key}.title`)}</h3>
                  <p>{trust(`${f.key}.text`)}</p>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}

/** Güven bölümü (eskiden /neden-ahoy). Ana sayfada bu maddeler keşfet bandının altında. */
export function TrustBlock() {
  const t = useTranslations('home.trust')
  return (
    <section className="sh-sect sh-sect--cream sh-trust-wrap" id="neden-ahoy" aria-labelledby="trust-title">
      <div className="sh-container">
        <div className="sh-trust">
          <Image className="sh-trust-yacht" src="/home/trust-yacht-clean.webp" alt="" width={589} height={397} />
          <div className="sh-trust-copy">
            <h2 className="sh-trust-title" id="trust-title">
              {t.rich('title', { br: () => <br /> })}
            </h2>
            <p className="sh-trust-desc">
              {t.rich('text', { b: text => <b>{text}</b> })}
            </p>
          </div>
          <div className="sh-trust-list">
            {TRUST_FEATURES.map(f => {
              const Icon = TRUST_ICONS[f.icon]
              return (
                <div key={f.key} className="sh-tfeat">
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                  <h3 className="sh-tfeat-title">{t(`${f.key}.title`)}</h3>
                  <p className="sh-tfeat-desc">{t(`${f.key}.text`)}</p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
