// Ana sayfa — Figma tasarımı (components/home). İçerik: components/home/content.ts
import HomeHero from '@/components/home/HomeHero'
import { heroTicket } from '@/components/home/heroTicket'
import { BoatTypeCards, CashbackCard, DiscoverBanner, ExperienceCards } from '@/components/home/HomeStatic'
import {
  BlogRail,
  Newsletter,
  PlanTrip,
  PopularLocations,
  PopularSearches,
  RailSection,
  Testimonials,
} from '@/components/home/HomeInteractive'
import { fetchExperiences } from '@/lib/api'
import { fetchHomepageDestinations, fetchPublishedDestinations } from '@/lib/destinations'
import { SAMPLE_EXPERIENCES } from '@/lib/content/sampleExperiences'
import { cardFromDetail, cardFromListItem } from '@/lib/experienceFormat'

export const revalidate = 60

export default async function HomePage() {
  // Hero kartındaki bilet fiyatı /deneyimler ile aynı kaynaktan: yayındakiler, yoksa örnekler.
  const [{ items }, homeDestinations, published] = await Promise.all([
    fetchExperiences({ limit: 100 }),
    // Destinations an admin published for the homepage; null keeps the designed lists.
    fetchHomepageDestinations(),
    fetchPublishedDestinations(),
  ])
  const cards = items.length > 0 ? items.map(cardFromListItem) : SAMPLE_EXPERIENCES.map(cardFromDetail)

  return (
    <div className="sh-home">
      <HomeHero ticket={heroTicket(cards)} variant="c" destinations={published.map(d => ({ name: d.name, slug: d.slug }))} />

      <section className="sh-sect sh-sect--white" aria-label="Kiralama ve deneyimler">
        <RailSection
          title="Kiralama seçenekleri"
          moreHref="/tekne-kiralama"
          subtitle="Tekne tiplerini karşılaştır ve seyahat planına uygun kiralama seçeneğini keşfet."
        >
          <BoatTypeCards />
        </RailSection>
        <RailSection
          title="Tatiline göre deneyimler"
          moreHref="/deneyimler"
          subtitle="Tatil stiline, konfor beklentine ve seyahat planına uygun deneyimleri keşfet."
        >
          <ExperienceCards />
        </RailSection>
        <CashbackCard />
      </section>

      <PopularLocations destinations={homeDestinations} />

      <section className="sh-sect sh-sect--white" aria-label="Seyahatini planla">
        <PlanTrip />
        <DiscoverBanner />
      </section>

      <Testimonials />
      <BlogRail />

      <section className="sh-sect sh-sect--white" aria-label="Popüler aramalar">
        <PopularSearches destinations={homeDestinations} />
        <Newsletter />
      </section>
    </div>
  )
}
