import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Headset, ShieldCheck, Ship, UserRoundCheck } from 'lucide-react'
import { Logo } from './Logo'
import { TRUST_FEATURES } from './content'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'

export { BoatTypeCards, ExperienceCards } from './TypeCards'

export function CashbackCard() {
  return (
    <div className="sh-cash-wrap">
      <div className="sh-container">
        <div className="sh-cash">
          {/* Görsel: kullanıcının Figma'da ürettirdiği flybridge motoryat (12-19), şeffaf PNG'den webp'e çevrildi;
              pruva dosyada sola bakar, CSS aynalar. Önceki sürümler (ahşap tekne, Pexels kesimi) git'te. */}
          <Image
            className="sh-cash-yacht"
            src="/home/cashback-tekne.webp"
            alt="Denizde seyreden flybridge motoryat"
            width={2640}
            height={1132}
            sizes="(max-width: 860px) 100vw, (max-width: 1199px) 50vw, 780px"
          />
          <div className="sh-cash-copy">
            <div className="sh-cash-brand">
              <Logo />
              <span className="sh-cash-chip">Cashback</span>
            </div>
            {/* "%10’a varan" logodaki "ahoy!" gibi eğik turkuaz hap; kalan yazı logodaki "boat" lacivertinde */}
            <h2 className="sh-cash-title sh-cash-title--brand">
              Rezervasyonlarına özel
              <br />
              <span className="sh-cash-hl">%10’a varan</span> cashback avantajı
            </h2>
            <p className="sh-cash-desc">
              Senin için avantajlı bir rezervasyon sistemi geliştirdik. İster bugün tasarruf et, ister bir sonraki rezervasyonun için daha fazlasını kazan.
            </p>
            <Link href="/cashback" className="sh-btn sh-btn--white">
              Cashback’i keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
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
  return (
    <div className="sh-disc-wrap" id="neden-ahoy">
      <div className="sh-container">
        <div className="sh-disc sh-disc--trust">
          <Image src="/home/discover.webp" alt="" fill sizes="(max-width: 860px) 100vw, 1280px" />
          <div className="sh-disc-body">
            <h2 className="sh-disc-title">
              AhoyBoat ile
              <br />
              denize bir adım daha yakın.
            </h2>
            <p className="sh-disc-desc">Doğrulanmış tekneler, güvenli ödeme ve 7/24 destek ile rezervasyonunu gönül rahatlığıyla tamamla.</p>
            <div className="sh-disc-ctas">
              {/* Kaptanlar için: üst menüdeki "Kaptan Paneli" ile aynı adres (partner.ahoyboat.com) */}
              <a href={CAPTAIN_APP_URL} className="sh-btn sh-btn--white">
                Hemen aramıza katıl <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </a>
              <Link href="/neden-ahoy" className="sh-btn sh-btn--glass">
                Neden AhoyBoat
              </Link>
            </div>
          </div>
          <ul className="sh-disc-trust">
            {TRUST_FEATURES.map(f => {
              const Icon = TRUST_ICONS[f.icon]
              return (
                <li key={f.title}>
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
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
  return (
    <section className="sh-sect sh-sect--cream sh-trust-wrap" id="neden-ahoy" aria-labelledby="trust-title">
      <div className="sh-container">
        <div className="sh-trust">
          <Image className="sh-trust-yacht" src="/home/trust-yacht-clean.webp" alt="" width={589} height={397} />
          <div className="sh-trust-copy">
            <h2 className="sh-trust-title" id="trust-title">
              Deniz deneyiminizi
              <br />
              zahmetsiz hale getiriyoruz.
            </h2>
            <p className="sh-trust-desc">
              <b>Güvenli Rezervasyon, Sorunsuz Deneyim —</b> Doğrulanmış tekneler, güvenli ödeme ve 7/24 destek ile AhoyBoat’ta
              rezervasyonunu gönül rahatlığıyla tamamla.
            </p>
          </div>
          <div className="sh-trust-list">
            {TRUST_FEATURES.map(f => {
              const Icon = TRUST_ICONS[f.icon]
              return (
                <div key={f.title} className="sh-tfeat">
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                  <h3 className="sh-tfeat-title">{f.title}</h3>
                  <p className="sh-tfeat-desc">{f.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
