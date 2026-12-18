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
import { fetchBoats, fetchExperiences, MAP_RESULT_LIMIT } from '@/lib/api'
import { fetchHomepageDestinations, fetchPublishedDestinations } from '@/lib/destinations'
import { SAMPLE_EXPERIENCES } from '@/lib/content/sampleExperiences'
import { cardFromDetail, cardFromListItem, experienceMatchesText } from '@/lib/experienceFormat'
import { LOCATIONS } from '@/components/home/content'

export const revalidate = 60

export default async function HomePage() {
  // Hero kartındaki bilet fiyatı /deneyimler ile aynı kaynaktan: yayındakiler, yoksa örnekler.
  const [{ items }, homeDestinations, published, boatList] = await Promise.all([
    fetchExperiences({ limit: 100 }),
    // Destinations an admin published for the homepage; null keeps the designed lists.
    fetchHomepageDestinations(),
    fetchPublishedDestinations(),
    // "Seyahatini planla" haritası: yayındaki tüm teknelerin konumları (API en çok 300 verir).
    fetchBoats({ limit: MAP_RESULT_LIMIT }),
  ])
  const real = items.map(cardFromListItem)
  const cards = real.length > 0 ? real : SAMPLE_EXPERIENCES.map(cardFromDetail)
  // Popüler lokasyonlardaki deneyim sayıları: yalnızca yayındaki gerçek deneyimler (örnekler sayılmaz),
  // /deneyimler?city= ile aynı eşleşme kuralıyla. Hiç yoksa 0 yazılır.
  const placeNames = [...(homeDestinations ?? []).map(d => d.name), ...LOCATIONS.map(l => l.name)]
  const experienceCounts = Object.fromEntries(placeNames.map(n => [n, real.filter(e => experienceMatchesText(e, n)).length]))

  return (
    <div className="sh-home sh-home--index">
      <HomeHero ticket={heroTicket(cards)} variant="c" destinations={published.map(d => ({ name: d.name, slug: d.slug }))} />

      <section className="sh-sect sh-sect--white" aria-label="Kiralama ve deneyimler">
        <RailSection
          title="Tekne seçenekleri"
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

      <PopularLocations destinations={homeDestinations} experienceCounts={experienceCounts} />

      <section className="sh-sect sh-sect--white" aria-label="Seyahatini planla">
        <PlanTrip boats={boatList.items} publishedSlugs={published.map(d => d.slug)} />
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
