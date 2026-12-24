import type { MetadataRoute } from 'next'
import { CMS_LANGUAGES } from '@ahoy/shared'
import { fetchAllBlogPosts, fetchBlogCategories } from '@/lib/blog'
import { blogHome } from '@/lib/blogText'
import { JOBS } from '@/lib/careers'
import { helpHref } from '@/lib/help'
import { helpArticles } from '@/lib/helpArticles'
import { routeHref } from '@/lib/routes'
import { ROUTE_SLUGS } from '@/lib/seaRoutes'
import { categoryHref, postHref } from '@/lib/blogFormat'
import { fetchSitemapData } from '@/lib/destinations'
import { isEnglishIndexed } from '@/i18n/seo'
import { localizePath } from '@/i18n/routes'
import { SITE_URL } from '@/lib/siteLinks'
import { kindOfType, kindPlacePath, listingPath, placeSlug } from '@/lib/listingUrl'

/**
 * sitemap.xml: public pages, destinations with boats (the indexable ones), every active
 * listing at its search-friendly address, the boat-type pages that have a real boat
 * (/gulet-kiralama, /gulet-kiralama/bodrum), Deniz Rehberi posts and the blog categories
 * that have posts.
 */
export const revalidate = 3600

const STATIC_PAGES: Array<{ path: string; priority: number }> = [
  { path: '', priority: 1 },
  { path: '/tekne-kiralama', priority: 0.9 },
  { path: '/deneyimler', priority: 0.8 },
  { path: '/lokasyonlar', priority: 0.7 },
  { path: '/cashback', priority: 0.5 },
  { path: '/hediye-karti', priority: 0.4 },
  { path: '/iletisim', priority: 0.4 },
  { path: '/neden-ahoy', priority: 0.5 },
  { path: '/uygulama', priority: 0.3 },
  { path: '/hakkimizda', priority: 0.4 },
  { path: '/kaptanlar', priority: 0.4 },
  { path: '/rotalar', priority: 0.7 },
  ...ROUTE_SLUGS.map(slug => ({ path: routeHref(slug), priority: 0.6 })),
  { path: '/yardim-merkezi', priority: 0.5 },
  ...helpArticles('tr').map(a => ({ path: helpHref(a.slug), priority: 0.3 })),
  { path: '/kariyer', priority: 0.4 },
  ...JOBS.map(j => ({ path: `/kariyer/${j.slug}`, priority: 0.3 })),
  { path: '/tekne-sahipleri', priority: 0.5 },
  { path: '/tekne-sahipleri/profiller', priority: 0.3 },
  { path: '/tanitim-ortagi', priority: 0.4 },
  { path: '/partner', priority: 0.4 },
  { path: '/blog', priority: 0.4 },
  { path: '/forum', priority: 0.3 },
  { path: '/site-haritasi', priority: 0.3 },
  { path: '/gizlilik', priority: 0.2 },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [data, ...blogs] = await Promise.all([
    fetchSitemapData(),
    // İngilizce, sahibin onayına kadar sitemap'e girmez (i18n/config.ts).
    ...CMS_LANGUAGES.filter(l => l.id === 'tr' || isEnglishIndexed('/blog')).map(async ({ id }) => ({ language: id, posts: await fetchAllBlogPosts(id), categories: await fetchBlogCategories(id) })),
  ])
  // Older APIs send only id and date: those listings keep the /listing/{id} address (it redirects).
  const listingUrl = (b: (typeof data.boats)[number]) =>
    b.title === undefined ? `/listing/${b.id}` : listingPath({ id: b.id, title: b.title, city: b.city, boatTypeKey: b.boatTypeKey })
  const kindPages = new Set<string>()
  for (const b of data.boats) {
    const kind = kindOfType(b.boatTypeKey)
    if (!kind) continue
    kindPages.add(`/${kind.slug}`)
    if (b.city) kindPages.add(kindPlacePath(kind, placeSlug(b.city)))
  }
  return [
    ...STATIC_PAGES.map(p => ({ url: `${SITE_URL}${p.path}`, changeFrequency: 'weekly' as const, priority: p.priority })),
    ...STATIC_PAGES.filter(p => p.path !== '/blog' && isEnglishIndexed(p.path || '/')).map(p => ({ url: `${SITE_URL}${localizePath(p.path || '/', 'en')}`, changeFrequency: 'weekly' as const, priority: p.priority })),
    ...data.destinations
      .filter(d => d.boatCount > 0)
      .map(d => ({ url: `${SITE_URL}/tekne-kiralama/${d.slug}`, lastModified: d.updatedAt, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...[...kindPages].map(path => ({ url: `${SITE_URL}${path}`, changeFrequency: 'daily' as const, priority: 0.7 })),
    ...data.boats.map(b => ({ url: `${SITE_URL}${listingUrl(b)}`, lastModified: b.updatedAt, changeFrequency: 'weekly' as const, priority: 0.6 })),
    // İngilizcesi hazır ilanlar, kendi İngilizce adresleriyle.
    ...data.boats.flatMap(b => {
      const title = b.translations?.en?.title
      const path = title ? listingPath({ id: b.id, title, city: b.city, boatTypeKey: b.boatTypeKey, language: 'en' }) : null
      return path && isEnglishIndexed(path) ? [{ url: `${SITE_URL}${localizePath(path, 'en')}`, lastModified: b.updatedAt, changeFrequency: 'weekly' as const, priority: 0.6 }] : []
    }),
    // The other languages' blog homes join once they have a post (Turkish /blog is in STATIC_PAGES).
    ...blogs.filter(b => b.language !== 'tr' && b.posts.length > 0).map(b => ({ url: `${SITE_URL}${blogHome(b.language)}`, changeFrequency: 'weekly' as const, priority: 0.4 })),
    ...blogs.flatMap(b =>
      b.categories
        .filter(c => b.posts.some(p => p.category === c.slug))
        .map(c => ({ url: `${SITE_URL}${categoryHref(c.slug, b.language)}`, changeFrequency: 'weekly' as const, priority: 0.4 })),
    ),
    ...blogs.flatMap(b =>
      b.posts
        .filter(p => !p.noIndex)
        .map(p => ({ url: `${SITE_URL}${postHref(p.slug, b.language)}`, lastModified: p.publishedAt ?? undefined, changeFrequency: 'monthly' as const, priority: 0.5 })),
    ),
  ]
}
