import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, BadgePercent, CalendarDays, MessageCircle, MessagesSquare, Phone, Plus, Sailboat, type LucideIcon } from 'lucide-react'
import AboutPhoneDemo from '@/components/pages/AboutPhoneDemo'
import {
  Anchor,
  ChatBubble,
  Compass,
  FileCheck,
  Lifebuoy,
  Smile,
  Sun,
  type AhoyIcon,
} from '@/components/icons/ahoyIcons'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'

export const metadata: Metadata = {
  title: 'Hakkımızda — AhoyBoat',
  description:
    'AhoyBoat neden var? Denizi hayatın bir parçası olarak görüyor, tekne kiralamayı ve deniz deneyimlerini misafirperver bir ekosistemde bir araya getiriyoruz.',
}

/**
 * /hakkimizda (12-21, sahibin gönderdiği bir yat kiralama sitesinin "Hakkımızda" sayfası düzeninde; metinler,
 * renkler, ikonlar ve fotoğraflar bizim). Sıra: /neden-ahoy'daki gibi beyaza eriyen panoramik açılış (sh-pc-fade--hero),
 * dört adım (büyük numaralar; uydurma sayı yok), canlı sitenin gerçek ekranlarıyla "Bizi denedin mi?" telefonu, üç
 * fotoğraflık şerit, altı neden (ikon setinin açık mavi lekeli hâli), ana sayfadaki keşfet bandı düzeninde kaptanlar
 * bandı (sh-disc--trust), sık sorulanlar. Sınıflar sh-ab- (ahoy-about.css); açılış ve bant ortak sınıfları kullanır.
 */

const STEPS = [
  { title: 'Algıyı değiştiriyoruz', text: 'Denize açılmak için tekne sahibi olman ya da tatile çıkman gerekmiyor.' },
  { title: 'Seçenekleri çoğaltıyoruz', text: 'Farklı zevklere, bütçelere ve beklentilere yer açıyoruz.' },
  { title: 'Belirsizliği azaltıyoruz', text: 'Fiyat ve koşullar, karar vermeden önce önünde olsun istiyoruz.' },
  { title: 'Misafiri öne koyuyoruz', text: 'Denizde nasıl hissettiğin, bizim için en az rota kadar önemli.' },
]

const PROOFS: { icon: AhoyIcon; title: string; text: string }[] = [
  { icon: ChatBubble, title: 'Sorularına yer var', text: 'Aklına takılanı rezervasyondan önce kaptana sorabilirsin.' },
  { icon: Lifebuoy, title: 'Yalnız bırakmıyoruz', text: 'Bir sorun olduğunda destek ekibimize ulaşabilirsin.' },
]

const REASONS: { icon: AhoyIcon; title: string; text: string }[] = [
  { icon: Smile, title: 'Deniz herkes için', text: 'Deneyimli bir denizci de olsan ilk kez de açılsan burada yerin var.' },
  { icon: Lifebuoy, title: 'Denizde misafirperverlik', text: 'Özenle karşılandığın, rahat ettiğin bir gün geçirmeni önemsiyoruz.' },
  { icon: Compass, title: 'Tek bir ekosistem', text: 'Tekne kiralamaları, turlar, atölyeler ve sosyal etkinlikler bir arada.' },
  { icon: Sun, title: 'Gündelik hayatın içinde', text: 'Deniz yalnızca yaz tatili değil; bir iş çıkışı ya da hafta sonu buluşması da olabilir.' },
  { icon: FileCheck, title: 'Güven ve şeffaflık', text: 'İlanları yayından önce inceliyor, koşulların açıkça yazılmasını istiyoruz.' },
  { icon: Anchor, title: 'Denize saygı', text: 'Kıyıları ve deniz yaşamını gözeten bir denizcilik kültürünü destekliyoruz.' },
]

/** Kaptan Paneli'nde gerçekten olan işler (apps/captain: tekneler, takvim, rezervasyonlar, mesajlar, indirimler). */
const CAPTAIN_TOOLS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Sailboat, title: 'İlanını oluştur', text: 'Tekneni ya da düzenlediğin deneyimi adım adım tanıt.' },
  { icon: CalendarDays, title: 'Takvim ve fiyat', text: 'Müsait olmadığın günleri kapat, fiyatlarını güncelle.' },
  { icon: MessagesSquare, title: 'Talepler ve mesajlar', text: 'Rezervasyon taleplerini ve misafir sorularını tek yerden yanıtla.' },
  { icon: BadgePercent, title: 'İndirimler', text: 'Tekne ve deneyimlere tarih ve saat bazlı indirim tanımla.' },
]

const FAQ = [
  {
    q: 'AhoyBoat nedir?',
    a: 'Tekne kiralamalarını ve denizde gerçekleşen farklı deneyimleri bir araya getiren dijital bir deniz ekosistemi. Misafirleri kaptanlar, tekne sahipleri ve deneyim organizatörleriyle buluşturuyoruz.',
  },
  {
    q: 'Sea Hospitality ne demek?',
    a: 'Denizde misafirperverlik. Seni yalnızca bir tekneye ulaştırmayı değil; ne bekleyeceğini bildiğin, sorularına yanıt bulduğun ve kendini rahat hissettiğin bir gün geçirmeni önemsiyoruz.',
  },
  {
    q: 'Kaptanlar ve tekneler nasıl doğrulanıyor?',
    a: 'Kaptanlar ilan yayınlanmadan önce ruhsat ve sigorta gibi tekne belgelerini AhoyBoat’a yükler. İlanlar ekibimiz tarafından incelendikten sonra yayına alınır.',
  },
  {
    q: 'AhoyBoat’ta neler yapabilirim?',
    a: 'İki yol var: Bir tekne kiralayıp kendi planını oluşturabilir ya da önceden hazırlanmış bir deneyime katılabilirsin. Hangisinin sana uyduğuna o günkü isteğin karar versin.',
  },
  {
    q: 'Denizcilik bilmem gerekiyor mu?',
    a: 'Hayır. Kaptanlı teknelerde seyir kaptanın işi. Denizle yeni tanışıyorsan Deniz Rehberi’ndeki yazılarla başlayabilir, aklına takılanı kaptana sorabilirsin.',
  },
  {
    q: 'Teknem ya da düzenlediğim bir deneyim var. Nasıl katılırım?',
    a: 'Kaptan Paneli’nde ücretsiz hesabını açıp ilanını oluşturabilirsin. İlanın, ekibimiz inceledikten sonra yayına girer.',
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
              <span className="l1">Denizle aradaki</span> <span className="l2">mesafeyi kısaltıyoruz.</span>
            </h1>
            <p className="sh-pc-lede">
              Denize açılmak çoğu insana hâlâ uzak görünüyor. AhoyBoat bu algıyı değiştirmek, denizi gündelik hayatın doğal bir
              parçası yapmak için var.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- dört adım: büyük numaralar ---------- */}
      <section className="sh-ab-steps" id="amacimiz" aria-labelledby="ab-steps">
        <div className="sh-container">
          <h2 className="sh-ab-sr" id="ab-steps">
            Neyi değiştirmek istiyoruz?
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
            <Kicker id="ab-try">Sea Hospitality: denizde misafirperverlik</Kicker>
            <p className="sh-ab-h2">İyi bir ev sahibi, misafirini daha kapıya gelmeden düşünür.</p>
            <p className="sh-ab-sub">Biz de öyle yapmaya çalışıyoruz: tekneni seçerken, yola çıkarken ve karaya döndüğünde kendini evinde hisset istiyoruz.</p>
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
          <Kicker id="ab-reasons">Neye inanıyoruz?</Kicker>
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
                Ev sahipliğini<br />
                birlikte yapıyoruz
              </h2>
              <p className="sh-disc-desc">
                Kaptanlar, tekne sahipleri ve deneyim organizatörleri bu ekosistemin diğer yarısı. İşlerini tek yerden yönetebilmeleri için Kaptan Paneli’ni geliştiriyoruz.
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
