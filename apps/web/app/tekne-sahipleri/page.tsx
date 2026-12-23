import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { CalendarDays, ChatBubble, CircleCheck, Compass, MeetingPin, Tag } from '@/components/icons/ahoyIcons'
import ListingFaq from '@/components/listing/ListingFaq'
import OwnerDemo from '@/components/partner/OwnerDemo'
import { StepFlag, WaveEdge } from '@/components/partner/PartnerArt'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { CAPTAIN_LOGIN_URL, CAPTAIN_SIGNUP_URL } from '@/lib/siteLinks'

export const metadata: Metadata = {
  title: 'Tekne Sahipleri — Tekneni AhoyBoat’ta listele',
  description:
    'Tekneni AhoyBoat’ta ücretsiz hesapla listele. Fiyatını ve takvimini sen belirle, rezervasyon taleplerini ve misafir mesajlarını tek panelden yönet.',
  alternates: { canonical: '/tekne-sahipleri' },
}

/**
 * /tekne-sahipleri (12-23): tekne sahipleri için tanıtım sayfası; fotoğraflı hero, altta 3B tekneler ve kendi çizimlerimiz. Yalnız Kaptan
 * Paneli'nde gerçekten olan özellikler anlatılır; sayı, puan ve tekne sahibi yorumu yok (gerçekleri olunca eklenir).
 * Örnek profillerin listesi /tekne-sahipleri/profiller'e taşındı. Kurallar ahoy-partners.css'te (sh-to-).
 */
const REASONS = [
  { icon: MeetingPin, title: 'Doğru aramada karşısına çık', text: 'Misafirler lokasyona, tekne tipine ve kişi sayısına göre arar. İlanın uygun aramalarda yer alır.' },
  { icon: Tag, title: 'Fiyatı sen belirle', text: 'Fiyatlarını dilediğin zaman güncelle, seçtiğin tarihlere indirim tanımla.' },
  { icon: CircleCheck, title: 'Son söz sende', text: 'Her talebi tarihi ve kişi sayısıyla görür, sana uyuyorsa onaylarsın.' },
  { icon: CalendarDays, title: 'Takvimin güncel kalsın', text: 'Müsait olmadığın günleri kapat; o günler için talep gelmez.' },
  { icon: ChatBubble, title: 'Misafirinle konuş', text: 'Sorular, buluşma yeri ve son ayrıntılar panelindeki Mesajlar ekranında.' },
  { icon: Compass, title: 'Deneyimlerini de ekle', text: 'Tur, atölye ya da gün batımı gezisi. Aynı hesaptan ayrı ilan olarak yayınla.' },
]

/** Görseller kendi 3B modellerimizin çıktısı: hepsi 600×756, tekne alta yaslı; direkler karttan taşar. */
const BOATS = [
  { art: 'gulet', name: 'Gulet' },
  { art: 'yelkenli', name: 'Yelkenli' },
  { art: 'katamaran', name: 'Katamaran' },
  { art: 'motoryat', name: 'Motoryat' },
  { art: 'gezi', name: 'Gezi teknesi', note: 'İstanbul' },
  { art: 'bot', name: 'Şişme bot' },
]

const STEPS = [
  { title: 'Hesabını aç', text: 'Kaptan Paneli’nde ücretsiz hesabını oluştur.' },
  { title: 'Tekneni tanıt', text: 'Bölgeni seç; bilgilerini, fotoğraflarını ve fiyatlarını ekle.' },
  { title: 'Belgelerini yükle', text: 'Ruhsat ve sigorta gibi belgelerini ekle, ilanını incelemeye gönder.' },
  { title: 'Misafirini karşıla', text: 'Ekibimiz onayladığında ilanın yayına girer, talepler paneline düşer.' },
]

const FAQ = [
  { q: 'Hesap açmak ücretli mi?', a: 'Hayır, Kaptan Paneli’nde hesap açmak ücretsizdir. Komisyon, ödemeler ve sözleşmeyle ilgili koşulları destek ekibimizden öğrenebilirsin.' },
  { q: 'İlanım ne zaman yayına girer?', a: 'Ekibimiz bilgilerini, fotoğraflarını ve belgelerini inceler. İnceleme ortalama 24–48 saat sürer; bu sırada ilanını düzenlemeye devam edebilirsin.' },
  { q: 'Hangi belgeler gerekiyor?', a: 'Teknenin ruhsatı ve sigortası gibi belgeler istenir. Hangilerini yükleyeceğini ilanını hazırlarken panelde görürsün.' },
  { q: 'Bir talebi reddedebilir miyim?', a: 'Evet. Her talebi onaylayabilir ya da reddedebilirsin; reddederken istersen gerekçeni yazarsın.' },
  { q: 'İptal politikasını kim belirliyor?', a: 'Sen. Esnek, orta ve katı politikalardan birini seçersin; seçimin ilanında misafirlere gösterilir.' },
  { q: 'Birden fazla tekne ekleyebilir miyim?', a: 'Evet. Tüm teknelerini ve deneyimlerini aynı hesapta, ayrı ilanlar olarak yönetirsin.' },
]

export default function BoatOwnersPage() {
  return (
    <div className="sh-home sh-to">
      <section className="sh-to-hero" aria-labelledby="to-title">
        <div className="sh-to-photo">
          {/* Fotoğraf: Daniel Xavier, Pexels (1121797) — Pexels Lisansı */}
          <Image src="/pages/ortaklar/kaptan-dumen.webp" alt="" fill priority sizes="(max-width: 860px) 170vw, 122vw" />
        </div>
        <div className="sh-container">
          <h1 className="sh-to-title" id="to-title">
            Teknen hazırsa, <b>sıra misafirinde.</b>
          </h1>
          <p className="sh-to-lede">Tekneni AhoyBoat’ta listele; takvimini, taleplerini ve mesajlarını tek panelden yönet. Fiyat da son söz de sende.</p>
          <div className="sh-to-ctas">
            <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--white">
              Tekneni ekle <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </a>
            <a href="#nasil" className="sh-to-more">
              Nasıl işliyor?
            </a>
          </div>
          <p className="sh-to-login">
            Zaten hesabın var mı? <a href={CAPTAIN_LOGIN_URL}>Giriş yap</a>
          </p>
        </div>
        <WaveEdge />
      </section>

      <section className="sh-sect sh-sect--white" aria-label="Tekne sahipleri için AhoyBoat">
        <div className="sh-container sh-to-why">
          <h2 className="sh-to-h2">
            Sen denizi bilirsin. <b>Gerisini kolaylaştıralım.</b>
          </h2>
          <ul>
            {REASONS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={36} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="sh-to-types">
          <div className="sh-container">
            <h2 className="sh-to-h2 sh-to-h2--mid">
              Hangi tekneyi <b>listeleyebilirsin?</b>
            </h2>
            <ul>
              {BOATS.map(b => (
                <li key={b.art}>
                  <Image src={`/pages/ortaklar/tekneler/${b.art}.webp`} alt="" width={600} height={756} sizes="(max-width: 700px) 44vw, 210px" className="sh-to-boat-art" />
                  <b>{b.name}</b>
                  {b.note && <small>{b.note}</small>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="sh-container sh-to-panel">
          <div>
            <h2 className="sh-to-h2">
              Tarih de karar da <b>senin elinde.</b>
            </h2>
            <p className="sh-sub">Talebi onayla, dolu günlerini kapat. Kaptan Paneli’nde işler bu kadar sade.</p>
            <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--navy">
              Ücretsiz hesap aç
            </a>
          </div>
          <OwnerDemo />
        </div>

        <div className="sh-container sh-to-steps" id="nasil">
          <h2 className="sh-to-h2 sh-to-h2--mid">
            Dört adımda <b>denize açıl</b>
          </h2>
          <ol>
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <StepFlag n={i + 1} last={i === STEPS.length - 1} />
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="sh-container">
          <div className="sh-to-help">
            <DolphinMascot mood="help" arch={false} className="sh-to-help-dolphin" />
            <div>
              <h2 className="sh-to-h2">Takıldığın yerde yanındayız</h2>
              <p className="sh-sub">İlanını hazırlarken ya da ilk talebini yanıtlarken aklına takılanı sor.</p>
            </div>
            <div className="sh-to-help-act">
              <Link href="/iletisim" className="sh-btn sh-btn--navy">
                Bize yaz
              </Link>
              <Link href="/yardim-merkezi" className="sh-btn sh-btn--white">
                Yardım Merkezi
              </Link>
            </div>
          </div>
        </div>

        <div className="sh-container sh-to-faq">
          <ListingFaq items={FAQ} />
        </div>

        <div className="sh-container sh-to-end">
          <div className="sh-deal">
            <div className="sh-deal-text">
              <h2 className="sh-deal-title">Tekneni AhoyBoat’la tanıştır</h2>
              <p className="sh-deal-sub">Hesap açmak ücretsiz. İlanına bugün başla, dilediğinde kaldığın yerden devam et.</p>
            </div>
            <a href={CAPTAIN_SIGNUP_URL} className="sh-btn sh-btn--white">
              Tekneni ekle
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
