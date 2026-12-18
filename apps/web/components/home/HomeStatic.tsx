import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Check, Headset, ShieldCheck, Ship, UserRoundCheck } from 'lucide-react'
import { BOAT_TYPE_ART, DEFAULT_BOAT_ART } from '@/app/tekne-kiralama/BoatTypeArt'
import { Logo } from './Logo'
import { BOAT_TYPES, EXPERIENCES, TRUST_FEATURES } from './content'

/**
 * Tekne tipi kartı: üzerine gelince hafifçe kalkar, sonra arkası döner; arkada tipin kısa tanımı,
 * üç madde ve çizgi tekne (arama filtresindeki çizimlerle aynı). Dokunmatikte ve "hareketi azalt"
 * ayarında dönmez, ön yüz kalır; kartın tamamı yine bağlantıdır.
 */
export function BoatTypeCards() {
  return BOAT_TYPES.map(b => {
    const Art = BOAT_TYPE_ART[b.key] ?? DEFAULT_BOAT_ART
    return (
      <Link key={b.title} href={b.href} className="sh-tcard sh-tcard--flip">
        <div className="sh-tcard-3d">
          <div className="sh-tcard-face sh-tcard-front">
            <div className="sh-tcard-img">
              <Image src={b.img} alt={b.title} fill sizes="(max-width: 860px) 78vw, 296px" />
            </div>
            <h3 className="sh-tcard-title">{b.title}</h3>
            <p className="sh-tcard-meta">{b.meta}</p>
          </div>
          <div className="sh-tcard-face sh-tcard-back" aria-hidden="true">
            <span className="sh-tcard-art">
              <Art />
            </span>
            <p className="sh-tcard-back-title">{b.title}</p>
            <p className="sh-tcard-back-text">{b.back}</p>
            <ul className="sh-tcard-facts">
              {b.facts.map(f => (
                <li key={f}>
                  <Check size={14} strokeWidth={2.4} aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
            <span className="sh-tcard-cta">
              Tekneleri gör <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>
    )
  })
}

/** Deneyim kartı: üzerine gelince fotoğraf yavaşça yaklaşır ve kayar, rozet öne çıkar, başlığın yanında ok belirir. */
export function ExperienceCards() {
  return EXPERIENCES.map(x => (
    <Link key={x.title} href={x.href} className="sh-tcard sh-tcard--xp">
      <div className="sh-tcard-img">
        <span className="sh-badge">{x.badge}</span>
        <Image src={x.img} alt={x.title} fill sizes="(max-width: 860px) 78vw, 296px" />
        <span className="sh-tcard-go" aria-hidden="true">
          <ArrowUpRight size={18} strokeWidth={2.2} />
        </span>
      </div>
      <h3 className="sh-tcard-title">{x.title}</h3>
      <p className="sh-tcard-desc">{x.desc}</p>
    </Link>
  ))
}

export function CashbackCard() {
  return (
    <div className="sh-cash-wrap">
      <div className="sh-container">
        <div className="sh-cash">
          {/* Fotoğraf: kullanıcının gönderdiği ahşap gezi teknesi (12-17). Karadaki tekne kesildi, gövdedeki ad ve numara
              silindi; su çizgisinin altına eski cashback görselinin pruva dalgası (aynalanmış) ve koyu su eklendi.
              12-18: fotoğrafın kenarında kesik kalan baş platformu/korkuluk temizlendi (pruva bandında biter); başka
              teknenin arkasında kalan kıç, içe kıvrılan gölgeli bir ayna kıçla kapatıldı. */}
          <Image
            className="sh-cash-yacht"
            src="/home/cashback-tekne.webp"
            alt="Turkuaz suda ahşap bir gezi teknesi"
            width={1511}
            height={747}
            sizes="(max-width: 860px) 100vw, (max-width: 1199px) 50vw, 780px"
          />
          <div className="sh-cash-copy">
            <div className="sh-cash-brand">
              <Logo />
              <span className="sh-cash-chip">Cashback</span>
            </div>
            <h2 className="sh-cash-title">
              Her onaylı rezervasyonda
              <br />
              %15’e varan cashback
            </h2>
            <p className="sh-cash-desc">
              İlk kiralamada %5’i seç ya da tekrar eden rezervasyonlarda %15 cashback al—bakiye otomatik olarak işlenir.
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
              Ahoy Boat ile yeni
              <br />
              deneyimlere yelken aç
            </h2>
            <p className="sh-disc-desc">Doğrulanmış tekneler, güvenli ödeme ve 7/24 destek ile rezervasyonunu gönül rahatlığıyla tamamla.</p>
            <div className="sh-disc-ctas">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
                Hemen aramıza katıl <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
              <Link href="/neden-ahoy" className="sh-btn sh-btn--glass">
                Neden Ahoy Boat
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

/** Güven bölümü (/neden-ahoy). Ana sayfada bu maddeler keşfet bandının altında. */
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
              <b>Güvenli Rezervasyon, Sorunsuz Deneyim —</b> Doğrulanmış tekneler, güvenli ödeme ve 7/24 destek ile Ahoy Boat’ta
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
