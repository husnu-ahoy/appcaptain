import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { OG_LOCALE } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Link from '@/i18n/Link'
import type { Locale } from '@/i18n/config'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import HelpContact from '@/components/help/HelpContact'
import { helpHref, type HelpBlock } from '@/lib/help'
import { helpArticles, helpBySlug } from '@/lib/helpArticles'

interface Props {
  params: Promise<{ locale: Locale; slug: string }>
}

export const dynamicParams = false
export const generateStaticParams = ({ params }: { params: { locale: string } }) => helpArticles(params.locale as Locale).map(a => ({ slug: a.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  const t = await getTranslations({ locale, namespace: 'help' })
  const a = helpBySlug(slug, locale)
  if (!a) return {}
  const title = t('ahoyboatHelpCentre', { title: a.title })
  return {
    title,
    description: a.summary,
    alternates: { canonical: localizePath(helpHref(a.slug), locale), languages: languageAlternates(helpHref(a.slug)) },
    openGraph: { type: 'article', url: localizePath(helpHref(a.slug), locale), siteName: 'AhoyBoat', locale: OG_LOCALE[locale], title, description: a.summary },
  }
}

function Block({ block }: { block: HelpBlock }) {
  if (typeof block === 'string') return <p>{block}</p>
  if ('steps' in block) return <ol>{block.steps.map(s => <li key={s}>{s}</li>)}</ol>
  return <ul>{block.list.map(s => <li key={s}>{s}</li>)}</ul>
}

export default async function HelpArticlePage({ params }: Props) {
  const { locale, slug } = await params
  setRequestLocale(locale)
  const t = await getTranslations('help')
  const a = helpBySlug(slug, locale)
  if (!a) notFound()
  const related = helpArticles(locale).filter(x => x.audience === a.audience && x.slug !== a.slug)
    .sort((x, y) => Number(y.topic === a.topic) - Number(x.topic === a.topic))
    .slice(0, 4)
  return (
    <div className="sh-hp sh-hp--article">
      <div className="sh-hp-col">
        <Link href="/yardim-merkezi" className="sh-hp-back">
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" /> {t('helpCentre')}
        </Link>
        <div className="sh-hp-grid">
          <article>
            <p className="sh-hp-kicker">{a.audience === 'kaptan' ? t('captain') : t('guest')} · {a.topic}</p>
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
            <h2>{t('relatedTopics')}</h2>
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
