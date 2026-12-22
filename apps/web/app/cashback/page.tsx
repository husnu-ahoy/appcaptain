import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, BadgePercent, CircleCheck, RefreshCw, Wallet } from 'lucide-react'
import CashbackCalculator from '@/components/cashback/CashbackCalculator'
import GiftFaq from '@/components/gift/GiftFaq'
import { DealIcon } from '@/components/home/DealBanner'
import { Logo } from '@/components/home/Logo'

export const metadata: Metadata = {
  title: 'AhoyBoat Cashback — %4 indirim ya da %10 cashback',
  description:
    'Tekne kiralamalarında ve deneyimlerde seçim senin: anında %4 indirim ya da sonraki rezervasyonunda kullanabileceğin %10 cashback.',
  alternates: { canonical: '/cashback' },
}

/**
 * /cashback (12-21 gece, sahibin isteği: "ana sayfadaki component'ları, fontları, renkleri kullanalım"). Ana sayfanın
 * parçaları aynı sınıflarla: krem zemin + üstü yuvarlak beyaz bölüm (sh-home / sh-sect), fotoğraflı hero (sh-hero--c,
 * sh-hc-*), üç fotoğraflı kart (sh-promos), lacivert kampanya bandı (sh-deal + DealIcon), yatlı Cashback kartı
 * (sh-cash; içinde hesaplayıcı), bölüm başlıkları (sh-section-head / sh-h2 / sh-sub), adım satırı (sh-steps),
 * keşfet bandı (sh-disc--trust; altta koşullar). Yalnız Manrope ve ana sayfa renkleri. Ek kurallar
 * ahoy-cashback.css'te (sh-cbp-).
 */

/** Nerede kazanırsın: ana sayfadaki tanıtım kartlarıyla aynı kart; sitedeki gerçek bölümler, sayı yok. */
const PROMOS = [
  { img: '/home/loc-bebek.webp', title: ['Aynı şehir,', 'bir avantaj daha.'], cta: 'İstanbul tekneleri', href: '/tekne-kiralama?city=' + encodeURIComponent('İstanbul') },
  { img: '/home/promo-gocek-koylar.webp', title: ['Tekneni kirala,', 'avantajını seç.'], cta: 'Tekneleri keşfet', href: '/tekne-kiralama' },
  { img: '/home/promo-deneyim-kutlama.webp', title: ['Deneyimler de', 'sisteme dahil.'], cta: 'Deneyimlere bak', href: '/deneyimler' },
]

const STEPS = [
  { title: 'Tekneni ya da deneyimini seç', text: 'Rezervasyonunu AhoyBoat üzerinden yap. Tekne kiralamaları da deneyimler de sisteme dahildir.' },
  { title: 'Avantajını belirle', text: 'Bugün daha az ödemek istersen anında %4 indirimi, bir sonrakine biriktirmek istersen %10 cashback’i tercih et.' },
  { title: 'Sonraki rezervasyonunda kullan', text: 'Cashback’i seçtiysen tutar, ödemen tamamlanıp iptal süresi geçtikten sonra bakiyene eklenir.' },
]

const TERMS = [
  { icon: Wallet, title: 'Ek ücret yok', text: 'İndirim ya da cashback için fazladan bir şey ödemezsin.' },
  { icon: BadgePercent, title: 'Başvuru gerekmez', text: 'Uygun rezervasyonlarda kendiliğinden hesaplanır.' },
  { icon: CircleCheck, title: 'Tamamlananlarda geçerli', text: 'Yalnızca geçerli ve tamamlanmış rezervasyonlar için.' },
  { icon: RefreshCw, title: 'Oranlar değişebilir', text: 'Kampanya dönemine ve iş ortağına göre güncellenebilir.' },
]

const FAQ = [
  {
    q: 'Cashback ne zaman tanımlanır?',
    a: 'Rezervasyonunun ödemesi tamamlandıktan ve iptal süresi geçtikten sonra, uygun rezervasyonlarda bakiyene eklenir.',
  },
  {
    q: 'Oranlar nedir, değişir mi?',
    a: 'Mevcut sistemde anında indirim %4, sonraki rezervasyonda kullanılabilecek cashback %10’dur. Oranlar kampanya dönemine göre güncellenebilir; geçerli koşulları rezervasyon sırasında görürsün.',
  },
  {
    q: 'İptal veya değişiklikte ne olur?',
    a: 'İptal ve kısmi iade kuralları iş ortağının iptal politikasına göre değişir; cashback yalnızca geçerli ve tamamlanmış rezervasyonlar için hesaplanır.',
  },
  {
    q: 'İndirimi mi, cashback’i mi seçmeliyim?',
    a: 'Bugün daha az ödemek istiyorsan %4 indirim, yakında yeniden denize açılmayı düşünüyorsan %10 cashback daha uygun olabilir. Cashback bakiyeni bir sonraki uygun tekne ya da deneyim rezervasyonunda kullanırsın.',
  },
]

export default function CashbackProgramPage() {
  return (
    <div className="sh-home sh-cbp">
      {/* ---------- ana sayfa hero'su: fotoğraf, iki kalınlıkta başlık, düğmeler; altında kartlar ve lacivert bant ---------- */}
      <section className="sh-hero sh-hero--c" aria-labelledby="cb-title">
        <div className="sh-hc">
          <div className="sh-hc-media" aria-hidden="true">
            {/* Fotoğraf: Şinasi Müldür, Pexels (30630891; Boğaz Köprüsü ve Çırağan kıyısı) — Pexels Lisansı */}
            <Image src="/pages/cashback/kapak.webp" alt="" fill priority sizes="100vw" />
          </div>
          <div className="sh-container sh-hc-inner">
            <div className="sh-hc-copy">
              <h1 className="sh-hc-title" id="cb-title">
                <span className="l1">İster bugün indirim,</span> <span className="l2">ister sonrakine cashback.</span>
              </h1>
              <p className="sh-hc-lede">
                Rezervasyon avantajını sen seç: anında %4 indirim ya da bir sonraki rezervasyonunda kullanabileceğin %10 cashback.
              </p>
            </div>
            <div className="sh-cbp-hero-ctas">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
                Tekne ara <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
              <a href="#hesapla" className="sh-btn sh-btn--glass">
                Ne kadar kazanırım?
              </a>
            </div>
            <ul className="sh-hc-places sh-cbp-chips" aria-label="Kısaca">
              <li>Ek ücret yok</li>
              <li>Başvuru gerekmez</li>
              <li>Teknelerde ve deneyimlerde</li>
            </ul>
          </div>
        </div>

        <div className="sh-container sh-promos" role="group" aria-label="Cashback’i nerede kazanırsın?">
          {PROMOS.map(p => (
            <div key={p.cta} className="sh-promo">
              <Image src={p.img} alt="" fill sizes="(max-width: 860px) 84vw, 405px" />
              <p className="sh-promo-title">
                {p.title[0]}
                <br />
                {p.title[1]}
              </p>
              <Link href={p.href} className="sh-btn sh-btn--white">
                {p.cta}
              </Link>
            </div>
          ))}
        </div>

        <div className="sh-container">
          <aside className="sh-deal sh-cbp-deal" aria-label="Cashback oranları">
            <DealIcon />
            <div className="sh-deal-text">
              <p className="sh-deal-title">Anında %4 indirim ya da %10 cashback: seçim senin.</p>
              <p className="sh-deal-sub">Cashback, tamamlanan rezervasyonun tutarı üzerinden hesaplanır ve bakiyene eklenir.</p>
            </div>
            <a href="#nasil-isler" className="sh-btn sh-btn--white">
              Nasıl işler?
            </a>
          </aside>
        </div>
      </section>

      {/* ---------- beyaz bölüm: yatlı Cashback kartında hesaplayıcı, adımlar, sorular, keşfet bandı ---------- */}
      <section className="sh-sect sh-sect--white" aria-label="Cashback ayrıntıları">
        <div className="sh-cash-wrap sh-cbp-calc" id="hesapla">
          <div className="sh-container">
            <div className="sh-cash">
              {/* ana sayfadaki Cashback kartının yatı (public/home/cashback-tekne.webp) */}
              <Image className="sh-cash-yacht" src="/home/cashback-tekne.webp" alt="" width={2640} height={1132} sizes="(max-width: 860px) 100vw, (max-width: 1199px) 50vw, 780px" />
              <div className="sh-cash-copy">
                <div className="sh-cash-brand">
                  <Logo />
                  <span className="sh-cash-chip">Cashback</span>
                </div>
                <h2 className="sh-cash-title">Hangisi sana uygun?</h2>
                <CashbackCalculator />
              </div>
            </div>
          </div>
        </div>

        <div className="sh-band sh-cbp-how" id="nasil-isler">
          <div className="sh-container">
            <div className="sh-section-head">
              <div>
                <h2 className="sh-h2">Nasıl işler?</h2>
                <p className="sh-sub">Seç, avantajını belirle, dilersen bir sonrakine sakla.</p>
              </div>
            </div>
            <ol className="sh-steps sh-cbp-steps">
              {STEPS.map((s, i) => (
                <li key={s.title} className="sh-step">
                  <div className="sh-step-bar" />
                  <p className="sh-step-title">
                    <span className="sh-cbp-step-num">{String(i + 1).padStart(2, '0')}</span>
                    {s.title}
                  </p>
                  <p className="sh-step-desc">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="sh-band sh-cbp-faq">
          <div className="sh-container">
            <div className="sh-section-head">
              <div>
                <h2 className="sh-h2">Sıkça sorulanlar</h2>
                <p className="sh-sub">Oranlar, cashback’in ne zaman tanımlandığı ve bakiyeni nasıl kullanacağın.</p>
              </div>
            </div>
            <GiftFaq items={FAQ} />
          </div>
        </div>

        <div className="sh-disc-wrap sh-cbp-end">
          <div className="sh-container">
            <div className="sh-disc sh-disc--trust">
              <Image src="/home/discover.webp" alt="" fill sizes="(max-width: 860px) 100vw, 1280px" />
              <div className="sh-disc-body">
                <h2 className="sh-disc-title">
                  Bugünün planı,<br />
                  yarının avantajı
                </h2>
                <p className="sh-disc-desc">İster tekneni kirala ister bir deneyime katıl; avantajın hangi biçimde olacağına sen karar ver.</p>
                <div className="sh-disc-ctas">
                  <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
                    Tekneleri keşfet <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                  </Link>
                  <Link href="/deneyimler" className="sh-btn sh-btn--glass">
                    Deneyimlere bak
                  </Link>
                </div>
              </div>
              <ul className="sh-disc-trust">
                {TERMS.map(({ icon: Icon, title, text }) => (
                  <li key={title}>
                    <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </li>
                ))}
              </ul>
            </div>
            <p className="sh-cbp-legal">
              AhoyBoat Cashback oranları ve koşulları kampanya dönemlerine göre değişebilir. Kesin kurallar rezervasyon sırasında ve
              hesap sözleşmende yer alır.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
