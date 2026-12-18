import type { MetadataRoute } from 'next'
import { fetchSitemapData } from '@/lib/destinations'
import { SITE_URL } from '@/lib/siteLinks'

/** sitemap.xml: public pages, destinations with boats (the indexable ones) and every active listing. */
export const revalidate = 3600

const STATIC_PAGES: Array<{ path: string; priority: number }> = [
  { path: '', priority: 1 },
  { path: '/tekne-kiralama', priority: 0.9 },
  { path: '/deneyimler', priority: 0.8 },
  { path: '/cashback', priority: 0.5 },
  { path: '/neden-ahoy', priority: 0.5 },
  { path: '/uygulama', priority: 0.3 },
  { path: '/hakkimizda', priority: 0.4 },
  { path: '/kaptanlar', priority: 0.4 },
  { path: '/charter-firmalari', priority: 0.4 },
  { path: '/partner', priority: 0.4 },
  { path: '/blog', priority: 0.4 },
  { path: '/forum', priority: 0.3 },
  { path: '/site-haritasi', priority: 0.3 },
  { path: '/gizlilik', priority: 0.2 },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await fetchSitemapData()
  return [
    ...STATIC_PAGES.map(p => ({ url: `${SITE_URL}${p.path}`, changeFrequency: 'weekly' as const, priority: p.priority })),
    ...data.destinations
      .filter(d => d.boatCount > 0)
      .map(d => ({ url: `${SITE_URL}/tekne-kiralama/${d.slug}`, lastModified: d.updatedAt, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...data.boats.map(b => ({ url: `${SITE_URL}/listing/${b.id}`, lastModified: b.updatedAt, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ]
}
