import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import { languageAlternates } from '@/i18n/seo'
import ExperiencesClient from './ExperiencesClient'
import { fetchExperiences } from '@/lib/api'
import { sampleExperiences } from '@/lib/content/sampleExperiences'
import { resolveTur } from '@/lib/content/experienceTypes'
import { cardFromDetail, cardFromListItem, readDay } from '@/lib/experienceFormat'

// Data comes from the live API — don't try to prerender at build time.
export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ locale: Locale }>
  searchParams: Promise<{ tur?: string; q?: string; city?: string; tarih?: string; yakin?: string }>
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'experience' })
  const { tur, yakin } = await searchParams
  const { group, type } = resolveTur(tur)
  const alternates = { languages: languageAlternates(group || type ? `/deneyimler?tur=${tur}` : '/deneyimler') }
  // Konuma göre sıralama kişiye özeldir: arama motorları sayfanın asıl adresini dizine alır.
  if (yakin) return { title: t('metaTitle'), description: t('metaDescription'), alternates, robots: { index: false, follow: true } }
  if (type) return { title: `${t(`types.${type.slug}.label`)} — AhoyBoat`, description: t(`types.${type.slug}.desc`), alternates }
  if (group) return { title: t('groupMetaTitle', { name: t(`groups.${group.slug}.label`) }), description: t(`groups.${group.slug}.desc`), alternates }
  return { title: t('metaTitle'), description: t('metaDescription'), alternates }
}

export default async function DeneyimlerPage({ params, searchParams }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const { tur, q, city, tarih, yakin } = await searchParams
  const { items } = await fetchExperiences({ limit: 100, locale })
  // Yayında deneyim yokken örnek deneyimler gösterilir (rezervasyona kapalı, "Örnek deneyim" etiketli).
  const experiences = items.length > 0 ? items.map(e => cardFromListItem(e, locale)) : sampleExperiences(locale).map(e => cardFromDetail(e, locale))
  const { group, type } = resolveTur(tur)
  return (
    <PageMessages locale={locale} names={['experience', 'filters']}>
      <ExperiencesClient
        // A header search made on this page is a new search: start fresh.
        key={[city, tarih, yakin].join('|')}
        experiences={experiences}
        initialGroup={group?.slug ?? null}
        initialType={type?.slug ?? null}
        initialQuery={(q ?? city ?? '').trim()}
        day={readDay(tarih)}
        initialNear={yakin === '1'}
      />
    </PageMessages>
  )
}
