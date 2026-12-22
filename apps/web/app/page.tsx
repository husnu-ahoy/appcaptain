import type { Metadata } from 'next'
// Ana sayfa — Figma tasarımı (components/home). İçerik: components/home/content.ts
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
import { fetchBoats, fetchChatEnabled, fetchExperiences, MAP_RESULT_LIMIT } from '@/lib/api'
import { fetchBlogList } from '@/lib/blog'
import { fetchHomeImages } from '@/lib/cms/homeImages'
import { fetchHomepageDestinations, fetchPublishedDestinations } from '@/lib/destinations'
import { SAMPLE_EXPERIENCES } from '@/lib/content/sampleExperiences'
import { cardFromDetail, cardFromListItem, experienceMatchesText } from '@/lib/experienceFormat'
import { ISTANBUL_LOCATIONS } from '@/components/home/content'
import { ldJson, organizationLd } from '@/lib/structuredData'

export const revalidate = 60

export const metadata: Metadata = { alternates: { canonical: '/' } }

export default async function HomePage() {
  const preview = (await draftMode()).isEnabled
  // Hero kartındaki bilet fiyatı /deneyimler ile aynı kaynaktan: yayındakiler, yoksa örnekler.
  const [{ items }, homeDestinations, published, boatList, chatEnabled, blog, images] = await Promise.all([
    fetchExperiences({ limit: 100 }),
    // Destinations an admin published for the homepage; null keeps the designed lists.
    fetchHomepageDestinations(),
    fetchPublishedDestinations(),
    // "Seyahatini planla" haritası: yayındaki tüm teknelerin konumları (API en çok 300 verir).
    fetchBoats({ limit: MAP_RESULT_LIMIT }),
    // Ahoy Asistan deneyimlerin altında; API'de kapalıysa bölüm hiç çizilmez.
    fetchChatEnabled(),
    // Deniz Rehberi'nin en yeni yazıları; hiç yazı yoksa bölüm çizilmez.
    fetchBlogList({ limit: 8 }),
    // Sayfadaki sabit görsellerin hepsi Sanity'den (Ana sayfa görselleri); boş yer sitedeki dosyayı kullanır.
    fetchHomeImages(preview),
  ])
  const blogPosts = blog.items.map(p => ({ slug: p.slug, title: p.title, excerpt: p.excerpt, coverImageUrl: p.coverImageUrl, coverPosition: p.coverPosition, publishedAt: p.publishedAt }))
  const real = items.map(cardFromListItem)
  const cards = real.length > 0 ? real : SAMPLE_EXPERIENCES.map(cardFromDetail)
  // Popüler lokasyonlardaki deneyim sayıları: yalnızca yayındaki gerçek deneyimler (örnekler sayılmaz),
  // /deneyimler?city= ile aynı eşleşme kuralıyla. Hiç yoksa 0 yazılır.
  const placeNames = ISTANBUL_LOCATIONS.map(l => l.name)
  const experienceCounts = Object.fromEntries(placeNames.map(n => [n, real.filter(e => experienceMatchesText(e, n)).length]))

  return (
    <HomeImagesProvider images={images}>
    {images.hero1Desktop.src.startsWith('https:') && <link rel="preconnect" href="https://cdn.sanity.io" />}
    {preview && (
      <p className="sh-preview-bar" role="status">
        Önizleme: yayınlanmamış görselleri görüyorsun ·{' '}
        {/* not next/link: a prefetch would already leave the preview */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/api/onizleme/kapat?sayfa=ana">Önizlemeden çık</a>
      </p>
    )}
    <div className="sh-home sh-home--index">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(organizationLd()) }} />
      <HomeHero ticket={heroTicket(cards)} variant="c" destinations={published.map(d => ({ name: d.name, slug: d.slug }))} />

      <section className="sh-sect sh-sect--white" aria-label="Kiralama ve deneyimler">
        <RailSection
          title="Tekne türüne göre seç"
          moreHref="/tekne-kiralama"
          subtitle="Tekne tiplerini karşılaştır, seyahat planına uygun kiralama seçeneğini belirle."
        >
          <BoatTypeCards />
        </RailSection>
        <RailSection
          title="Tercihlerine uygun deneyimler"
          moreHref="/deneyimler"
          subtitle="Sevdiğin aktivitelerden yeni meraklarına, birbirinden farklı deniz deneyimlerini keşfet."
        >
          <ExperienceCards />
        </RailSection>
        {chatEnabled && <AhoyAssistant variant="home" />}
        <CashbackCard />
      </section>

      <PopularLocations destinations={published} experienceCounts={experienceCounts} />

      <section className="sh-sect sh-sect--white" aria-label="Seyahatini planla">
        <PlanTrip boats={boatList.items} publishedSlugs={published.map(d => d.slug)} />
        <DiscoverBanner />
      </section>

      <Testimonials />
      {blogPosts.length > 0 && <BlogRail posts={blogPosts} />}

      <section className="sh-sect sh-sect--white" aria-label="Popüler aramalar">
        <PopularSearches destinations={homeDestinations} />
        <Newsletter />
      </section>
    </div>
    </HomeImagesProvider>
  )
}
