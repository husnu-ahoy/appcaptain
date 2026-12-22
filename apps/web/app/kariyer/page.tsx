import type { Metadata } from 'next'
import { Anchor, Compass } from 'lucide-react'
import JobList from '@/components/careers/JobList'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { JOBS, applyHref } from '@/lib/careers'

const DESCRIPTION = 'AhoyBoat’taki açık pozisyonlar: destek, iş ortaklıkları, yazılım, tasarım ve pazarlama. Denizi herkes için erişilebilir kılmak üzere birlikte çalışalım.'

export const metadata: Metadata = {
  title: 'Kariyer — AhoyBoat',
  description: DESCRIPTION,
  alternates: { canonical: '/kariyer' },
  openGraph: { type: 'website', url: '/kariyer', siteName: 'AhoyBoat', locale: 'tr_TR', title: 'Kariyer — AhoyBoat', description: DESCRIPTION },
}

export default function KariyerPage() {
  return (
    <div className="sh-kr">
      <section className="sh-kr-hero">
        <div className="sh-kr-tags" aria-hidden="true">
          <span className="sh-kr-tag sh-kr-tag--1">İstanbul</span>
          <span className="sh-kr-tag sh-kr-tag--2">Bodrum</span>
          <span className="sh-kr-tag sh-kr-tag--3">Göcek</span>
          <span className="sh-kr-tag sh-kr-tag--4">Kaş</span>
          <span className="sh-kr-tag sh-kr-tag--5"><Anchor size={26} strokeWidth={2} /></span>
          <span className="sh-kr-tag sh-kr-tag--6"><Compass size={26} strokeWidth={2} /></span>
        </div>
        <h1>Denizi herkese birlikte açalım.</h1>
        <p>Denizi hayatın bir parçası yapan, misafirperver bir ekosistem geliştiriyoruz. Mürettebatta sana da yer var.</p>
        <a href="#pozisyonlar" className="sh-btn sh-btn--navy">Açık pozisyonları gör</a>
      </section>

      <section className="sh-kr-col sh-kr-open" id="pozisyonlar" aria-labelledby="kr-open">
        <h2 id="kr-open">{JOBS.length} açık pozisyon</h2>
        <JobList />
      </section>

      <section className="sh-kr-col" aria-labelledby="kr-any">
        <div className="sh-kr-any">
          <DolphinMascot className="sh-kr-mascot" />
          <div>
            <h2 id="kr-any">Sana uygun ilan yok mu?</h2>
            <p>Kendini kısaca anlat, CV’ni ekle. Uygun bir yer açıldığında yazalım.</p>
          </div>
          <a href={applyHref()} className="sh-btn sh-btn--white">Açık başvuru gönder</a>
        </div>
      </section>
    </div>
  )
}
