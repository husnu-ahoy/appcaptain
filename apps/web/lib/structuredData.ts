import { BLOG_DEFAULT_AUTHOR, type CmsLanguage, type SerializedBoatDTO } from '@ahoy/shared'
import { postHref } from '@/lib/blogFormat'
import { BLOG_TEXT, blogHome } from '@/lib/blogText'
import type { BlogPostPage } from '@/lib/blogTypes'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'
import { SITE_URL } from '@/lib/siteLinks'
import { SOCIAL_LINKS, SUPPORT_EMAIL } from '@/lib/contact'
import type { useTranslations } from 'next-intl'
import { inSentence, placeName } from '@/i18n/text'
import { boatTypeLabel, cleanText, lowestPrice, type BoatText } from '@/lib/boatFormat'
import { kindOfType, kindLabel, kindPlacePath, listingPathOfDetail, placeSlug } from '@/lib/listingUrl'

/**
 * schema.org JSON-LD for search engines and AI answer engines (one consistent "Ahoy Boat"
 * entity across the site). Only facts the page itself shows; no ratings or reviews, since
 * the site has none yet.
 */

export const ORG_ID = `${SITE_URL}/#organization`

/** Homepage: who Ahoy Boat is and how to reach it, plus the site's search. */
export function organizationLd(locale: Locale, description: string) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': ORG_ID,
      name: 'AhoyBoat',
      alternateName: ['Ahoy', 'ahoyboat.com'],
      url: SITE_URL,
      logo: `${SITE_URL}/brand/ahoy-boat-primary.png`,
      description,
      email: SUPPORT_EMAIL,
      sameAs: Object.values(SOCIAL_LINKS),
      areaServed: { '@type': 'Country', name: 'Türkiye' },
      contactPoint: [
        { '@type': 'ContactPoint', contactType: 'customer service', telephone: '+90-850-433-9070', email: SUPPORT_EMAIL, availableLanguage: ['Turkish', 'English'] },
        { '@type': 'ContactPoint', contactType: 'customer support', telephone: '+90-850-433-9071', url: 'https://wa.me/908504339071', availableLanguage: ['Turkish', 'English'] },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'AhoyBoat',
      url: locale === 'tr' ? SITE_URL : `${SITE_URL}/${locale}`,
      inLanguage: INTL_LOCALE[locale],
      publisher: { '@id': ORG_ID },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}${localizePath('/tekne-kiralama', locale)}?city={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    },
  ]
}

const UNIT: Record<string, string> = { hourly: 'HUR', daily: 'DAY', overnight: 'DAY', weekly_charter: 'WEE' }

/** A boat listing: the rental offer (lowest price the captain set) and the breadcrumb trail. */
export function listingLd(boat: SerializedBoatDTO, { t, boatT, locale }: { t: ReturnType<typeof useTranslations<'rental'>>; boatT: BoatText; locale: Locale }) {
  const address = (path: string) => `${SITE_URL}${localizePath(path, locale)}`
  const pageUrl = address(listingPathOfDetail(boat))
  const rawCity = boat.features.find(f => f.key === 'city')?.value ?? null
  const city = rawCity ? placeName(cleanText(rawCity), locale) : null
  const photos = boat.photos
    .filter(p => p.publicUrl)
    .sort((a, b) => Number(b.isCover) - Number(a.isCover) || a.sortOrder - b.sortOrder)
    .slice(0, 6)
    .map(p => p.publicUrl as string)
  const low = lowestPrice(boat.pricing)
  const type = boatTypeLabel(boat.boatType, boatT)
  const name = boat.title?.trim() || t('kindRental', { type: type ?? boatT('boat') })
  const product: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${pageUrl}#product`,
    name,
    url: pageUrl,
    sku: boat.id,
    category: t('kindRental', { type: type ?? boatT('boat') }),
    ...(boat.description ? { description: boat.description.trim().slice(0, 500) } : {}),
    ...(photos.length ? { image: photos } : {}),
  }
  if (low) {
    product.offers = {
      '@type': 'Offer',
      url: pageUrl,
      price: low.price,
      priceCurrency: low.currency,
      availability: 'https://schema.org/InStock',
      seller: { '@id': ORG_ID },
      ...(UNIT[low.listingModelKey]
        ? { priceSpecification: { '@type': 'UnitPriceSpecification', price: low.price, priceCurrency: low.currency, unitCode: UNIT[low.listingModelKey] } }
        : {}),
    }
  }
  const kind = kindOfType(boat.boatType?.key)
  const kindName = kindLabel(kind, boatT)
  const crumbs = [
    { name: t('home'), item: locale === 'tr' ? SITE_URL : address('/') },
    { name: t('boatRental'), item: address('/tekne-kiralama') },
    // The listing's boat-type page in its city: /gulet-kiralama/bodrum ("Bodrum gulet kiralama").
    ...(city
      ? [
          {
            name: t('placeKind', { place: city, type: locale === 'tr' ? inSentence(kindName, locale) : kindName }),
            item: address(kindPlacePath(kind, placeSlug(rawCity))),
          },
        ]
      : []),
    { name, item: pageUrl },
  ]
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.item })),
  }
  return [product, breadcrumb]
}

/** Questions and answers exactly as the page shows them. */
export function faqLd(items: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  }
}

/** A breadcrumb trail; paths are site paths ("/blog"). */
export function breadcrumbLd(items: { name: string; path: string }[], locale: Locale = 'tr') {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${SITE_URL}${localizePath(c.path, locale)}` })),
  }
}

const absoluteUrl = (src: string) => (src.startsWith('/') ? `${SITE_URL}${src}` : src)

/** A Deniz Rehberi post. Posts signed "Ahoy Boat" are the organisation's own; other names are people. */
export function blogPostingLd(post: BlogPostPage, language: CmsLanguage = 'tr') {
  const pageUrl = `${SITE_URL}${postHref(post.slug, language)}`
  const t = BLOG_TEXT[language]
  const image = post.shareImageUrl ?? post.coverImageUrl
  const org = { '@type': 'Organization', '@id': ORG_ID, name: 'AhoyBoat', url: SITE_URL, logo: { '@type': 'ImageObject', url: `${SITE_URL}/brand/ahoy-boat-primary.png` } }
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${pageUrl}#article`,
    headline: post.title,
    description: post.seoDescription ?? post.excerpt,
    ...(image ? { image: [absoluteUrl(image)] } : {}),
    datePublished: post.publishedAt ?? post.updatedAt,
    dateModified: post.updatedAt,
    author: post.authorName === BLOG_DEFAULT_AUTHOR ? org : { '@type': 'Person', name: post.authorName },
    publisher: org,
    mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
    isPartOf: { '@type': 'Blog', name: t.name, url: `${SITE_URL}${blogHome(language)}` },
    ...(post.categoryLabel ? { articleSection: post.categoryLabel } : {}),
    inLanguage: t.ldLanguage,
  }
}

/** Safe for an inline <script>: "<" cannot close the tag. */
export const ldJson = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')
