import type { Metadata } from 'next'
import { Gift, Sailboat, Sun } from 'lucide-react'
import GiftCardForm from '@/components/gift/GiftCardForm'
import GiftFaq from '@/components/gift/GiftFaq'
import { GiftHeroArtLeft, GiftHeroArtRight } from '@/components/gift/GiftHeroArt'

export const metadata: Metadata = {
  title: 'Hediye kartı — AhoyBoat',
  description:
    'Sevdiğin birine denizde geçireceği bir gün hediye et. Tutarı seç, mesajını yaz; ödeme adımını ve kart kodunu AhoyBoat ekibi e-postayla iletir.',
  alternates: { canonical: '/hediye-karti' },
}

const BENEFITS = [
  {
    icon: Sailboat,
    title: 'Tekne ya da deneyim',
    text: 'Kart AhoyBoat’taki tekne kiralamalarında ve deniz deneyimlerinde geçerli. Nasıl kullanacağına kartı alan karar verir.',
  },
  {
    icon: Gift,
    title: 'Kişisel mesajınla',
    text: 'Yazdığın mesaj kartla birlikte iletilir. Alıcının e-postasını yazmazsan kart kodunu sana göndeririz, sen verirsin.',
  },
  {
    icon: Sun,
    title: 'Tarihi alıcı seçer',
    text: 'Doğum günü, yıl dönümü ya da sadece bir teşekkür: kart elindeyken uygun günü kendisi belirler.',
  },
]

const FAQ = [
  {
    q: 'Ödemeyi nasıl yapacağım?',
    a: 'Şu an siteden ödeme alınmıyor. Talebini gönderdikten sonra AhoyBoat ekibi ödeme adımını e-postayla iletir; ödeme tamamlanmadan kart kodu oluşturulmaz.',
  },
  {
    q: 'Kart kodu kime ve ne zaman gönderilir?',
    a: 'Ödeme tamamlandıktan sonra gönderilir. Alıcının e-postasını yazdıysan ona, yazmadıysan sana iletilir.',
  },
  {
    q: 'Hangi tutarları seçebilirim?',
    a: '500, 1.000, 1.500, 2.000 ya da 2.500 TL’yi seçebilir veya 250 TL ile 50.000 TL arasında istediğin tutarı yazabilirsin.',
  },
  {
    q: 'Belirli bir tekne ya da deneyim seçmem gerekiyor mu?',
    a: 'Hayır. Kart bir tutar taşır; tekneyi, rotayı ve günü kartı alan kişi kendisi seçer.',
  },
  {
    q: 'Kartı nasıl kullanırım?',
    a: 'Kartın nasıl kullanılacağı ve geçerlilik koşulları kart koduyla birlikte e-postada yazar. Sorunda destek ekibimize yazabilirsin.',
  },
]

export default function GiftCardPage() {
  return (
    <div className="sh-gc">
      <section className="sh-gc-hero" aria-labelledby="gc-title">
        <GiftHeroArtLeft />
        <GiftHeroArtRight />
        <div className="sh-gc-hero-copy">
          <h1 id="gc-title">Bir AhoyBoat hediye kartı hediye et</h1>
          <p>Sevdiklerine zaman hediye et: bir tekne mi, bir deneyim mi, hangi gün mü? Kararı onlar versin.</p>
        </div>
      </section>

      <section className="sh-gc-main" aria-label="Hediye kartı talebi">
        <div className="sh-gc-col">
          <GiftCardForm />
        </div>
      </section>

      <section className="sh-gc-why" aria-labelledby="gc-why">
        <div className="sh-gc-col sh-gc-col--wide">
          <h2 id="gc-why">Düşünülmüş bir hediye, birkaç adımda</h2>
          <ul className="sh-gc-benefits">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={56} strokeWidth={1.4} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sh-gc-faq" aria-labelledby="gc-faq">
        <div className="sh-gc-col">
          <h2 id="gc-faq">Aklına takılan bir şey mi var?</h2>
          <GiftFaq items={FAQ} />
        </div>
      </section>
    </div>
  )
}
