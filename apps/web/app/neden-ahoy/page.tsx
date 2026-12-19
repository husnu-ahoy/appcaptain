import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Check, ClipboardCheck, FileText, MessageCircle, Phone, Plus, WalletCards } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Neden Ahoy Boat? — Güvenle tekne kirala',
  description:
    'Doğrulanmış kaptanlar, incelenmiş ilanlar, kaptan onayından sonra ödeme ve %15’e varan cashback ile Ahoy Boat’ta tekne kiralamak neden daha kolay ve güvenli?',
}

/**
 * /neden-ahoy: kendi sade düzeni (ana sayfanın güven paneli, cashback kartı ve adım
 * fotoğraflarını kullanmaz). Beyaz zemin, büyük başlık, tek geniş fotoğraf, üç söz kartı,
 * numaralı dört adım, yazıyla cashback, sık sorulanlar ve lacivert kapanış. Sınıflar sh-na-.
 */

const PROMISES = [
  {
    icon: ClipboardCheck,
    title: 'İncelenmiş ilanlar',
    text: 'Her ilan yayına girmeden önce ekibimiz tarafından incelenir; ruhsat ve sigorta belgeleri Ahoy Boat’a yüklenir.',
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
  { title: 'Tekneni keşfet', text: 'Lokasyona, tekne tipine ve bütçene göre filtrele; ilanları fotoğraf, imkan ve koşullarıyla karşılaştır.' },
  { title: 'Kaptana sor', text: 'Aklına takılanı rezervasyondan önce kaptana mesajla sor, yanıtını Mesajlar sayfasından takip et.' },
  { title: 'Talebini gönder', text: 'Tarihini ve kişi sayısını seç, talebini ilet. Bu aşamada hiçbir ödeme yapmazsın.' },
  { title: 'Denize açıl', text: 'Kaptan onaylayınca rezervasyonun kesinleşir. Gerisi güneş, deniz ve rüzgâr.' },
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
    a: 'Kaptanlar ilan yayınlanmadan önce ruhsat ve sigorta gibi tekne belgelerini Ahoy Boat’a yükler. İlanlar ekibimiz tarafından incelendikten sonra yayına alınır.',
  },
  {
    q: 'İptal etmem gerekirse ne olur?',
    a: 'Her ilanda kaptanın belirlediği iptal politikası (esnek, orta veya katı) geçerlidir ve ilan sayfasında yazar. Bir sorun yaşarsan destek ekibimiz yanındadır.',
  },
  {
    q: 'Cashback nasıl çalışıyor?',
    a: 'Onaylanan rezervasyonlarda tutarın %5 ile %15 arası Ahoy Boat bakiyene eklenir; bir sonraki kiralamanda kullanabilirsin.',
  },
  {
    q: 'Rezervasyondan önce kaptanla konuşabilir miyim?',
    a: 'Evet. İlan sayfasındaki “Kaptana mesaj gönder” ile soru sorabilir, yanıtları Mesajlar sayfasından takip edebilirsin.',
  },
]

export default function NedenAhoyPage() {
  return (
    <div className="sh-na">
      {/* ---------- başlık + geniş fotoğraf ---------- */}
      <section className="sh-na-hero">
        <div className="sh-container">
          <p className="sh-na-eyebrow">Neden Ahoy Boat?</p>
          <div className="sh-na-hero-grid">
            <h1 className="sh-na-h1">Denize açılmanın en güvenli yolu.</h1>
            <div className="sh-na-hero-side">
              <p className="sh-na-lede">Doğrulanmış kaptanlar, incelenmiş ilanlar ve açık koşullarla tekne kiralamak artık bir otel rezervasyonu kadar kolay.</p>
              <div className="sh-na-ctas">
                <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
                  Tekneleri keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </Link>
                <a href="#nasil-calisir" className="sh-na-textlink">
                  Nasıl çalışır?
                </a>
              </div>
            </div>
          </div>
          <div className="sh-na-photo">
            <Image src="/pages/bay.webp" alt="Yeşil tepelerle çevrili koyda demirli tekneler" fill priority sizes="(max-width: 1328px) 100vw, 1280px" />
            <p className="sh-na-photo-note">
              <span aria-hidden="true">
                <Check size={16} strokeWidth={2.4} />
              </span>
              Talep gönderirken ödeme yok
            </p>
          </div>
        </div>
      </section>

      {/* ---------- üç söz ---------- */}
      <section className="sh-na-sect" aria-labelledby="na-promises">
        <div className="sh-container">
          <h2 className="sh-na-statement" id="na-promises">
            Tekne kiralamak; doğru kaptanı bulmak, fiyatı netleştirmek ve içinin rahat etmesi demek. <span>Ahoy Boat bu üçünü tek yerde topluyor.</span>
          </h2>
          <ul className="sh-na-promises">
            {PROMISES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="sh-na-promise">
                <span className="sh-na-promise-ico" aria-hidden="true">
                  <Icon size={22} strokeWidth={1.8} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- nasıl çalışır ---------- */}
      <section className="sh-na-sect sh-na-sect--cream" id="nasil-calisir" aria-labelledby="na-how">
        <div className="sh-container">
          <div className="sh-na-head">
            <h2 className="sh-na-h2" id="na-how">
              Nasıl çalışır?
            </h2>
            <p className="sh-na-sub">Keşfetmekten demir almaya kadar dört adım.</p>
          </div>
          <ol className="sh-na-steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="sh-na-step">
                <span className="sh-na-step-num" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- cashback ---------- */}
      <section className="sh-na-sect" aria-labelledby="na-cash">
        <div className="sh-container">
          <div className="sh-na-cash">
            <div className="sh-na-cash-copy">
              <p className="sh-na-eyebrow">Ahoy Cashback</p>
              <h2 className="sh-na-h2" id="na-cash">
                Her onaylı rezervasyonda %15’e varan cashback
              </h2>
              <p className="sh-na-sub">Onaylanan rezervasyonlarda tutarın %5 ile %15 arası Ahoy Boat bakiyene eklenir; bir sonraki kiralamanda kullanabilirsin.</p>
              <Link href="/cashback" className="sh-btn sh-btn--white">
                Cashback’i keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
            <p className="sh-na-cash-figure" aria-hidden="true">
              <small>%</small>15
            </p>
          </div>
        </div>
      </section>

      {/* ---------- sık sorulanlar ---------- */}
      <section className="sh-na-sect sh-na-sect--cream" aria-labelledby="na-faq">
        <div className="sh-container sh-na-faq">
          <div>
            <h2 className="sh-na-h2" id="na-faq">
              Sık sorulan sorular
            </h2>
            <p className="sh-na-sub">Rezervasyon, ödeme ve iptal hakkında merak edilenler.</p>
            <div className="sh-na-help">
              <a href="https://wa.me/908504339071">
                <MessageCircle size={18} strokeWidth={1.8} aria-hidden="true" /> WhatsApp’tan yaz
              </a>
              <a href="tel:08504339070">
                <Phone size={18} strokeWidth={1.8} aria-hidden="true" /> 0850 433 9070
              </a>
            </div>
          </div>
          <div className="sh-na-faq-list">
            {FAQ.map(it => (
              <details key={it.q}>
                <summary>
                  {it.q}
                  <Plus size={20} strokeWidth={1.8} aria-hidden="true" />
                </summary>
                <p>{it.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- kapanış ---------- */}
      <section className="sh-na-sect">
        <div className="sh-container">
          <div className="sh-na-end">
            <h2 className="sh-na-end-title">Rotanı çizmeye hazır mısın?</h2>
            <p>Eşsiz koylar, güvenilir kaptanlar ve sana uygun tekneler seni bekliyor.</p>
            <div className="sh-na-ctas sh-na-ctas--center">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
                Tekneleri keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
              <Link href="/deneyimler" className="sh-na-btn-ghost">
                Deneyimler
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
