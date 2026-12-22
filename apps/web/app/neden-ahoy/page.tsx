import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Headset, MessageCircle } from 'lucide-react'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import {
  CaptainsArt,
  CashbackArt,
  ClarityArt,
  CoastArt,
  ContactArt,
  LifebuoyIcon,
  SeaCareArt,
  SeasArt,
  SupportArt,
  TrustArt,
  ValuesPhone,
} from '@/components/pages/AboutArt'

export const metadata: Metadata = {
  title: 'Neden AhoyBoat? — Tekne kiralama ve deniz deneyimleri',
  description:
    'İncelenmiş ilanlar, baştan belli koşullar, kişiselleştirilebilir rezervasyon ve indirim ya da cashback seçeneği: AhoyBoat’u tercih etmen için somut nedenler.',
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
  { art: SeaCareArt, lead: 'Denize saygı', text: 'kıyıları ve deniz yaşamını gözeten bir yaklaşım.' },
  { art: SeasArt, lead: 'Farklı tekneler', text: 'motoryat, yelkenli, gulet ve katamaran.' },
  { art: CashbackArt, lead: '%10 cashback', text: 'ya da anında %4 indirim.' },
  { art: SupportArt, lead: '7/24 destek', text: 'telefon ve WhatsApp ile.' },
]

/** Değerler: rakamlardaki resimlerle aynı dilde dört çizim (12-21, sahibin isteği); kart yok, tek zemin. */
const VALUES = [
  { art: TrustArt, title: 'İncelenmiş ilanlar', text: 'Kaptanlar tekne belgelerini yükler; ilanlar ekibimiz inceledikten sonra yayına girer.' },
  { art: ClarityArt, title: 'Baştan belli koşullar', text: 'Fiyata dahil olanları, tekne kurallarını ve iptal politikasını talep göndermeden önce görürsün.' },
  { art: CoastArt, title: 'Tekne de var, deneyim de', text: 'İster tekneni kirala ister hazır bir tura, atölyeye ya da etkinliğe katıl.' },
  { art: CaptainsArt, title: 'Kaptanla doğrudan iletişim', text: 'Sorunu rezervasyondan önce kaptana yazar, yanıtı Mesajlar sayfandan takip edersin.' },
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
          {/* Fotoğraf: Pexels 13075516 (Marmaris'te yelken yarışı) — Pexels Lisansı. Önceki Ölüdeniz fotoğrafı 12-22'de ana sayfanın ilk kapağı oldu. */}
          <Image src="/pages/neden-marmaris-yelken.webp" alt="Ormanlı dağların önünde, küçük bir adanın çevresinde seyreden rengârenk yelkenliler" fill priority sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-fade-body">
          <div className="sh-pc-head sh-pc-head--center">
            <h1 className="sh-pc-h1 sh-pc-h1--duo" id="hk-title">
              <span className="l1">Seçmesi kolay,</span> <span className="l2">koşulları açık.</span>
            </h1>
            <p className="sh-pc-lede">Farklı tekne ve deneyim seçeneklerini karşılaştır, planını kendine göre düzenle, rezervasyonunu ne bekleyeceğini bilerek yap.</p>
          </div>
        </div>
      </section>

      {/* ---------- değerler: sade ikili ızgara (ikon, başlık, metin) + eğik telefon ---------- */}
      <section className="sh-pc-panel sh-pc-vals" aria-labelledby="hk-values">
        <div className="sh-container sh-pc-vals-grid">
          <div className="sh-pc-vals-main">
            <p className="sh-pc-kicker">Neyi farklı yapıyoruz?</p>
            <h2 className="sh-pc-h2" id="hk-values">
              AhoyBoat’u seçmen için dört neden
            </h2>
            <p className="sh-pc-sub">Aramaya başladığın andan rezervasyonuna kadar işini kolaylaştıran somut farklar.</p>
            <ul className="sh-pc-vgrid">
              {VALUES.map(({ art: Art, title, text }) => (
                <li key={title}>
                  <Art />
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
          <p className="sh-pc-kicker">Kişiselleştirilebilir rezervasyon</p>
          <h2 className="sh-pc-h2" id="hk-why">
            Planı sen yaparsın
          </h2>
          <p className="sh-pc-big">
            Tarihini, süreni ve kişi sayını seç. Teknede sunuluyorsa menü, paket ve ek hizmetleri rezervasyonuna ekle; gün senin istediğin gibi
            şekillensin.
          </p>
        </div>
      </section>

      {/* ---------- hikâyenin devamı + rakamlar: gri şerit, solda metin, sağda hareketli resimler ---------- */}
      <section className="sh-pc-panel sh-pc-facts" aria-label="Ödeme, avantajlar ve öne çıkanlar">
        <div className="sh-container sh-pc-facts-grid">
          <div className="sh-pc-facts-story">
            <p>
              Rezervasyon talebi göndermek ücretsizdir. Tekne kiralarken ödeme, kaptan talebini onayladıktan sonra alınır. “Anında rezervasyon” etiketli teknelerde
              onay beklemezsin.
            </p>
            <p>
              Avantajını da sen seçersin: ister bugünkü rezervasyonunda %4 indirim, ister bir sonrakinde kullanmak üzere %10 cashback. Tekne kiralamaları da
              deneyimler de sisteme dahildir.
            </p>
            <p className="sh-pc-facts-sign">— AhoyBoat ekibi</p>
          </div>
          <ul className="sh-pc-facts-list" aria-label="Öne çıkanlar">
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
                <span className="sh-pc-duo-title">Sana uyan tekneyi bul.</span>
                <span className="sh-pc-duo-text">Karşılaştır, kaptana sor, talebini gönder.</span>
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
                <span className="sh-pc-duo-title">Tekneni listele, işini tek yerden yönet.</span>
                <span className="sh-pc-duo-text">İlan, takvim, talep ve mesajlar aynı panelde.</span>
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
              Nereden başlamak istersin?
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
            <p className="sh-pc-sub">Karar vermeden önce sormak istediğin bir şey varsa ekibimiz yardımcı olur.</p>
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
