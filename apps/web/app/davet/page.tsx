import type { Metadata } from 'next'
import { Link2, Sailboat, UserPlus } from 'lucide-react'
import GiftFaq from '@/components/gift/GiftFaq'
import { GiftHeroArtLeft, GiftHeroArtRight } from '@/components/gift/GiftHeroArt'
import InvitePanel from '@/components/invite/InvitePanel'
import DolphinMascot from '@/components/sh/DolphinMascot'

export const metadata: Metadata = {
  title: 'Arkadaşını davet et | AhoyBoat',
  description: 'Davet kodunu ve bağlantını arkadaşlarınla paylaş; bir sonraki buluşmanız denizde olsun.',
  robots: { index: false, follow: false },
}

const STEPS = [
  { icon: Link2, title: 'Bağlantını gönder', text: 'Davet bağlantını ya da kodunu WhatsApp, mesaj veya e-postayla arkadaşına ilet.' },
  { icon: UserPlus, title: 'Arkadaşın üye olsun', text: 'Bağlantıyla gelip üye olduğunda davetin hesabına kaydedilir; ek bir şey yapması gerekmez.' },
  { icon: Sailboat, title: 'Buluşma yerini siz seçin', text: 'Tekneye ya da deneyime birlikte karar verin; rezervasyonunuzu AhoyBoat üzerinden yapın.' },
]

const FAQ = [
  {
    q: 'Davet etmenin bir ödülü var mı?',
    a: 'Şu an davete bağlı bir ödül yok. Davetler hesaplara kaydediliyor; bir davet programı başlatırsak burada duyuracağız.',
  },
  {
    q: 'Davet kodum nereden geliyor?',
    a: 'Kod hesabına özel ve sabittir; her girişte aynı kodu görürsün. Değiştirmen ya da yenilemen gerekmez.',
  },
  {
    q: 'Arkadaşım bağlantı yerine kodu kullanabilir mi?',
    a: 'Evet. Bu sayfaya gelip kodu yazması yeterli; sonra üye olduğunda davetin hesabına kaydedilir.',
  },
  {
    q: 'Zaten üye olan birini davet edebilir miyim?',
    a: 'Davet yalnızca yeni açılan hesaplara kaydedilir. Zaten üye olan arkadaşınla yine de tekne seçip birlikte rezervasyon yapabilirsiniz.',
  },
]

/** /davet: hediye kartı sayfasıyla aynı düzen (lacivert bant, beyaz zemin, ortalanmış sütun). */
export default function DavetPage() {
  return (
    <div className="sh-gc sh-iv">
      <section className="sh-gc-hero" aria-labelledby="iv-title">
        <GiftHeroArtLeft />
        <GiftHeroArtRight />
        <div className="sh-gc-hero-copy">
          <h1 id="iv-title">Arkadaşını AhoyBoat’a davet et</h1>
          <p>Bir sonraki buluşmanız denizde olsun. Bağlantını gönder; arkadaşların üye olduğunda davetin hesaplarına kaydedilir.</p>
        </div>
      </section>

      <section className="sh-gc-main" aria-label="Davet kodu ve bağlantısı">
        <div className="sh-gc-col sh-iv-col">
          <DolphinMascot className="sh-iv-mascot" />
          <InvitePanel />
        </div>
      </section>

      <section className="sh-gc-why" aria-labelledby="iv-how">
        <div className="sh-gc-col sh-gc-col--wide">
          <h2 id="iv-how">Nasıl işler?</h2>
          <ul className="sh-gc-benefits">
            {STEPS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={56} strokeWidth={1.4} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sh-gc-faq" aria-labelledby="iv-faq">
        <div className="sh-gc-col">
          <h2 id="iv-faq">Aklına takılan bir şey mi var?</h2>
          <GiftFaq items={FAQ} />
        </div>
      </section>
    </div>
  )
}
