import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteLinks'

/** robots.txt: everything public is crawlable; account pages, the API and draft previews are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/hesabim', '/mesajlarim', '/rezervasyonlarim', '/rezervasyon/', '/favorilerim', '/*onizleme='],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
