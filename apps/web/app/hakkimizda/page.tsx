import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, BadgePercent, CalendarDays, MessageCircle, MessagesSquare, Phone, Plus, Sailboat, type LucideIcon } from 'lucide-react'
import AboutPhoneDemo from '@/components/pages/AboutPhoneDemo'
import {
  Cashback,
  ChatBubble,
  FileCheck,
  InstantBolt,
  Lifebuoy,
  SecurePayment,
  Tag,
  type AhoyIcon,
} from '@/components/icons/ahoyIcons'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'

export const metadata: Metadata = {
  title: 'Hakkımızda — AhoyBoat',
  description:
    'Doğrulanmış kaptanlar, incelenmiş ilanlar, kaptan onayından sonra ödeme ve %15’e varan cashback ile AhoyBoat’ta tekne kiralamak neden daha kolay ve güvenli?',
}

/**
 * /hakkimizda (12-21, sahibin gönderdiği bir yat kiralama sitesinin "Hakkımızda" sayfası düzeninde; metinler,
 * renkler, ikonlar ve fotoğraflar bizim). Sıra: /neden-ahoy'daki gibi beyaza eriyen panoramik açılış (sh-pc-fade--hero),
 * dört adım (büyük numaralar; uydurma sayı yok), canlı sitenin gerçek ekranlarıyla "Bizi denedin mi?" telefonu, üç
 * fotoğraflık şerit, altı neden (ikon setinin açık mavi lekeli hâli), ana sayfadaki keşfet bandı düzeninde kaptanlar
 * bandı (sh-disc--trust), sık sorulanlar. Sınıflar sh-ab- (ahoy-about.css); açılış ve bant ortak sınıfları kullanır.
 */

const STEPS = [
  { title: 'Tekneni keşfet', text: 'Konuma, tekne tipine ve bütçene göre filtrele.' },
  { title: 'Kaptana sor', text: 'Aklına takılanı rezervasyondan önce mesajla sor.' },
  { title: 'Talebini gönder', text: 'Tarihini ve kişi sayısını seç; bu aşamada ödeme yok.' },
  { title: 'Denize açıl', text: 'Kaptan onaylayınca rezervasyonun kesinleşir.' },
]

const PROOFS: { icon: AhoyIcon; title: string; text: string }[] = [
  { icon: SecurePayment, title: 'Talep ücretsiz', text: 'Ödeme, kaptan talebini onayladıktan sonra alınır.' },
  { icon: InstantBolt, title: 'Anında rezervasyon', text: 'Etiketli teknelerde onay beklemeden kesinleşir.' },
]

const REASONS: { icon: AhoyIcon; title: string; text: string }[] = [
  { icon: FileCheck, title: 'İncelenmiş ilanlar', text: 'Her ilan yayına girmeden önce ekibimiz tarafından incelenir.' },
  { icon: SecurePayment, title: 'Ödeme onaydan sonra', text: 'Talep gönderirken ödeme yapmazsın; ödeme kaptan onaylayınca alınır.' },
  { icon: Tag, title: 'Açık koşullar', text: 'Fiyata dahil olanlar ve iptal politikası rezervasyondan önce ilanda yazar.' },
  { icon: ChatBubble, title: 'Kaptana doğrudan sor', text: 'Sorularını rezervasyondan önce kaptana mesajla iletebilirsin.' },
  { icon: Cashback, title: '%15’e varan cashback', text: 'Onaylanan rezervasyonlarda tutarın %5–15’i AhoyBoat bakiyene eklenir.' },
  { icon: Lifebuoy, title: 'Destek ekibi yanında', text: 'Bir sorun olursa WhatsApp’tan ya da telefonla bize ulaşabilirsin.' },
]

/** Kaptan Paneli'nde gerçekten olan işler (apps/captain: tekneler, takvim, rezervasyonlar, mesajlar, indirimler). */
const CAPTAIN_TOOLS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Sailboat, title: 'İlanını oluştur', text: 'İstanbul’da saatlik turlar, Ege ve Akdeniz’de günlük ve haftalık kiralama.' },
  { icon: CalendarDays, title: 'Takvim ve fiyat', text: 'Müsait olmadığın günleri kapat, fiyatlarını güncelle.' },
  { icon: MessagesSquare, title: 'Talepler ve mesajlar', text: 'Rezervasyon taleplerini ve misafir sorularını tek yerden yanıtla.' },
  { icon: BadgePercent, title: 'İndirimler', text: 'Tekne ve deneyimlere tarih ve saat bazlı indirim tanımla.' },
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

function Kicker({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 className="sh-ab-kicker" id={id}>
      {children}
    </h2>
  )
}

export default function HakkimizdaPage() {
  const half = Math.ceil(FAQ.length / 2)
  return (
    <div className="sh-ab sh-pc sh-pc--compact">
      {/* ---------- açılış: /neden-ahoy'daki gibi beyaza eriyen panoramik fotoğraf, ortada başlık ---------- */}
      <section className="sh-pc-panel sh-pc-fade sh-pc-fade--hero sh-ab-pano" aria-labelledby="ab-title">
        <div className="sh-pc-fade-photo">
          {/* Fotoğraf: Unsplash (p0yuGXaDu1Q) — Unsplash Lisansı; geniş kesim, 2800 px */}
          <Image src="/pages/hakkimizda/panorama.webp" alt="Ufka uzanan durgun mavi denizde demirli iki direkli bir gulet" fill priority sizes="100vw" />
        </div>
        <div className="sh-container sh-pc-fade-body">
          <div className="sh-pc-head sh-pc-head--center">
            <h1 className="sh-pc-h1 sh-pc-h1--duo" id="ab-title">
              <span className="l1">Kaptanını bul.</span> <span className="l2">Denize açıl.</span>
            </h1>
            <p className="sh-pc-lede">
              İstanbul’da saatlik Boğaz turlarından Ege ve Akdeniz’de günlük ve haftalık kiralamaya: doğrulanmış kaptanlar,
              incelenmiş ilanlar ve açık koşullar tek yerde.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- dört adım: büyük numaralar ---------- */}
      <section className="sh-ab-steps" id="nasil-calisir" aria-labelledby="ab-steps">
        <div className="sh-container">
          <h2 className="sh-ab-sr" id="ab-steps">
            Nasıl çalışır?
          </h2>
          <ol className="sh-ab-steps-list">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="sh-ab-num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <b>{s.title}</b>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- bizi denedin mi: açık mavi leke üstünde telefon ---------- */}
      <section className="sh-ab-try" aria-labelledby="ab-try">
        <div className="sh-container sh-ab-try-grid">
          <div className="sh-ab-try-art">
            <AboutPhoneDemo />
          </div>
          <div className="sh-ab-try-copy">
            <Kicker id="ab-try">Bizi denedin mi?</Kicker>
            <p className="sh-ab-h2">Limanları tek tek gezmene gerek yok: tekneler, fiyatlar ve koşullar tek yerde.</p>
            <p className="sh-ab-sub">Kaptanların ilanlarını karşılaştır, aklına takılanı sor, talebini gönder.</p>
            <ul className="sh-ab-proofs">
              {PROOFS.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={44} tone="blob" />
                  <span>
                    <b>{title}</b>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
            <div className="sh-ab-ctas">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
                Tekne ara <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- fotoğraf şeridi ---------- */}
      <section className="sh-ab-strip" aria-label="Denizden kareler">
        <div className="sh-ab-strip-grid">
          <figure>
            {/* Fotoğraf: Crab Lens, Pexels (32844548; Boğaz, Arnavutköy açıkları) — Pexels Lisansı */}
            <Image src="/pages/hakkimizda/bogaz.webp" alt="Boğaz’da hızla ilerleyen bir motorlu tekne" fill sizes="(max-width: 860px) 100vw, 34vw" />
          </figure>
          <figure>
            {/* Fotoğraf: Unsplash (h_YjxPtkRHA) — Unsplash Lisansı */}
            <Image src="/pages/hakkimizda/guverte.webp" alt="Yelkenlinin pruvasında oturup kıyıyı izleyen arkadaşlar" fill sizes="(max-width: 860px) 50vw, 34vw" />
          </figure>
          <figure>
            {/* Fotoğraf: Markos Mant, Unsplash (0nKRq0IknHw) — Unsplash Lisansı */}
            <Image
              src="/pages/hakkimizda/gun-batimi.webp"
              alt="Gün batımında bir yelkenlinin güvertesi ve pruvada oturan misafirler"
              fill
              sizes="(max-width: 860px) 50vw, 34vw"
              style={{ objectPosition: '44% 50%' }}
            />
          </figure>
        </div>
      </section>

      {/* ---------- altı neden ---------- */}
      <section className="sh-ab-reasons" aria-labelledby="ab-reasons">
        <div className="sh-container">
          <Kicker id="ab-reasons">AhoyBoat’u seçmen için 6 neden</Kicker>
          <ul className="sh-ab-reasons-grid">
            {REASONS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={52} tone="blob" />
                <span>
                  <b>{title}</b>
                  {text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- kaptanlar ve tekne sahipleri: ana sayfadaki keşfet bandı düzeninde (fotoğraf, ortada başlık,
          altta buzlu şeritte dört madde) ---------- */}
      <section className="sh-ab-cap" aria-labelledby="ab-captains">
        <div className="sh-container">
          <div className="sh-disc sh-disc--trust">
            {/* Fotoğraf: Yücel Özel, Pexels (7849160; Bodrum Marina ve kale) — Pexels Lisansı */}
            <Image src="/pages/hakkimizda/kaptanlar.webp" alt="" fill sizes="(max-width: 860px) 100vw, 1280px" />
            <div className="sh-disc-body">
              <h2 className="sh-disc-title" id="ab-captains">
                Kaptanlar ve
                <br />
                tekne sahipleri
              </h2>
              <p className="sh-disc-desc">
                Tekneni AhoyBoat’ta listele; ilanını, takvimini, fiyatlarını ve mesajlarını Kaptan Paneli’nden yönet.
              </p>
              <div className="sh-disc-ctas">
                <Link href="/partner" className="sh-btn sh-btn--white">
                  Tekneni listele <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </Link>
                <a href={CAPTAIN_APP_URL} className="sh-btn sh-btn--glass">
                  Kaptan Paneli
                </a>
              </div>
            </div>
            <ul className="sh-disc-trust">
              {CAPTAIN_TOOLS.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- sık sorulanlar: iki sütun, +/− ---------- */}
      <section className="sh-ab-faq" aria-labelledby="ab-faq">
        <div className="sh-container">
          <Kicker id="ab-faq">Sık sorulan sorular</Kicker>
          <div className="sh-ab-faq-grid">
            {[FAQ.slice(0, half), FAQ.slice(half)].map((col, c) => (
              <div className="sh-ab-faq-col" key={c}>
                {col.map(it => (
                  <details key={it.q} className="sh-ab-faq-item">
                    <summary>
                      <span>{it.q}</span>
                      <Plus size={20} strokeWidth={1.7} aria-hidden="true" />
                    </summary>
                    <p>{it.a}</p>
                  </details>
                ))}
              </div>
            ))}
          </div>
          <div className="sh-ab-help">
            <span>Başka bir sorun mu var?</span>
            <a href="https://wa.me/908504339071" className="sh-btn sh-btn--white">
              <MessageCircle size={18} strokeWidth={1.7} aria-hidden="true" /> WhatsApp’tan yaz
            </a>
            <a href="tel:08504339070" className="sh-btn sh-btn--white">
              <Phone size={18} strokeWidth={1.7} aria-hidden="true" /> 0850 433 9070
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
