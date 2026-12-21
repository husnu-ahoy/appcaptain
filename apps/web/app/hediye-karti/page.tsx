import type { Metadata } from 'next'
import { CalendarHeart, MailCheck, Sailboat } from 'lucide-react'
import { FaqList } from '@/components/pages/Editorial'
import GiftCardForm from '@/components/gift/GiftCardForm'

export const metadata: Metadata = {
  title: 'Hediye kartı — Ahoy Boat',
  description:
    'Sevdiğin birine denizde bir gün hediye et. Tutarı seç, kişisel mesajını yaz; Ahoy ekibi ödeme adımını ve kart kodunu e-postayla iletir.',
  alternates: { canonical: '/hediye-karti' },
}

const BENEFITS = [
  {
    icon: Sailboat,
    title: 'Tekne ya da deneyim, seçim onun',
    text: 'Kart Ahoy’daki tekne kiralamalarında ve deneyimlerde kullanılabilir; nereye, hangi tekneyle gideceğine alıcı karar verir.',
  },
  {
    icon: CalendarHeart,
    title: 'Tarihi alıcı belirler',
    text: 'Doğum günü, yıl dönümü ya da sadece teşekkür: kart elindeyken uygun günü kendisi seçer.',
  },
  {
    icon: MailCheck,
    title: 'Kişisel mesajınla',
    text: 'Yazdığın mesaj kartla birlikte iletilir. Alıcının e-postasını yazmazsan kodu sana göndeririz, sen verirsin.',
  },
]

const STEPS = [
  { title: 'Tutarı seç, talebi gönder.', text: 'Tutarı, alıcıyı ve mesajını yaz. Bu adımda ödeme alınmaz.' },
  { title: 'Ödeme bilgisi e-postana gelsin.', text: 'Ahoy ekibi talebini inceler ve ödeme adımını e-postayla iletir.' },
  { title: 'Kart kodu iletilsin.', text: 'Ödeme tamamlanınca kart kodu alıcıya ya da sana gönderilir.' },
]

const FAQ = [
  {
    q: 'Ödemeyi nasıl yapacağım?',
    a: 'Şu an siteden ödeme alınmıyor. Talebini gönderdikten sonra Ahoy ekibi ödeme adımını e-postayla iletir; ödeme tamamlanmadan kart kodu oluşturulmaz.',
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
    q: 'Kartı nasıl kullanırım?',
    a: 'Kartın nasıl kullanılacağı ve geçerlilik koşulları kart koduyla birlikte e-postada yazar. Sorunda destek ekibimize yazabilirsin.',
  },
]

export default function GiftCardPage() {
  return (
    <div className="sh-home sh-gc">
      <section className="sh-gc-hero" aria-labelledby="gc-title">
        <div className="sh-container">
          <p className="sh-gc-kicker">Ahoy hediye kartı</p>
          <h1 id="gc-title" className="sh-gc-title">
            Denizde bir gün
            <span>hediye et.</span>
          </h1>
          <p className="sh-gc-lead">Tutarı seç, kişisel mesajını ekle. Tekneyi, rotayı ve günü kartı alan kişi seçsin.</p>
          <GiftCardForm />
        </div>
      </section>

      <section className="sh-sect sh-sect--white sh-gc-sect" aria-labelledby="gc-why">
        <div className="sh-container">
          <h2 id="gc-why" className="sh-gc-label">
            Neden Ahoy hediye kartı?
          </h2>
          <ul className="sh-gc-benefits">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className="sh-gc-benefit-ico" aria-hidden="true">
                  <Icon size={24} strokeWidth={1.7} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>

          <h2 className="sh-gc-label">Nasıl işler?</h2>
          <ol className="sh-gc-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <b>{i + 1}</b>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="sh-gc-faq">
            <h2>Sorular</h2>
            <FaqList items={FAQ} />
          </div>
        </div>
      </section>
    </div>
  )
}
