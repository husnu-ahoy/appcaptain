import type { Metadata } from 'next'
import { type LocaleProps } from '@/i18n/config'
import { languageAlternates } from '@/i18n/seo'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/config'
import { inPlace, placeName } from '@/i18n/text'
import Link from '@/i18n/Link'
import { ArrowUpRight } from 'lucide-react'
import { fetchBoats, fetchExperiences, fetchLocations } from '@/lib/api'
import { fetchAllBlogPosts, fetchBlogCategories } from '@/lib/blog'
import { categoryHref, postHref } from '@/lib/blogFormat'
import { sampleExperiences } from '@/lib/content/sampleExperiences'
import { EXPERIENCE_TYPES, typeHref } from '@/lib/content/experienceTypes'
import { CAPTAIN_APP_URL, CAPTAIN_SIGNUP_URL } from '@/lib/siteLinks'
import { cleanText } from '@/lib/boatFormat'
import { listingPathOf } from '@/lib/listingUrl'
import { captains } from '../kaptanlar/data'
import { owners } from '../tekne-sahipleri/data'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'siteMap' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { languages: languageAlternates('/site-haritasi') },
  }
}

// Tekneler, deneyimler ve bölgeler canlı API'den gelir.
export const dynamic = 'force-dynamic'

interface Item {
  href: string
  label: string
  note?: string
  external?: boolean
}
interface Group {
  id: string
  title: string
  desc?: string
  items: Item[]
}

export default async function SiteHaritasiPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('siteMap')
  const experienceT = await getTranslations('experience')
  const [boats, experiences, locations, posts, blogCategories] = await Promise.all([
    fetchBoats({ limit: 100, locale }),
    fetchExperiences({ limit: 100, locale }),
    fetchLocations(),
    fetchAllBlogPosts(),
    fetchBlogCategories(),
  ])
  const expItems: Item[] =
    experiences.items.length > 0
      ? experiences.items.map(e => ({ href: `/deneyimler/${e.id}`, label: e.title }))
      : sampleExperiences(locale).map(e => ({ href: `/deneyimler/${e.id}`, label: e.title, note: t('sample') }))

  // Forum ve kariyer yalnızca Türkçedir; İngilizce haritada yer almazlar.
  const turkishOnly = (item: Item) => (locale === 'tr' ? [item] : [])
  const groups: Group[] = [
    {
      id: 'kesfet',
      title: t('explore'),
      items: [
        { href: '/', label: t('home') },
        { href: '/tekne-kiralama', label: t('boatRental') },
        { href: '/tekne-kiralama?model=weekly_charter', label: t('blueCruise') },
        { href: '/deneyimler', label: t('experiences') },
        { href: '/lokasyonlar', label: t('popularLocations') },
        { href: '/rotalar', label: t('routeMaps') },
      ],
    },
    {
      id: 'bolgeler',
      title: t('boatRentalByArea'),
      items: locations.map(l => ({ href: `/tekne-kiralama?city=${encodeURIComponent(l.city)}`, label: t('rentalIn', { place: locale === 'tr' ? cleanText(l.city) : inPlace(cleanText(l.city), locale) }), note: t('boatCount', { count: l.boatCount }) })),
    },
    {
      id: 'tekneler',
      title: t('boats'),
      desc: t('allPublishedBoatListings'),
      items: boats.items.map(b => ({ href: listingPathOf(b), label: cleanText(b.title ?? t('untitledBoat')), note: b.city ? placeName(cleanText(b.city), locale) : undefined })),
    },
    {
      id: 'deneyimler',
      title: t('experiences'),
      items: [
        { href: '/deneyimler', label: t('allExperiences') },
        ...EXPERIENCE_TYPES.filter(t => !t.hideWhenEmpty).map(t => ({ href: typeHref(t), label: experienceT(`types.${t.slug}.label`) })),
        ...expItems,
      ],
    },
    {
      id: 'ahoy',
      title: 'AhoyBoat',
      items: [
        { href: '/neden-ahoy', label: t('whyAhoyboat') },
        { href: '/hakkimizda', label: t('aboutUs') },
        { href: '/iletisim', label: t('contact') },
        { href: '/yardim-merkezi', label: t('helpCentre') },
        ...turkishOnly({ href: '/kariyer', label: t('careers') }),
        { href: '/tanitim-ortagi', label: t('affiliateProgramme') },
        { href: '/cashback', label: t('cashbackProgramme') },
        { href: '/hediye-karti', label: t('giftCard') },
        { href: '/davet', label: t('inviteFriend') },
        { href: '/site-haritasi', label: t('siteMap') },
        { href: '/gizlilik', label: t('privacyPolicyDataProtection') },
      ],
    },
    {
      id: 'rehber',
      title: t('communitySeaGuide'),
      items: [
        ...turkishOnly({ href: '/forum', label: t('sailorsForum') }),
        { href: '/blog', label: t('seaGuide') },
        ...blogCategories.filter(c => posts.some(p => p.category === c.slug)).map(c => ({ href: categoryHref(c.slug), label: c.name, note: t('category') })),
        ...posts.map(p => ({ href: postHref(p.slug), label: p.title, note: p.categoryLabel || undefined })),
      ],
    },
    {
      id: 'kaptanlar',
      title: t('captains'),
      items: [{ href: '/kaptanlar', label: t('allCaptains') }, ...captains(locale).map(c => ({ href: `/kaptanlar/${c.slug}`, label: c.name }))],
    },
    {
      id: 'tekne-sahipleri',
      title: t('boatOwners'),
      items: [
        { href: '/tekne-sahipleri', label: t('ahoyboatBoatOwners') },
        { href: '/tekne-sahipleri/profiller', label: t('boatOwnerProfiles') },
        ...owners(locale).map(o => ({ href: `/tekne-sahipleri/${o.slug}`, label: o.name })),
        { href: '/partner', label: t('listBoatAhoyboat') },
        { href: CAPTAIN_SIGNUP_URL, label: t('createCaptainAccount'), external: true },
        { href: CAPTAIN_APP_URL, label: t('captainPanel'), external: true },
      ],
    },
    {
      id: 'hesabim',
      title: t('myAccount'),
      desc: t('afterSign'),
      items: [
        { href: '/favorilerim', label: t('wishlist') },
        { href: '/mesajlarim', label: t('messages') },
        { href: '/rezervasyonlarim', label: t('myBookings') },
        { href: '/hesabim', label: t('personalDetails') },
        { href: '/hesabim/giris-ve-guvenlik', label: t('signSecurity') },
        { href: '/hesabim/bildirimler', label: t('notifications') },
      ],
    },
  ].filter(g => g.items.length > 0)

  return (
    <div className="sh-home sh-sm-page">
      <section className="sh-pg-hero" aria-labelledby="sm-title">
        <div className="sh-container sh-pg-hero-grid">
          <div>
            <p className="sh-cb-kicker">{t('siteMap')}</p>
            <h1 id="sm-title" className="sh-cb-title sh-pg-h1">
              {t.rich('everyPageAhoyboatOne', { span: c => <span>{c}</span> })}
            </h1>
          </div>
          <nav className="sh-sm-jump" aria-label={t('sections')}>
            {groups.map(g => (
              <a key={g.id} href={`#${g.id}`}>
                {g.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <section className="sh-sect sh-sect--white sh-pg-sect">
        <div className="sh-container">
          {groups.map(g => (
            <section key={g.id} id={g.id} className="sh-sm-group" aria-labelledby={`sm-${g.id}`}>
              <header>
                <h2 id={`sm-${g.id}`}>{g.title}</h2>
                <p>
                  {g.desc ? `${g.desc} · ` : ''}
                  {t('otherPages', { count: g.items.length })}
                </p>
              </header>
              <ul>
                {g.items.map(item => (
                  <li key={`${g.id}-${item.href}`}>
                    {item.external ? (
                      <a href={item.href} target="_blank" rel="noopener noreferrer">
                        {item.label}
                        <ArrowUpRight size={15} strokeWidth={2} aria-label={t('opensNewTab')} />
                      </a>
                    ) : (
                      <Link href={item.href}>{item.label}</Link>
                    )}
                    {item.note && <small>{item.note}</small>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {/* Ana sayfadaki Kadıköy fotoğrafı; CC BY 2.0 lisansının şartı: fotoğrafçının adı ve lisans bağlantısı */}
          <p className="sh-loc-credit">
            {t.rich('haydarpasaPhotoAllieCaulfield', { a: c => <a href="https://www.flickr.com/photos/wm_archiv/2719081625/" target="_blank" rel="noopener noreferrer">{c}</a>, a2: c => <a href="https://creativecommons.org/licenses/by/2.0/deed.tr" target="_blank" rel="noopener noreferrer">{c}</a> })}
          </p>
        </div>
      </section>
    </div>
  )
}
