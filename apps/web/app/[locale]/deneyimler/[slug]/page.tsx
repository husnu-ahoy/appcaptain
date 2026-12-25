import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import type { Locale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import { languageAlternates } from '@/i18n/seo'
import ExperienceDetail from '@/components/experience/ExperienceDetail'
import { fetchExperience, fetchExperiences } from '@/lib/api'
import { sampleExperiences, sampleExperienceById } from '@/lib/content/sampleExperiences'
import { cardFromDetail, cardFromListItem, categoryLabel, durationLabel, normalizeExperience, readDay } from '@/lib/experienceFormat'

// Dynamic rendering — experiences come from the live API, not a static list.
export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ locale: Locale; slug: string }>; searchParams?: Promise<{ tarih?: string }> }

/** Örnek deneyimler koddan, diğerleri herkese açık API'den (yalnızca yayındakiler). */
async function load(slug: string, locale: Locale) {
  const sample = sampleExperienceById(slug, locale)
  if (sample) return { exp: sample, sample: true, dto: null }
  const dto = await fetchExperience(slug, locale)
  return dto ? { exp: normalizeExperience(dto), sample: false, dto } : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  const t = await getTranslations({ locale, namespace: 'experience' })
  const data = await load(slug, locale)
  if (!data) return { title: t('notFoundTitle') }
  const { exp, sample, dto } = data
  // Öteki dilde yalnız çevirisi hazır deneyim arama motorlarına açılır.
  const untranslated = !sample && locale !== 'tr' && dto?.language !== locale
  return {
    title: `${dto?.metaTitle ?? exp.title} — AhoyBoat`,
    description: dto?.metaDescription || exp.shortDescription || `${categoryLabel(exp.category, t) ?? t('experience')} · ${durationLabel(exp.durationMinutes, t)}`,
    ...(sample || untranslated ? { robots: { index: false, follow: true } } : {}),
    ...(!sample && dto?.translations?.en ? { alternates: { languages: languageAlternates(`/deneyimler/${slug}`) } } : {}),
  }
}

export default async function ExperiencePage({ params, searchParams }: Props) {
  const { locale, slug } = await params
  setRequestLocale(locale)
  const { tarih } = (await searchParams) ?? {}
  const [data, list] = await Promise.all([load(slug, locale), fetchExperiences({ limit: 24, locale })])
  if (!data) notFound()
  // Aynı kategorideki (ana ya da ikincil) deneyimler önce gelir.
  const own = new Set([data.exp.category, ...data.exp.secondaryCategories].filter(Boolean))
  const overlap = (c: ReturnType<typeof cardFromListItem>) => (c.categories.some(x => own.has(x)) ? 1 : 0)
  // Yayında deneyim yokken benzerler de örnek deneyimlerden gelir.
  const pool = list.items.length > 0 ? list.items.map(e => cardFromListItem(e, locale)) : sampleExperiences(locale).map(e => cardFromDetail(e, locale))
  const similar = pool.filter(e => e.id !== data.exp.id).sort((a, b) => overlap(b) - overlap(a))
  return (
    <PageMessages locale={locale} names={['experience']}>
      <ExperienceDetail exp={data.exp} owner={data.dto?.owner ?? null} sample={data.sample} similar={similar} initialDay={readDay(tarih)} />
    </PageMessages>
  )
}
