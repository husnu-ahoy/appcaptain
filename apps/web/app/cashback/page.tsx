import type { Metadata } from 'next'
import { Great_Vibes } from 'next/font/google'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  BadgePercent,
  CalendarCheck,
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  MapPin,
  Sailboat,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import CashbackCalculator from '@/components/cashback/CashbackCalculator'
import GiftFaq from '@/components/gift/GiftFaq'

export const metadata: Metadata = {
  title: 'AhoyBoat Cashback — Her rota bir sonrakini ucuzlatır',
  description:
    'AhoyBoat’ta ilk onaylı kiralamanda %5, sonraki kiralamalarında %15’e varan cashback. Ek ücret yok, başvuru gerekmez.',
  alternates: { canonical: '/cashback' },
}

/**
 * /cashback (12-21 gece, sahibin gönderdiği bir Boğaz turu sayfasının düzeninde; metin, renk ve fotoğraflar
 * bizim): lacivert örtülü tam genişlik fotoğraflı açılış + el yazısı alt başlık, lacivert tanıtım paneli (solda
 * büyük başlık, sağda metin ve oranlar), "Cashback’i nerede kazanırsın?" üç lacivert fotoğraflı kart, ardından
 * hesaplayıcı, adımlar, koşullar, sorular ve lacivert kapanış. Sınıflar sh-cbp- (ahoy-cashback.css).
 */

// El yazısı yalnız bu sayfada, yalnız açılışın alt başlığında (Türkçe harfler için latin-ext).
const script = Great_Vibes({ subsets: ['latin', 'latin-ext'], weight: '400', display: 'swap' })

/** Nerede kazanırsın: sitedeki gerçek bölümler; sayı yok. */
const PLACES: { img: string; alt: string; title: string; rows: { icon: LucideIcon; text: string }[]; text: string; href: string; cta: string }[] = [
  {
    img: '/home/loc-bebek.webp',
    alt: 'Bebek kıyısında yalılar, apartmanlar ve iskeleye bağlı tekneler',
    title: 'İstanbul’da Boğaz turları',
    rows: [
      { icon: MapPin, text: 'Boğaz’ın iki yakası' },
      { icon: Clock, text: 'Saatlik kiralama' },
    ],
    text: 'Kaptanıyla birlikte birkaç saatlik bir Boğaz turu. Tamamlanan her kiralamada tutarın bir kısmı bakiyene döner.',
    href: '/tekne-kiralama?city=' + encodeURIComponent('İstanbul'),
    cta: 'İstanbul teknelerine bak',
  },
  {
    img: '/home/promo-gocek-koylar.webp',
    alt: 'Göcek’te çam ormanlı adaların arasındaki koylarda demirli tekneler',
    title: 'Ege ve Akdeniz’de kiralama',
    rows: [
      { icon: MapPin, text: 'Bodrum, Göcek, Fethiye' },
      { icon: Clock, text: 'Günlük ve haftalık kiralama' },
    ],
    text: 'Koy koy gulet ve yelkenli günleri. Kiralaman tamamlandığında cashback kendiliğinden hesaplanır.',
    href: '/tekne-kiralama',
    cta: 'Tekneleri keşfet',
  },
  {
    img: '/home/promo-deneyim-kutlama.webp',
    alt: 'Bir yelkenlinin güvertesinde kutlama yapan bir grup arkadaş',
    title: 'Deneyimler',
    rows: [
      { icon: Sailboat, text: 'Tekne turları ve aktiviteler' },
      { icon: Wallet, text: 'Bakiyeni burada da kullanırsın' },
    ],
    text: 'Bir deneyim rezervasyonu da cashback kazandırır; biriken bakiyeni sıradaki rezervasyonunda indirim olarak kullanırsın.',
    href: '/deneyimler',
    cta: 'Deneyimlere bak',
  },
]

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: CalendarCheck, title: 'Rezervasyonunu yap', text: 'Tekneni ya da deneyimini seç, rezervasyon talebini AhoyBoat üzerinden gönder.' },
  {
    icon: CircleCheck,
    title: 'Kiralaman tamamlansın',
    text: 'Kaptan talebini onaylayıp ödemen tamamlandığında ve iptal süresi geçtiğinde cashback hesaplanır.',
  },
  {
    icon: Wallet,
    title: 'Bakiyen sıradaki rotanda düşsün',
    text: 'Kazandığın tutar AhoyBoat bakiyene eklenir; bir sonraki uygun rezervasyonunda indirim olarak kullanırsın.',
  },
]

const TERMS = [
  { title: 'Ek ücret yok', text: 'Cashback için fazladan bir şey ödemezsin.' },
  { title: 'Başvuru gerekmez', text: 'Uygun rezervasyonlarda kendiliğinden hesaplanır.' },
  { title: 'Tamamlananlarda geçerli', text: 'Yalnızca geçerli ve tamamlanmış rezervasyonlar için.' },
  { title: 'Oranlar değişebilir', text: 'Kampanya dönemine ve iş ortağına göre güncellenebilir.' },
]

const FAQ = [
  {
    q: 'Cashback ne zaman tanımlanır?',
    a: 'Rezervasyonunun ödemesi tamamlandıktan ve iptal süresi geçtikten sonra, uygun rezervasyonlarda bakiyene eklenir.',
  },
  {
    q: 'Her rezervasyonda aynı oran mı geçerli?',
    a: 'İlk onaylı kiralamanda %5 geçerlidir. İkinci ve sonraki uygun rezervasyonlarında daha yüksek oranlar uygulanabilir; örneğin %15.',
  },
  {
    q: 'İptal veya değişiklikte ne olur?',
    a: 'İptal ve kısmi iade kuralları iş ortağının iptal politikasına göre değişir; cashback yalnızca geçerli ve tamamlanmış rezervasyonlar için hesaplanır.',
  },
  {
    q: 'Bakiyemi nerede kullanırım?',
    a: 'Bakiyeni bir sonraki uygun tekne ya da deneyim rezervasyonunda indirim olarak kullanırsın.',
  },
]

export default function CashbackProgramPage() {
  return (
    <div className="sh-cbp">
      {/* açılış: tam genişlik fotoğraf, lacivert örtü, ortada başlık + el yazısı alt başlık */}
      <section className="sh-cbp-hero" aria-labelledby="cb-title">
        {/* Fotoğraf: Şinasi Müldür, Pexels (30630891; Boğaz Köprüsü ve Çırağan kıyısı) — Pexels Lisansı */}
        <Image className="sh-cbp-hero-img" src="/pages/cashback/kapak.webp" alt="" fill priority sizes="100vw" />
        <div className="sh-cbp-col sh-cbp-hero-copy">
          <h1 id="cb-title">AhoyBoat Cashback</h1>
          <p className={`sh-cbp-script ${script.className}`}>Her rota bir sonrakini ucuzlatır</p>
        </div>
      </section>

      {/* tanıtım: lacivert panel; solda büyük başlık, sağda metin, oranlar ve bağlantı */}
      <section className="sh-cbp-intro" aria-labelledby="cb-intro">
        <div className="sh-cbp-col sh-cbp-intro-panel">
          <div className="sh-cbp-badge">
            <span className="sh-cbp-badge-ico" aria-hidden="true">
              <BadgePercent size={26} strokeWidth={1.9} />
            </span>
            <span>
              <b>AhoyBoat Cashback</b>
              <span>Ek ücret yok, başvuru gerekmez</span>
            </span>
          </div>
          <div className="sh-cbp-intro-grid">
            <h2 id="cb-intro">Her rezervasyonda %15’e varan cashback</h2>
            <div className="sh-cbp-intro-copy">
              <p>
                AhoyBoat’ta tamamlanan her kiralamada tutarın bir kısmı bakiyene döner; sıradaki rotanda indirim olarak kullanırsın.
                Cashback uygun rezervasyonlarda kendiliğinden hesaplanır.
              </p>
              <ul className="sh-cbp-rates" aria-label="Cashback oranları">
                <li>
                  <b>%5</b>
                  <span>İlk onaylı kiralamanda</span>
                </li>
                <li>
                  <b>
                    %15<small>’e varan</small>
                  </b>
                  <span>Sonraki kiralamalarında</span>
                </li>
              </ul>
              <a href="#cb-how" className="sh-cbp-more">
                Nasıl işler? <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* nerede kazanırsın: üç lacivert fotoğraflı kart */}
      <section className="sh-cbp-places" aria-labelledby="cb-places">
        <div className="sh-cbp-col">
          <h2 id="cb-places" className="sh-cbp-h2">
            Cashback’i nerede kazanırsın?
          </h2>
          <ul className="sh-cbp-cards">
            {PLACES.map(p => (
              <li key={p.title}>
                <div className="sh-cbp-card-img">
                  <Image src={p.img} alt={p.alt} fill sizes="(max-width: 1024px) 100vw, 380px" />
                </div>
                <div className="sh-cbp-card-body">
                  <h3>{p.title}</h3>
                  <ul className="sh-cbp-card-rows">
                    {p.rows.map(({ icon: Icon, text }) => (
                      <li key={text}>
                        <Icon size={18} strokeWidth={2} aria-hidden="true" />
                        {text}
                      </li>
                    ))}
                  </ul>
                  <p>{p.text}</p>
                  <Link href={p.href} className="sh-btn sh-btn--white sh-cbp-card-btn">
                    {p.cta}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* hesaplama */}
      <section className="sh-cbp-calc-sect" aria-labelledby="cb-calc">
        <div className="sh-cbp-col">
          <h2 id="cb-calc" className="sh-cbp-h2">
            Ne kadar geri döner?
          </h2>
          <div className="sh-cbp-calc-card">
            <CashbackCalculator />
          </div>
        </div>
      </section>

      {/* nasıl işler */}
      <section id="cb-how" className="sh-cbp-how" aria-labelledby="cb-how-title">
        <div className="sh-cbp-col">
          <h2 id="cb-how-title" className="sh-cbp-h2">
            Nasıl işler?
          </h2>
          <ol className="sh-cbp-steps">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <span className="sh-cbp-step-ico" aria-hidden="true">
                  <Icon size={26} strokeWidth={1.9} />
                </span>
                <span className="sh-cbp-step-num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* koşullar */}
      <section className="sh-cbp-terms-sect" aria-labelledby="cb-terms">
        <div className="sh-cbp-col">
          <h2 id="cb-terms" className="sh-cbp-h2">
            Kısaca koşullar
          </h2>
          <ul className="sh-cbp-terms">
            {TERMS.map(t => (
              <li key={t.title}>
                <span className="sh-cbp-check" aria-hidden="true">
                  <Check size={16} strokeWidth={3} />
                </span>
                <span>
                  <b>{t.title}</b>
                  <span>{t.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* sorular */}
      <section className="sh-cbp-faq" aria-labelledby="cb-faq">
        <div className="sh-cbp-col">
          <h2 id="cb-faq" className="sh-cbp-h2">
            Sorular
          </h2>
          <GiftFaq items={FAQ} />
        </div>
      </section>

      {/* kapanış: tanıtımla aynı lacivert panel */}
      <section className="sh-cbp-end" aria-label="Rezervasyona başla">
        <div className="sh-cbp-col sh-cbp-end-panel">
          <h2>Sıradaki rotan seni bekliyor</h2>
          <p>Tekneni seç, rezervasyonunu yap; cashback kendiliğinden hesaplansın.</p>
          <div className="sh-cbp-actions">
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
              Tekneleri keşfet <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link href="/deneyimler" className="sh-btn sh-btn--glass">
              Deneyimlere bak
            </Link>
          </div>
          <p className="sh-cbp-legal">
            AhoyBoat Cashback oranları ve koşulları kampanya dönemlerine göre değişebilir. Kesin kurallar rezervasyon sırasında ve
            hesap sözleşmende yer alır.
          </p>
        </div>
      </section>
    </div>
  )
}
