import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ClipboardCheck, FileText, MessageCircle, Phone, Plus, Sailboat, Search, Send, WalletCards } from 'lucide-react'
import WhyPanorama from '@/components/pages/WhyPanorama'
import { SitePhone } from '@/components/pages/AboutArt'

export const metadata: Metadata = {
  title: 'Hakkımızda — AhoyBoat',
  description:
    'Doğrulanmış kaptanlar, incelenmiş ilanlar, kaptan onayından sonra ödeme ve %15’e varan cashback ile AhoyBoat’ta tekne kiralamak neden daha kolay ve güvenli?',
}

/**
 * /hakkimizda (2026-12-20'de /neden-ahoy ile yer değiştirdi): yuvarlak köşeli, kenardan kenara
 * panellerle sade bir düzen (sh-pc- sınıfları, /neden-ahoy ile ortak). İstanbul panoraması, kumsal fotoğrafı üstünde buzlu cam başlık kartı,
 * mavi şeritte canlı sitenin telefon ekranlarıyla üç söz, koy fotoğrafından beyaza eriyen
 * "Nasıl çalışır?", soluk logolu cashback paneli, sık sorulanlar ve açık deniz kapanışı.
 */

const PROMISES = [
  {
    icon: ClipboardCheck,
    title: 'İncelenmiş ilanlar',
    text: 'Her ilan yayına girmeden önce ekibimiz tarafından incelenir; ruhsat ve sigorta belgeleri AhoyBoat’a yüklenir.',
  },
  {
    icon: WalletCards,
    title: 'Ödeme onaydan sonra',
    text: 'Talep gönderirken hiçbir ücret ödemezsin. Ödeme, kaptan talebini onayladıktan sonra alınır.',
  },
  {
    icon: FileText,
    title: 'Açık koşullar',
    text: 'Fiyat, fiyata dahil olanlar, iptal politikası ve tekne kuralları rezervasyondan önce ilanda yazar.',
  },
]

const STEPS = [
  { icon: Search, title: 'Tekneni keşfet', text: 'Lokasyona, tekne tipine ve bütçene göre filtrele; ilanları fotoğraf, imkan ve koşullarıyla karşılaştır.' },
  { icon: MessageCircle, title: 'Kaptana sor', text: 'Aklına takılanı rezervasyondan önce kaptana mesajla sor, yanıtını Mesajlar sayfasından takip et.' },
  { icon: Send, title: 'Talebini gönder', text: 'Tarihini ve kişi sayısını seç, talebini ilet. Bu aşamada hiçbir ödeme yapmazsın.' },
  { icon: Sailboat, title: 'Denize açıl', text: 'Kaptan onaylayınca rezervasyonun kesinleşir. Gerisi güneş, deniz ve rüzgâr.' },
]

const FAQ = [
  {
    q: 'Rezervasyonum nasıl kesinleşiyor?',
    a: 'Tarihini ve kişi sayısını seçip talep gönderirsin. Kaptan talebini onayladığında rezervasyonun kesinleşir. “Anında rezervasyon” etiketli teknelerde onay beklemeden kesinleşir.',
  },
  {
    q: 'Ödeme ne zaman alınıyor?',
    a: 'Talep gönderirken ödeme yapmazsın. Kaptan talebini onayladıktan sonra, ilanda yazan ödeme koşuluna göre (ör. %20 ön ödeme) ödeme alınır.',
  },
  {
    q: 'Kaptanlar ve tekneler nasıl doğrulanıyor?',
    a: 'Kaptanlar ilan yayınlanmadan önce ruhsat ve sigorta gibi tekne belgelerini AhoyBoat’a yükler. İlanlar ekibimiz tarafından incelendikten sonra yayına alınır.',
  },
  {
    q: 'İptal etmem gerekirse ne olur?',
    a: 'Her ilanda kaptanın belirlediği iptal politikası (esnek, orta veya katı) geçerlidir ve ilan sayfasında yazar. Bir sorun yaşarsan destek ekibimiz yanındadır.',
  },
  {
    q: 'Cashback nasıl çalışıyor?',
    a: 'Onaylanan rezervasyonlarda tutarın %5 ile %15 arası AhoyBoat bakiyene eklenir; bir sonraki kiralamanda kullanabilirsin.',
  },
  {
    q: 'Rezervasyondan önce kaptanla konuşabilir miyim?',
    a: 'Evet. İlan sayfasındaki “Kaptana mesaj gönder” ile soru sorabilir, yanıtları Mesajlar sayfasından takip edebilirsin.',
  },
]

export default function HakkimizdaPage() {
  return (
    <div className="sh-pc">
      {/* ---------- açılış: İstanbul panoraması + ortalı başlık ---------- */}
      <WhyPanorama />

      {/* ---------- giriş: kumsal fotoğrafı üstünde buzlu cam kart ---------- */}
      <section className="sh-pc-panel sh-pc-frost" aria-labelledby="na-title">
        <div className="sh-pc-frost-photo">
          {/* Fotoğraf: Unsplash (a1sw1TdEP5g, Süleyman Coşkun) — Unsplash Lisansı */}
          <Image src="/pages/neden-sahil.webp" alt="Havadan görünen kumsal ve turkuaz deniz" fill sizes="100vw" />
        </div>
        <div className="sh-container">
          <div className="sh-pc-frost-card">
            <p className="sh-pc-kicker sh-pc-kicker--caps">Hakkımızda</p>
            <h1 className="sh-pc-h1" id="na-title">
              Denize açılmanın en güvenli yolu.
            </h1>
            <span className="sh-pc-wave-rule" aria-hidden="true" />
            <p className="sh-pc-lede">Doğrulanmış kaptanlar, incelenmiş ilanlar ve açık koşullarla tekne kiralamak artık bir otel rezervasyonu kadar kolay.</p>
            <div className="sh-pc-ctas sh-pc-ctas--center">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
                Tekneleri keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
              <a href="#nasil-calisir" className="sh-pc-textlink">
                Nasıl çalışır?
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- üç söz: mavi şerit, solda canlı sitenin telefon ekranları ---------- */}
      <section className="sh-pc-band-wrap" aria-labelledby="na-promises">
        <div className="sh-pc-band">
          <div className="sh-container sh-pc-band-grid">
            <div className="sh-pc-band-phones" role="img" aria-label="ahoyboat.com telefondan: ana sayfa, cashback kartı ve İstanbul haritası">
              <SitePhone src="/pages/neden-site-harita.webp" className="is-back" />
              <SitePhone src="/pages/neden-site-cashback.webp" className="is-mid" />
              <SitePhone src="/pages/hakkimizda-site-telefon.webp" className="is-front" />
            </div>
            <div className="sh-pc-band-copy">
              <span className="sh-pc-band-icon">
                <Image src="/brand/ahoy-mark.png" alt="" width={1244} height={547} sizes="64px" />
              </span>
              <h2 className="sh-pc-band-title" id="na-promises">
                Tekne kiralamak; doğru kaptanı bulmak, fiyatı netleştirmek ve içinin rahat etmesi demek. <span>AhoyBoat bu üçünü tek yerde topluyor.</span>
              </h2>
            </div>
            <ul className="sh-pc-band-list">
              {PROMISES.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <span className="sh-pc-band-ico" aria-hidden="true">
                    <Icon size={24} strokeWidth={1.7} />
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- nasıl çalışır: koy fotoğrafı beyaza erir ---------- */}
      <section className="sh-pc-panel sh-pc-fade" id="nasil-calisir" aria-labelledby="na-how">
        <div className="sh-pc-fade-photo">
          {/* Fotoğraf: Unsplash (6RsTNfL8RI8; fotoğrafçının etiketi: Ağıl Koyu, Bozburun) — Unsplash Lisansı */}
          <Image src="/pages/neden-koy.webp" alt="Havadan bir koy ve kıyı boyunca demirli tekneler" fill sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-fade-body">
          <div className="sh-pc-head sh-pc-head--center">
            <h2 className="sh-pc-h2" id="na-how">
              Nasıl çalışır?
            </h2>
            <p className="sh-pc-sub">Keşfetmekten demir almaya kadar dört adım.</p>
          </div>
          <ol className="sh-pc-cols sh-pc-cols--4 sh-pc-cols--center">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <Icon className="sh-pc-cols-ico" size={34} strokeWidth={1.2} aria-hidden="true" />
                <span className="sh-pc-cols-num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- cashback: soluk logolu lacivert panel ---------- */}
      <section className="sh-pc-panel sh-pc-brand" aria-labelledby="na-cash">
        <Image className="sh-pc-brand-mark" src="/brand/ahoy-mark-line.png" alt="" width={1600} height={712} sizes="760px" />
        <div className="sh-container sh-pc-brand-grid">
          <div className="sh-pc-brand-copy">
            <p className="sh-pc-kicker">AhoyBoat Cashback</p>
            <h2 className="sh-pc-h2" id="na-cash">
              Her onaylı rezervasyonda %15’e varan cashback
            </h2>
            <p className="sh-pc-sub">Onaylanan rezervasyonlarda tutarın %5 ile %15 arası AhoyBoat bakiyene eklenir; bir sonraki kiralamanda kullanabilirsin.</p>
            <div className="sh-pc-ctas">
              <Link href="/cashback" className="sh-btn sh-btn--white">
                Cashback’i keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- sık sorulanlar ---------- */}
      <section className="sh-pc-sect" aria-labelledby="na-faq">
        <div className="sh-container sh-pc-faq">
          <div>
            <h2 className="sh-pc-h2" id="na-faq">
              Sık sorulan sorular
            </h2>
            <p className="sh-pc-sub">Rezervasyon, ödeme ve iptal hakkında merak edilenler.</p>
            <div className="sh-pc-help">
              <a href="https://wa.me/908504339071">
                <MessageCircle size={18} strokeWidth={1.7} aria-hidden="true" /> WhatsApp’tan yaz
              </a>
              <a href="tel:08504339070">
                <Phone size={18} strokeWidth={1.7} aria-hidden="true" /> 0850 433 9070
              </a>
            </div>
          </div>
          <div className="sh-pc-faq-list">
            {FAQ.map(it => (
              <details key={it.q}>
                <summary>
                  {it.q}
                  <Plus size={20} strokeWidth={1.6} aria-hidden="true" />
                </summary>
                <p>{it.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- kapanış: açık deniz ---------- */}
      <section className="sh-pc-panel sh-pc-sea sh-pc-sea--end" aria-labelledby="na-end">
        <div className="sh-pc-sea-photo">
          {/* Fotoğraf: Unsplash (sYzFIusQp3Q) — Unsplash Lisansı */}
          <Image src="/pages/neden-deniz.webp" alt="" fill sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-sea-body sh-pc-sea-body--center">
          <h2 className="sh-pc-h2" id="na-end">
            Rotanı çizmeye hazır mısın?
          </h2>
          <p className="sh-pc-sub">Eşsiz koylar, güvenilir kaptanlar ve sana uygun tekneler seni bekliyor.</p>
          <div className="sh-pc-ctas sh-pc-ctas--center">
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
              Tekneleri keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </Link>
            <Link href="/deneyimler" className="sh-pc-btn-ghost">
              Deneyimler
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
