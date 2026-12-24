import type { Metadata } from 'next'
import Link from '@/i18n/Link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import CopyJobLink from '@/components/careers/CopyJobLink'
import { JOBS, applyHref, jobBySlug } from '@/lib/careers'
import { SUPPORT_EMAIL } from '@/lib/contact'

interface Props {
  params: Promise<{ slug: string }>
}

export const dynamicParams = false
export const generateStaticParams = () => JOBS.map(j => ({ slug: j.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = jobBySlug((await params).slug)
  if (!job) return {}
  const title = `${job.title} — AhoyBoat Kariyer`
  const url = `/kariyer/${job.slug}`
  return {
    title,
    description: job.intro,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, siteName: 'AhoyBoat', locale: 'tr_TR', title, description: job.intro },
  }
}

export default async function JobPage({ params }: Props) {
  const job = jobBySlug((await params).slug)
  if (!job) notFound()
  const facts = [
    ['Ekip', job.team],
    ['Konum', job.location],
    ['Çalışma şekli', job.type],
    ['Çalışma yeri', job.workplace],
  ]
  return (
    <div className="sh-kr sh-kr--job">
      <div className="sh-kr-col">
        <Link href="/kariyer#pozisyonlar" className="sh-kr-back">
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" /> Tüm pozisyonlar
        </Link>
        <h1>{job.title}</h1>
        <p className="sh-kr-intro">{job.intro}</p>

        <div className="sh-kr-grid">
          <article className="sh-kr-body">
            <h2>Neler yapacaksın?</h2>
            <ul>{job.tasks.map(t => <li key={t}>{t}</li>)}</ul>
            <h2>Kimi arıyoruz?</h2>
            <ul>{job.wants.map(t => <li key={t}>{t}</li>)}</ul>
            <h2>Nasıl başvurursun?</h2>
            <p>
              CV’ni ve kendini anlatan birkaç cümleyi <a href={applyHref(job)}>{SUPPORT_EMAIL}</a> adresine gönder. Konu satırına
              pozisyonun adını yazman yeterli. Kişisel verilerin için <Link href="/gizlilik">gizlilik sayfamıza</Link> bakabilirsin.
            </p>
          </article>

          <aside className="sh-kr-card" aria-label="İlan özeti">
            <h2>İlan özeti</h2>
            <dl>
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <a href={applyHref(job)} className="sh-btn sh-btn--navy">
              Başvur <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </a>
            <CopyJobLink />
          </aside>
        </div>
      </div>
    </div>
  )
}
