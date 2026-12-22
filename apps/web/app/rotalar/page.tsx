import type { Metadata } from 'next'
import RouteList from '@/components/routes/RouteList'

const TITLE = 'Rota Haritaları: Durak Durak Tekne Rotaları — AhoyBoat'
const DESCRIPTION = 'İstanbul, Göcek, Fethiye, Bodrum, Marmaris ve Kekova için haritalı tekne rotaları: duraklar, süre ve yaklaşık mesafe.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/rotalar' },
  openGraph: { type: 'website', url: '/rotalar', siteName: 'AhoyBoat', locale: 'tr_TR', title: TITLE, description: DESCRIPTION },
}

export default function RotalarPage() {
  return (
    <div className="sh-rt">
      <div className="sh-rt-col">
        <header className="sh-rt-head">
          <h1>Rota Haritaları</h1>
          <p>Nereden başlayacağını bilmiyorsan haritaya bak, durakları incele, fikir al. Rotalar öneridir; süre ve kalkış seçenekleri teknelerin ilanlarında yazar.</p>
        </header>
        <RouteList />
      </div>
    </div>
  )
}
