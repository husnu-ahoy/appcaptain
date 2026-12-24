import type { Metadata } from 'next'
import Link from '@/i18n/Link'
import { ArrowRight } from 'lucide-react'
import ForumBoard from '@/components/forum/ForumBoard'
import { getForumCategories, getForumThreads } from '@/lib/forumData'

export const metadata: Metadata = {
  title: 'Denizci Forumu — AhoyBoat',
  description: 'Denizle yeni tanışanlardan kaptanlara, denizi seven herkesin soru sorduğu ve bildiğini paylaştığı AhoyBoat topluluğu.',
}

const RULES = [
  'Saygılı ve yapıcı bir dil kullan.',
  'Telefon, adres gibi kişisel bilgileri paylaşma.',
  'Ticari paylaşımları ilgili kategoriye ekle.',
  'Yeni konu açmadan önce benzer konulara göz at.',
  'Fotoğraf ve videolarda telif haklarına dikkat et.',
]

export default function ForumPage() {
  const categories = getForumCategories().map(({ id, title, description }) => ({ id, title, description }))
  const threads = getForumThreads()
    .map(({ id, categoryId, categoryLabel, title, excerpt, isPinned, author }) => ({
      id,
      categoryId,
      categoryLabel,
      title,
      excerpt,
      isPinned,
      author: { name: author.name, location: author.location },
    }))
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))

  return (
    <div className="sh-home sh-fm">
      {/* başlık */}
      <section className="sh-pg-hero" aria-labelledby="fm-title">
        <div className="sh-container sh-pg-hero-grid">
          <div>
            <p className="sh-cb-kicker">AhoyBoat topluluğu</p>
            <h1 id="fm-title" className="sh-cb-title sh-pg-h1">
              Denizci forumu
              <span>deniz ortak ilgi alanımız.</span>
            </h1>
          </div>
          <p className="sh-pg-sub">
            İster ilk kez denize açılacak ol ister yıllardır dümende: sorunu sor, bildiğini anlat, aynı merakı paylaşan insanlarla buluş.
          </p>
        </div>
      </section>

      {/* konular + kategoriler, ardından kurallar */}
      <section className="sh-sect sh-sect--white sh-pg-sect">
        <div className="sh-container">
          <ForumBoard categories={categories} threads={threads} />

          <div className="sh-cb-faq sh-fm-rules">
            <h2>Forum kuralları</h2>
            <ol>
              {RULES.map(rule => (
                <li key={rule}>{rule}</li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* kapanış */}
      <section className="sh-sect sh-sect--cream sh-cb-end" aria-label="Deniz rehberi">
        <div className="sh-container">
          <p className="sh-cb-end-sub">Yeni mi başlıyorsun? Deniz Rehberi iyi bir ilk durak.</p>
          <Link href="/blog" className="sh-cb-end-link">
            <span>Rehbere göz at</span>
            <ArrowRight size={52} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}
