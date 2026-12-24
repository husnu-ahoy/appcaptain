import type { Metadata } from 'next'
// Ana sayfa — Figma tasarımı (components/home). İçerik: components/home/content.ts
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { draftMode } from 'next/headers'
import HomeHero from '@/components/home/HomeHero'
import { HomeImagesProvider } from '@/components/home/HomeImages'
import { heroTicket } from '@/components/home/heroTicket'
import { BoatTypeCards, CashbackCard, DiscoverBanner, ExperienceCards } from '@/components/home/HomeStatic'
import AhoyAssistant from '@/components/chat/AhoyAssistant'
import {
  BlogRail,
  Newsletter,
  PlanTrip,
  PopularLocations,
  PopularSearches,
  RailSection,
  Testimonials,
} from '@/components/home/HomeInteractive'
import { fetchChatEnabled, fetchExperiences } from '@/lib/api'
import { fetchBlogList } from '@/lib/blog'
import { fetchHomeImages } from '@/lib/cms/homeImages'
import { fetchHomepageDestinations, fetchPublishedDestinations } from '@/lib/destinations'
import { sampleExperiences } from '@/lib/content/sampleExperiences'
import { cardFromDetail, cardFromListItem, experienceMatchesText } from '@/lib/experienceFormat'
import { ISTANBUL_LOCATIONS } from '@/components/home/content'
import { ldJson, organizationLd } from '@/lib/structuredData'
import { isLocale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import { notFound } from 'next/navigation'

export const revalidate = 60

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  return isLocale(locale) ? { alternates: { canonical: localizePath('/', locale), languages: languageAlternates('/') } } : {}
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  setRequestLocale(locale)
  const t = await getTranslations('home')
  const meta = await getTranslations('meta')
  const experienceT = await getTranslations('experience')
  const preview = (await draftMode()).isEnabled
  // Hero kartındaki bilet fiyatı /deneyimler ile aynı kaynaktan: yayındakiler, yoksa örnekler.
  const [{ items }, homeDestinations, published, chatEnabled, blog, images] = await Promise.all([
    fetchExperiences({ limit: 100, locale }),
    // Destinations an admin published for the homepage; null keeps the designed lists.
    fetchHomepageDestinations(),
    fetchPublishedDestinations(),
    // Ahoy Asistan deneyimlerin altında; API'de kapalıysa bölüm hiç çizilmez.
    fetchChatEnabled(),
    // Deniz Rehberi'nin en yeni yazıları; hiç yazı yoksa bölüm çizilmez.
    fetchBlogList({ language: locale, limit: 8 }),
    // Sayfadaki sabit görsellerin hepsi Sanity'den (Ana sayfa görselleri); boş yer sitedeki dosyayı kullanır.
    fetchHomeImages(preview),
  ])
  const blogPosts = blog.items.map(p => ({ slug: p.slug, title: p.title, excerpt: p.excerpt, coverImageUrl: p.coverImageUrl, coverPosition: p.coverPosition, publishedAt: p.publishedAt }))
  const real = items.map(e => cardFromListItem(e, locale))
  const cards = real.length > 0 ? real : sampleExperiences(locale).map(e => cardFromDetail(e, locale))
  // Popüler lokasyonlardaki deneyim sayıları: yalnızca yayındaki gerçek deneyimler (örnekler sayılmaz),
  // /deneyimler?city= ile aynı eşleşme kuralıyla. Hiç yoksa 0 yazılır.
  const placeNames = ISTANBUL_LOCATIONS.map(l => l.name)
  const experienceCounts = Object.fromEntries(placeNames.map(n => [n, real.filter(e => experienceMatchesText(e, n, experienceT, locale)).length]))

  return (
    <PageMessages locale={locale} names={['home', 'assistant']}>
    <HomeImagesProvider images={images}>
    {images.hero1Desktop.src.startsWith('https:') && <link rel="preconnect" href="https://cdn.sanity.io" />}
    {preview && (
      <p className="sh-preview-bar" role="status">
        {t('preview')}{' '}
        {/* not next/link: a prefetch would already leave the preview */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/api/onizleme/kapat?sayfa=ana">{t('leavePreview')}</a>
      </p>
    )}
    <div className="sh-home sh-home--index">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(organizationLd(locale, meta('organization'))) }} />
      <HomeHero ticket={heroTicket(cards, locale)} variant="c" destinations={published.map(d => ({ name: d.name, slug: d.slug }))} />

      <section className="sh-sect sh-sect--white" aria-label={t('sections.rentals')}>
        <RailSection
          title={t('boatTypes.title')}
          moreHref="/tekne-kiralama"
          subtitle={t('boatTypes.subtitle')}
        >
          <BoatTypeCards />
        </RailSection>
        <RailSection
          title={t('experiences.title')}
          moreHref="/deneyimler"
          subtitle={t('experiences.subtitle')}
        >
          <ExperienceCards />
        </RailSection>
        {chatEnabled && <AhoyAssistant variant="home" />}
        <CashbackCard />
      </section>

      <PopularLocations destinations={published} experienceCounts={experienceCounts} />

      <section className="sh-sect sh-sect--white" aria-label={t('sections.plan')}>
        <PlanTrip publishedSlugs={published.map(d => d.slug)} />
        <DiscoverBanner />
      </section>

      <Testimonials />
      {blogPosts.length > 0 && <BlogRail posts={blogPosts} />}

      <section className="sh-sect sh-sect--white" aria-label={t('sections.searches')}>
        <PopularSearches destinations={homeDestinations} />
        <Newsletter />
      </section>
    </div>
    </HomeImagesProvider>
    </PageMessages>
  )
}
