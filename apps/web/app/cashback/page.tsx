import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import CashbackCalculator from '@/components/cashback/CashbackCalculator'
import CashbackPhone from '@/components/cashback/CashbackPhone'
import { CalendarCheck, Cashback, CircleCheck, Sailboat, SecurePayment } from '@/components/icons/ahoyIcons'
import ListingFaq from '@/components/listing/ListingFaq'
import DolphinMascot from '@/components/sh/DolphinMascot'

export const metadata: Metadata = {
  title: 'AhoyBoat Cashback — %4 indirim ya da %10 cashback',
  description:
    'Tekne kiralamalarında ve deneyimlerde seçim senin: anında %4 indirim ya da sonraki rezervasyonunda kullanabileceğin %10 cashback.',
  alternates: { canonical: '/cashback' },
}

/**
 * /cashback (12-22, sahibin isteği: referans görsellerdeki düzen, kendi marka dilimiz ve arayüzümüzle). Açık mavi
 * zeminli hero (iki kalınlıkta başlık, üç kısa bilgi, dokunulabilen örnek telefon), küçük hesaplayıcı, ₺ parası
 * tutan yunus maskotla üç adım, fotoğraflı kartlar, ilan sayfasındaki soru kartları (ListingFaq), sade lacivert
 * bant (ana sayfadaki sh-deal). İkonlar kendi setimizden (ahoyIcons); paralar ve cüzdan kendi 3B çizimlerimiz
 * (public/pages/cashback). Kurallar ahoy-cashback.css'te (sh-cbp-).
 */

const PERKS = [
  { icon: SecurePayment, title: 'Ek ücret yok', text: 'Fazladan bir şey ödemezsin.' },
  { icon: CircleCheck, title: 'Başvuru gerekmez', text: 'Kendiliğinden hesaplanır.' },
  { icon: Sailboat, title: 'İkisi de dahil', text: 'Tekneler ve deneyimler.' },
]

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
  { icon: SecurePayment, title: 'Ek ücret yok', text: 'İndirim ya da cashback için fazladan bir şey ödemezsin.' },
  { icon: CircleCheck, title: 'Başvuru gerekmez', text: 'Uygun rezervasyonlarda kendiliğinden hesaplanır.' },
  { icon: CalendarCheck, title: 'Tamamlananlarda geçerli', text: 'Yalnızca geçerli ve tamamlanmış rezervasyonlar için.' },
  { icon: Cashback, title: 'Oranlar değişebilir', text: 'Kampanya dönemine ve iş ortağına göre güncellenebilir.' },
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

/** Zemindeki ince dalga çizgileri (hero). */
function Waves({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 1440 420" preserveAspectRatio="none" fill="none" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5, 6].map(i => (
        <path
          key={i}
          d={`M-20 ${190 + i * 24} C 220 ${70 + i * 34}, 420 ${330 + i * 8}, 720 ${215 + i * 20} S 1190 ${60 + i * 38}, 1460 ${200 + i * 20}`}
          stroke="currentColor"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  )
}

/** Süs görseli: 3B çizimlerimiz (para, cüzdan). */
function Art({ name, w, h, className }: { name: string; w: number; h: number; className: string }) {
  return <Image src={`/pages/cashback/${name}.webp`} alt="" width={w} height={h} className={className} priority />
}

export default function CashbackProgramPage() {
  return (
    <div className="sh-home sh-cbp">
      <section className="sh-cbp-hero" aria-labelledby="cb-title">
        <Waves className="sh-cbp-waves" />
        <div className="sh-container sh-cbp-hero-in">
          <div className="sh-cbp-copy">
            <h1 className="sh-cbp-title" id="cb-title">
              <span>İster bugün indirim,</span> <b>ister sonrakine cashback.</b>
            </h1>
            <p className="sh-cbp-lede">
              Rezervasyon avantajını sen seç: anında %4 indirim ya da bir sonraki rezervasyonunda kullanabileceğin %10 cashback.
            </p>
            <ul className="sh-cbp-perks">
              {PERKS.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={30} className="sh-cbp-ico" />
                  <span>
                    <b>{title}</b>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
            <div className="sh-cbp-ctas">
              <Link href="/tekne-kiralama" className="sh-btn sh-btn--navy">
                Tekne ara <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
              <a href="#hesapla" className="sh-btn sh-btn--white">
                Ne kadar kazanırım?
              </a>
            </div>
          </div>
          <div className="sh-cbp-stage">
            <span className="sh-cbp-disc" aria-hidden="true" />
            <CashbackPhone />
            <Art name="cuzdan" w={640} h={620} className="sh-cbp-a sh-cbp-a--wallet" />
            <Art name="para-1" w={320} h={341} className="sh-cbp-a sh-cbp-a--c1" />
            <Art name="para-2" w={320} h={356} className="sh-cbp-a sh-cbp-a--c2" />
            <Art name="para-3" w={320} h={219} className="sh-cbp-a sh-cbp-a--c3" />
            <p className="sh-cbp-float sh-cbp-float--hero">
              <Sailboat size={30} className="sh-cbp-ico" />
              <span>
                <b>Teknelerde de deneyimlerde de</b>
                İkisinde de aynı seçim.
              </span>
            </p>
          </div>
        </div>
      </section>

      <section className="sh-sect sh-sect--white" aria-label="Cashback ayrıntıları">
        <div className="sh-container sh-cbp-calc" id="hesapla">
          <div>
            <h2 className="sh-h2">Hangisi sana uygun?</h2>
            <p className="sh-sub">Rezervasyon tutarını kaydır, iki seçeneğin karşılığını yan yana gör.</p>
          </div>
          <CashbackCalculator />
        </div>

        <div className="sh-container sh-cbp-how" id="nasil-isler">
          <DolphinMascot mood="coin" className="sh-cbp-dolphin" />
          <div>
            <h2 className="sh-cbp-h2">
              Üç adımda <b>avantajını seç</b>
            </h2>
            <p className="sh-sub">Seç, avantajını belirle, dilersen bir sonrakine sakla.</p>
            <ol className="sh-cbp-line">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="sh-cbp-num" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="sh-container">
          <ul className="sh-cbp-terms">
            {TERMS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={30} className="sh-cbp-ico" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="sh-cbp-where">
          <div className="sh-container">
            <h2 className="sh-h2">Nerede kullanabilirsin?</h2>
          </div>
          <div className="sh-container sh-promos">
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
        </div>

        <div className="sh-container sh-cbp-faq">
          <ListingFaq items={FAQ} />
        </div>

        <div className="sh-container sh-cbp-end">
          <div className="sh-deal sh-cbp-deal">
            <div className="sh-deal-text">
              <h2 className="sh-deal-title">Bugünün planı, yarının avantajı</h2>
              <p className="sh-deal-sub">İster tekneni kirala ister bir deneyime katıl; avantajın hangi biçimde olacağına sen karar ver.</p>
            </div>
            <Link href="/tekne-kiralama" className="sh-btn sh-btn--white">
              Tekneleri keşfet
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
