import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import ListingFaq from '@/components/listing/ListingFaq'
import AffiliateForm from '@/components/partner/AffiliateForm'
import { AudienceArt, StepFlag } from '@/components/partner/PartnerArt'

export const metadata: Metadata = {
  title: 'Tanıtım Ortaklığı — AhoyBoat',
  description: 'İçerik üreticileri, blog yazarları ve şirketler için AhoyBoat tanıtım ortaklığı. Ücretsiz kaydol, denizi takipçilerinle paylaş, birlikte kazanalım.',
  alternates: { canonical: '/tanitim-ortagi' },
}

/**
 * /tanitim-ortagi (12-23): solda tam boy fotoğraf, sağda kayıt formu; alt bilgideki bağlantı doğrudan forma açılır.
 * Oran, ödeme günü ve takip yöntemi belirlenmediği için sayı verilmez; "koşulları e-postayla iletiriz" denir.
 */
const AUDIENCE = [
  { kind: 'uretici', title: 'İçerik üreticileri', text: 'Instagram, YouTube ya da TikTok’ta gezi, şehir ve deniz paylaşıyorsan.' },
  { kind: 'blog', title: 'Blog ve siteler', text: 'Yazılarında rota, tatil ya da İstanbul önerileri veriyorsan.' },
  { kind: 'sirket', title: 'Şirketler', text: 'Misafirlerine, çalışanlarına ya da topluluğuna denizi önermek istiyorsan.' },
] as const

const STEPS = [
  { title: 'Kaydol', text: 'Formu doldur, kanalının adresini ekle.' },
  { title: 'Koşulları konuşalım', text: 'Ekibimiz kanalına bakar; oranı, takip yöntemini ve ödeme günlerini yazılı iletir.' },
  { title: 'Kendi dilinle anlat', text: 'Beğendiğin tekneyi, deneyimi ya da rotayı takipçilerinle paylaş.' },
  { title: 'Birlikte kazanalım', text: 'Kazancın, baştan anlaştığımız koşullara göre hesaplanır.' },
]

const SHARE = [
  { img: '/home/loc-bebek.webp', title: ['Boğaz’da', 'bir öğleden sonra'], cta: 'Tekneler', href: '/tekne-kiralama' },
  { img: '/home/promo-deneyim-kutlama.webp', title: ['Yeni bir', 'deneyim'], cta: 'Deneyimler', href: '/deneyimler' },
  { img: '/home/promo-gocek-koylar.webp', title: ['Haritada', 'yeni bir rota'], cta: 'Rotalar', href: '/rotalar' },
]

const FAQ = [
  { q: 'Kimler tanıtım ortağı olabilir?', a: 'İçerik üreticileri, blog ve site sahipleri, şirketler. Belirli bir takipçi sayısı şartı koymuyoruz; kanalının konusuna ve diline bakarız.' },
  { q: 'Ne kadar kazanırım?', a: 'Oran ve ödeme koşulları kanalına ve birlikte çalışma biçimimize göre belirlenir. Kaydından sonra ekibimiz bunları sana yazılı olarak iletir.' },
  { q: 'Kaydolunca bir yükümlülük altına girer miyim?', a: 'Hayır. Kayıt ücretsizdir ve bağlayıcı değildir. Koşulları gördükten sonra devam edip etmeyeceğine sen karar verirsin.' },
  { q: 'Paylaşımlarımda iş birliği olduğunu belirtmeli miyim?', a: 'Evet. Tanıtım içeren paylaşımlarında bunu takipçilerinin göreceği biçimde açıkça belirtmen gerekir.' },
]

export default function AffiliatePage() {
  return (
    <div className="sh-home sh-to sh-af">
      <section className="sh-af-hero" aria-labelledby="af-title">
        <div className="sh-af-panel">
          {/* Fotoğraf: Göcek koyları, Unsplash (uB1FrFKCZdY; gövdedeki firma adı rötuşla çıkarıldı) — Unsplash Lisansı */}
          <Image src="/pages/ortaklar/gocek-yelkenli.webp" alt="" fill priority sizes="(max-width: 860px) 100vw, 75vw" />
          <div>
            <h1 className="sh-to-title" id="af-title">
              Denizi anlat, <b>birlikte kazanalım.</b>
            </h1>
            <p className="sh-to-lede">AhoyBoat’ı takipçilerinle, okurlarınla ya da misafirlerinle buluştur. Kaydol, koşulları birlikte belirleyelim.</p>
          </div>
        </div>
        <div className="sh-af-side" id="kayit">
          <AffiliateForm />
        </div>
      </section>

      <div className="sh-container sh-af-who">
        <h2 className="sh-to-h2 sh-to-h2--mid">
          Denizi seven <b>bir kitlen varsa</b>
        </h2>
        <ul>
          {AUDIENCE.map(a => (
            <li key={a.kind}>
              <AudienceArt kind={a.kind} />
              <h3>{a.title}</h3>
              <p>{a.text}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="sh-container sh-to-steps">
        <h2 className="sh-to-h2 sh-to-h2--mid">
          Nasıl <b>ilerliyoruz?</b>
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

      <div className="sh-af-share">
        <div className="sh-container">
          <h2 className="sh-to-h2">
            Paylaşacak <b>çok şey var</b>
          </h2>
        </div>
        <div className="sh-container sh-promos">
          {SHARE.map(p => (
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

      <div className="sh-container sh-to-faq">
        <ListingFaq items={FAQ} />
      </div>

      <div className="sh-container sh-to-end">
        <div className="sh-deal">
          <div className="sh-deal-text">
            <h2 className="sh-deal-title">Hikâyeni denize taşı</h2>
            <p className="sh-deal-sub">Kayıt ücretsiz. Kanalını tanıt, gerisini birlikte konuşalım.</p>
          </div>
          <a href="#kayit" className="sh-btn sh-btn--white">
            Kaydol
          </a>
        </div>
      </div>
    </div>
  )
}
