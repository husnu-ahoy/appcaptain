import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Anchor, ArrowRight, Eye, Headset, MessageCircle, ShieldCheck, Waves } from 'lucide-react'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import {
  CashbackArt,
  CoastArt,
  ContactArt,
  LifebuoyIcon,
  SeasArt,
  SupportArt,
  ValuesPhone,
} from '@/components/pages/AboutArt'

export const metadata: Metadata = {
  title: 'Neden Ahoy Boat? — Güvenle tekne kirala',
  description:
    'Ahoy; güvenilir kaptanları ve deniz tutkunlarını tek platformda buluşturarak tekne kiralamayı ve deniz deneyimlerini kolay, şeffaf ve güvenli hale getirir.',
}

/**
 * /neden-ahoy (2026-12-20'de /hakkimizda ile yer değiştirdi): /hakkimizda ile aynı sade panel dili
 * (sh-pc- sınıfları), ana sayfa ölçüsünde yazılar (sh-pc--compact). Bölümler sırayla bir resimli, bir
 * yazılı: kıyı fotoğrafından beyaza eriyen açılış, sade ikili ızgarada değerler + canlı sitenin
 * ekranıyla eğik telefon, ufukta gulet olan "Neden varız?" paneli, gri şeritte metin + hareketli resimli rakamlar
 * (components/pages/AboutArt), iki büyük fotoğraflı kart, rota kartları ve en altta dalgalı gri
 * iletişim şeridi.
 */

/** Rakamlar: hareketli yuvarlak resim + kalın giriş. */
const FACTS = [
  { art: CoastArt, lead: '8.333 km', text: 'Türkiye’nin kıyı şeridi.' },
  { art: SeasArt, lead: '4 deniz', text: 'Karadeniz, Marmara, Ege ve Akdeniz.' },
  { art: CashbackArt, lead: '%15 cashback', text: 'Onaylı rezervasyonlarda.' },
  { art: SupportArt, lead: '7/24 destek', text: 'Türkçe ve İngilizce.' },
]

const VALUES = [
  { icon: ShieldCheck, title: 'Önce güven', text: 'Her ilan yayına girmeden önce incelenir; belgeler ve koşullar açıkça paylaşılır.' },
  { icon: Eye, title: 'Şeffaflık', text: 'Fiyatı, dahil olanları ve kuralları rezervasyondan önce görürsün. Sürpriz yok.' },
  { icon: Waves, title: 'Denize saygı', text: 'Koyları ve deniz yaşamını koruyan, sorumlu bir deniz turizmini destekliyoruz.' },
  { icon: Anchor, title: 'Yerel kaptanlar', text: 'Bölgesini en iyi tanıyan kaptanların işlerini büyütmelerine destek oluyoruz.' },
]

/** Fotoğraflı rota kartları; kalanlar altta yazıyla. */
const ROUTE_CARDS = [
  { name: 'Göcek', region: 'Fethiye, Muğla', image: '/home/loc-gocek.webp' },
  { name: 'Bodrum', region: 'Muğla', image: '/home/hero-bodrum-koy.webp' },
  { name: 'Fethiye', region: 'Muğla', image: '/home/loc-fethiye.webp' },
  { name: 'Kaş', region: 'Antalya', image: '/home/loc-kas.webp' },
]
const ROUTES_MORE = ['Marmaris', 'Çeşme', 'Antalya']

const routeHref = (r: string) => `/tekne-kiralama?city=${encodeURIComponent(r)}`

export default function NedenAhoyPage() {
  return (
    <div className="sh-pc sh-pc--compact">
      {/* ---------- açılış: fotoğraf beyaza erir ---------- */}
      <section className="sh-pc-panel sh-pc-fade sh-pc-fade--hero" aria-labelledby="hk-title">
        <div className="sh-pc-fade-photo">
          {/* Fotoğraf: Unsplash (c9XeS3QGhJg, Artem Bryzgalov; Ölüdeniz, Fethiye) — Unsplash Lisansı, 3200 px */}
          <Image src="/pages/neden-oludeniz.webp" alt="Çam ormanlı dağların arasında turkuaz bir lagün, kumsal ve demirli yatlar" fill priority sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-fade-body">
          <div className="sh-pc-head sh-pc-head--center">
            <p className="sh-pc-kicker">Neden Ahoy Boat?</p>
            <h1 className="sh-pc-h1 sh-pc-h1--duo" id="hk-title">
              <span className="l1">Mavi kıyıları</span> <span className="l2">herkes için açıyoruz.</span>
            </h1>
            <p className="sh-pc-lede">Ahoy, Türkiye’nin dört bir yanındaki kaptanları ve deniz tutkunlarını tek bir güvenilir platformda buluşturur.</p>
            <div className="sh-pc-ctas sh-pc-ctas--center">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
                Tekneleri keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
              <Link href="/hakkimizda" className="sh-btn sh-btn--white">
                Hakkımızda <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- değerler: sade ikili ızgara (ikon, başlık, metin) + eğik telefon ---------- */}
      <section className="sh-pc-panel sh-pc-vals" aria-labelledby="hk-values">
        <div className="sh-container sh-pc-vals-grid">
          <div className="sh-pc-vals-main">
            <p className="sh-pc-kicker">Değerlerimiz</p>
            <h2 className="sh-pc-h2" id="hk-values">
              Bu dört ilkeye bağlı kalıyoruz
            </h2>
            <p className="sh-pc-sub">Her kararımızda ve her yeni özellikte, misafirler ve kaptanlar için.</p>
            <ul className="sh-pc-vgrid">
              {VALUES.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={30} strokeWidth={1.5} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="sh-pc-vals-side">
            <ValuesPhone />
          </div>
        </div>
      </section>

      {/* ---------- neden varız: ufukta gulet ---------- */}
      <section className="sh-pc-panel sh-pc-sea sh-pc-sea--story" aria-labelledby="hk-why">
        <div className="sh-pc-sea-photo">
          {/* Fotoğraf: Unsplash (TH2cSJMA4ik deniz + P-zqfT6y6dc gulet, kesilip birleştirildi) — Unsplash Lisansı */}
          <Image src="/pages/hakkimizda-gulet.webp" alt="Açık denizde, ufukta seyreden ahşap bir gulet" fill sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-sea-body">
          <p className="sh-pc-kicker">Hikâyemiz</p>
          <h2 className="sh-pc-h2" id="hk-why">
            Neden varız?
          </h2>
          <p className="sh-pc-big">
            Denize açılmak bir ayrıcalık değil, herkesin yaşayabileceği bir deneyim olmalı. Biz bu deneyimi bir otel rezervasyonu kadar kolay hale
            getirmek için çalışıyoruz.
          </p>
        </div>
      </section>

      {/* ---------- hikâyenin devamı + rakamlar: gri şerit, solda metin, sağda hareketli resimler ---------- */}
      <section className="sh-pc-panel sh-pc-facts" aria-label="Hikâyemizin devamı ve rakamlar">
        <div className="sh-container sh-pc-facts-grid">
          <div className="sh-pc-facts-story">
            <p>
              Doğru tekneyi bulmak, kaptanla anlaşmak, fiyatı ve koşulları netleştirmek çoğu zaman telefon trafiği ve belirsizlik demek. Ahoy’da ilanlar
              incelenir, koşullar baştan yazılıdır, ödeme ise ancak kaptan onayından sonra alınır.
            </p>
            <p>
              Kaptanlar için de aynı kolaylığı istiyoruz: teknesini kolayca listeleyen, takvimini ve taleplerini tek panelden yöneten yerel
              işletmeler.
            </p>
            <p className="sh-pc-facts-sign">— Ahoy ekibi</p>
          </div>
          <ul className="sh-pc-facts-list" aria-label="Rakamlarla Ahoy">
            {FACTS.map(({ art: Art, lead, text }) => (
              <li key={lead}>
                <Art />
                <p>
                  <strong>{lead}</strong>: {text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- misafirler & kaptanlar: iki büyük fotoğraflı kart ---------- */}
      <section className="sh-pc-sect" aria-labelledby="hk-sides">
        <div className="sh-container">
          <div className="sh-pc-head">
            <h2 className="sh-pc-h2" id="hk-sides">
              Denizin iki yakası
            </h2>
          </div>
          <div className="sh-pc-duo">
            <Link href="/tekne-kiralama" className="sh-pc-duo-card sh-pc-duo-card--photo">
              {/* Fotoğraf: Unsplash (JfPORQBpjIM) — Unsplash Lisansı */}
              <Image src="/pages/hakkimizda-misafir.webp" alt="" fill sizes="(max-width: 900px) 100vw, 640px" />
              <span className="sh-pc-duo-body">
                <span className="sh-pc-duo-label">Misafirler için</span>
                <span className="sh-pc-duo-title">Hayalindeki tekne, birkaç tıkla.</span>
                <span className="sh-pc-duo-text">Misafirlere güvenli bir rezervasyon.</span>
                <span className="sh-btn sh-btn--white sh-pc-duo-cta">
                  Tekneleri keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </span>
              </span>
            </Link>
            <a href={CAPTAIN_APP_URL} className="sh-pc-duo-card sh-pc-duo-card--tint">
              {/* Fotoğraf: Unsplash (KVplfdO4UkM; arka plandaki küçük bayraklar kadraj/rötuşla çıkarıldı) — Unsplash Lisansı */}
              <Image src="/pages/hakkimizda-kaptan.webp" alt="" fill sizes="(max-width: 900px) 100vw, 640px" />
              <span className="sh-pc-duo-body">
                <span className="sh-pc-duo-label">Kaptanlar için</span>
                <span className="sh-pc-duo-title">Tekneni listele, takvimini doldur.</span>
                <span className="sh-pc-duo-text">Kaptanlara işlerini büyütecek araçlar.</span>
                <span className="sh-btn sh-btn--white sh-pc-duo-cta">
                  Kaptan paneline git <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </span>
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* ---------- popüler rotalar ---------- */}
      <section className="sh-pc-sect sh-pc-sect--routes" aria-labelledby="hk-routes">
        <div className="sh-container">
          <div className="sh-pc-head sh-pc-head--center">
            <h2 className="sh-pc-h2" id="hk-routes">
              Popüler rotalar
            </h2>
          </div>
          <ul className="sh-pc-routes">
            {ROUTE_CARDS.map(r => (
              <li key={r.name}>
                <Link href={routeHref(r.name)} className="sh-pc-route">
                  <Image src={r.image} alt="" fill sizes="(max-width: 640px) 70vw, (max-width: 1000px) 45vw, 300px" />
                  <span className="sh-pc-route-text">
                    <span className="sh-pc-route-name">{r.name}</span>
                    <span className="sh-pc-route-region">{r.region}</span>
                  </span>
                  <span className="sh-btn sh-btn--white sh-pc-route-cta">Tekneleri gör</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="sh-pc-routes-more">
            <span>Ayrıca:</span>
            {ROUTES_MORE.map(r => (
              <Link key={r} href={routeHref(r)}>
                {r}
              </Link>
            ))}
          </p>
          <div className="sh-center">
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
              Tüm tekneleri gör <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- iletişim: dalgalı gri şerit, solda alttan yükselen telefon çizimi ---------- */}
      <section className="sh-pc-call" id="iletisim" aria-labelledby="hk-contact">
        <div className="sh-container sh-pc-call-grid">
          <div className="sh-pc-call-art">
            <ContactArt />
          </div>
          <div className="sh-pc-call-copy">
            <LifebuoyIcon />
            <h2 className="sh-pc-h2" id="hk-contact">
              Bize ulaş
            </h2>
            <p className="sh-pc-sub">Rezervasyon, iş birliği ya da merak ettiğin her şey için buradayız.</p>
            <div className="sh-pc-call-actions">
              <a href="tel:08504339070" className="sh-btn sh-btn--navy">
                <Headset size={18} strokeWidth={1.8} aria-hidden="true" />
                <span className="sh-pc-btn-note">Çağrı merkezi</span> 0850 433 9070
              </a>
              <a href="https://wa.me/908504339071" className="sh-btn sh-btn--white">
                <MessageCircle size={18} strokeWidth={1.8} aria-hidden="true" />
                <span className="sh-pc-btn-note">WhatsApp destek hattı</span> 0850 433 9071
              </a>
            </div>
            <a href={CAPTAIN_APP_URL} className="sh-pc-call-captain">
              Kaptan mısın? <b>İlanını oluştur</b> <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

    </div>
  )
}
