import type { Metadata } from 'next'
import Link from 'next/link'
import HelpContact from '@/components/help/HelpContact'
import HelpSearch from '@/components/help/HelpSearch'
import HelpTabs from '@/components/help/HelpTabs'
import { CashbackArt, TrustArt } from '@/components/pages/AboutArt'
import DolphinMascot from '@/components/sh/DolphinMascot'

const TITLE = 'Yardım Merkezi — AhoyBoat'
const DESCRIPTION = 'Tekne kiralama, deneyimler, ödeme, iptal ve hesap işlemleri hakkında kısa ve açık yanıtlar.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/yardim-merkezi' },
  openGraph: { type: 'website', url: '/yardim-merkezi', siteName: 'AhoyBoat', locale: 'tr_TR', title: TITLE, description: DESCRIPTION },
}

export default function YardimMerkeziPage() {
  return (
    <div className="sh-hp">
      <section className="sh-hp-hero">
        <DolphinMascot mood="help" className="sh-hp-mascot" />
        <h1>Ahoy! Nerede takıldın?</h1>
        <HelpSearch />
      </section>

      <HelpTabs />

      <section className="sh-hp-col sh-hp-more" aria-label="Daha fazlası">
        <Link href="/yardim-merkezi/guvenlik" className="sh-hp-art sh-hp-art--blue">
          <TrustArt />
          <b>Güvenlik</b>
          <span>İlanları nasıl inceliyoruz, denizde nelere dikkat etmelisin?</span>
        </Link>
        <Link href="/cashback" className="sh-hp-art sh-hp-art--sand">
          <CashbackArt />
          <b>Cashback programı</b>
          <span>%4 indirim ve %10 cashback seçeneği nasıl çalışır?</span>
        </Link>
        <HelpContact />
      </section>
    </div>
  )
}
