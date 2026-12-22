import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import HelpContact from '@/components/help/HelpContact'
import { HELP_ARTICLES, helpBySlug, helpHref, type HelpBlock } from '@/lib/help'

interface Props {
  params: Promise<{ slug: string }>
}

export const dynamicParams = false
export const generateStaticParams = () => HELP_ARTICLES.map(a => ({ slug: a.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = helpBySlug((await params).slug)
  if (!a) return {}
  const title = `${a.title} — AhoyBoat Yardım Merkezi`
  return {
    title,
    description: a.summary,
    alternates: { canonical: helpHref(a.slug) },
    openGraph: { type: 'article', url: helpHref(a.slug), siteName: 'AhoyBoat', locale: 'tr_TR', title, description: a.summary },
  }
}

function Block({ block }: { block: HelpBlock }) {
  if (typeof block === 'string') return <p>{block}</p>
  if ('steps' in block) return <ol>{block.steps.map(s => <li key={s}>{s}</li>)}</ol>
  return <ul>{block.list.map(s => <li key={s}>{s}</li>)}</ul>
}

export default async function HelpArticlePage({ params }: Props) {
  const a = helpBySlug((await params).slug)
  if (!a) notFound()
  const related = HELP_ARTICLES.filter(x => x.audience === a.audience && x.slug !== a.slug)
    .sort((x, y) => Number(y.topic === a.topic) - Number(x.topic === a.topic))
    .slice(0, 4)
  return (
    <div className="sh-hp sh-hp--article">
      <div className="sh-hp-col">
        <Link href="/yardim-merkezi" className="sh-hp-back">
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" /> Yardım Merkezi
        </Link>
        <div className="sh-hp-grid">
          <article>
            <p className="sh-hp-kicker">{a.audience === 'kaptan' ? 'Kaptan' : 'Misafir'} · {a.topic}</p>
            <h1>{a.title}</h1>
            <p className="sh-hp-lead">{a.summary}</p>
            <div className="sh-hp-body">
              {a.body.map((b, i) => (
                <Block key={i} block={b} />
              ))}
            </div>
            {a.links && (
              <div className="sh-hp-links">
                {a.links.map(l => (
                  <Link key={l.href} href={l.href} className="sh-btn sh-btn--white">
                    {l.label} <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}
            <h2>İlgili konular</h2>
            <ul className="sh-hp-related">
              {related.map(r => (
                <li key={r.slug}>
                  <Link href={helpHref(r.slug)}>{r.title}</Link>
                </li>
              ))}
            </ul>
          </article>
          <HelpContact />
        </div>
      </div>
    </div>
  )
}
