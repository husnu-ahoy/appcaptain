import type { Metadata } from 'next'
import type { CSSProperties } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, BadgePercent, CalendarCheck, Check, CircleCheck, Sparkles, Wallet, type LucideIcon } from 'lucide-react'
import CashbackCalculator from '@/components/cashback/CashbackCalculator'
import GiftFaq from '@/components/gift/GiftFaq'

export const metadata: Metadata = {
  title: 'AhoyBoat Cashback — Her rota bir sonrakini ucuzlatır',
  description:
    'AhoyBoat’ta ilk onaylı kiralamanda %5, sonraki kiralamalarında %15’e varan cashback. Ek ücret yok, başvuru gerekmez.',
  alternates: { canonical: '/cashback' },
}

/** Adımlar: her birinin kendi rengi (ikon kutusu + numara). */
const STEPS: { icon: LucideIcon; color: string; bg: string; title: string; text: string }[] = [
  { icon: CalendarCheck, color: '#2B6CC4', bg: '#E6EFFC', title: 'Rezervasyonunu yap', text: 'Tekneni ya da deneyimini seç, rezervasyon talebini AhoyBoat üzerinden gönder.' },
  {
    icon: CircleCheck,
    color: '#1B8A5A',
    bg: '#E4F5EC',
    title: 'Kiralaman tamamlansın',
    text: 'Kaptan talebini onaylayıp ödemen tamamlandığında ve iptal süresi geçtiğinde cashback hesaplanır.',
  },
  {
    icon: Wallet,
    color: '#D97706',
    bg: '#FDF1E0',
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

const tone = (color: string, bg: string) => ({ '--c': color, '--b': bg }) as CSSProperties

export default function CashbackProgramPage() {
  return (
    <div className="sh-cbp">
      {/* açılış: lacivert degrade panel, solda yazı ve düğmeler, sağda ana sayfadaki kesilmiş yat */}
      <section className="sh-cbp-hero" aria-labelledby="cb-title">
        <div className="sh-cbp-col sh-cbp-hero-panel">
          <div className="sh-cbp-hero-copy">
            <p className="sh-cbp-kicker">
              <BadgePercent size={18} strokeWidth={2} aria-hidden="true" />
              AhoyBoat Cashback
            </p>
            <h1 id="cb-title">Her rezervasyonda %15’e varan cashback</h1>
            <p>
              AhoyBoat’ta tamamlanan her kiralamada tutarın bir kısmı bakiyene döner; sıradaki rotanda indirim olarak
              kullanırsın. Ek ücret yok, başvuru gerekmez.
            </p>
            <div className="sh-cbp-actions">
              <Link href="/tekne-kiralama" className="sh-btn--white sh-cbp-btn">
                Tekne ara <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
              </Link>
              <a href="#cb-how" className="sh-cbp-btn sh-cbp-btn--ghost">
                Nasıl işler?
              </a>
            </div>
          </div>
          {/* Görsel: ana sayfadaki cashback yatı (public/home/cashback-tekne.webp, şeffaf); pruva dosyada sola bakar, CSS aynalar. */}
          <Image
            className="sh-cbp-yacht"
            src="/home/cashback-tekne.webp"
            alt=""
            width={2640}
            height={1132}
            sizes="(max-width: 1024px) 100vw, 720px"
            priority
          />
          <p className="sh-cbp-hero-chip">
            <span>Örnek</span>
            <b>40.000 TL’lik kiralamada 6.000 TL’ye kadar geri döner</b>
          </p>
        </div>
      </section>

      {/* oranlar: iki renkli kutu */}
      <section className="sh-cbp-rates" aria-label="Cashback oranları">
        <ul className="sh-cbp-col">
          <li style={tone('#2B6CC4', '#E6EFFC')}>
            <span className="sh-cbp-tile" aria-hidden="true">
              <BadgePercent size={24} strokeWidth={2} />
            </span>
            <b>%5</b>
            <span className="sh-cbp-rate-name">İlk kiralamanda</span>
            <p>İlk onaylı rezervasyonundan itibaren geçerli.</p>
          </li>
          <li style={tone('#1B8A5A', '#E4F5EC')}>
            <span className="sh-cbp-tile" aria-hidden="true">
              <Sparkles size={24} strokeWidth={2} />
            </span>
            <b>
              %15<small>’e varan</small>
            </b>
            <span className="sh-cbp-rate-name">Sonraki kiralamalarında</span>
            <p>İkinci ve sonraki uygun rezervasyonlarında daha yüksek oran.</p>
          </li>
        </ul>
      </section>

      {/* hesaplama */}
      <section className="sh-cbp-calc-sect" aria-labelledby="cb-calc">
        <div className="sh-cbp-col sh-cbp-calc-card">
          <h2 id="cb-calc">Ne kadar geri döner?</h2>
          <CashbackCalculator />
        </div>
      </section>

      {/* nasıl işler: açık mavi bant, üç renkli adım */}
      <section id="cb-how" className="sh-cbp-how" aria-labelledby="cb-how-title">
        <div className="sh-cbp-col">
          <h2 id="cb-how-title">Nasıl işler?</h2>
          <ol className="sh-cbp-steps">
            {STEPS.map(({ icon: Icon, color, bg, title, text }, i) => (
              <li key={title} style={tone(color, bg)}>
                <span className="sh-cbp-step-ico" aria-hidden="true">
                  <Icon size={28} strokeWidth={1.9} />
                  <i>{i + 1}</i>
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
          <h2 id="cb-terms">Kısaca koşullar</h2>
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
        <div className="sh-cbp-col sh-cbp-col--narrow">
          <h2 id="cb-faq">Sorular</h2>
          <GiftFaq items={FAQ} />
        </div>
      </section>

      {/* kapanış: açılışla aynı lacivert panel */}
      <section className="sh-cbp-end" aria-label="Rezervasyona başla">
        <div className="sh-cbp-col sh-cbp-end-panel">
          <h2>Sıradaki rotan seni bekliyor</h2>
          <p>Tekneni seç, rezervasyonunu yap; cashback kendiliğinden hesaplansın.</p>
          <div className="sh-cbp-actions sh-cbp-actions--center">
            <Link href="/tekne-kiralama" className="sh-btn--white sh-cbp-btn">
              Tekneleri keşfet <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link href="/deneyimler" className="sh-cbp-btn sh-cbp-btn--ghost">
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
