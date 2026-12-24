import tr from '@/messages/tr.json'
import { fetchExperiences } from '@/lib/api'
import { fetchAllBlogPosts } from '@/lib/blog'
import { fetchDestinationPage, fetchPublishedDestinations } from '@/lib/destinations'
import { EXPERIENCE_TYPES, typeHref } from '@/lib/content/experienceTypes'
import type { LlmsData, LlmsDestination } from '@/lib/llms'

/** Destination pages read for llms-full.txt (each one is a cached API call). */
const MAX_DESTINATION_PAGES = 40
/** Deniz Rehberi posts listed, newest first. */
const MAX_BLOG_POSTS = 100

/**
 * Live data for /llms.txt and /llms-full.txt. Destinations: published and with at least one boat
 * (the same rule as sitemap.xml, so no empty page is advertised). Every fetch is cached by Next
 * (destinations and blog posts 5 min, experiences 1 min) and the responses themselves for an hour at the edge.
 */
export async function loadLlmsData(full: boolean): Promise<LlmsData> {
  const [published, experiences, posts] = await Promise.all([
    fetchPublishedDestinations(),
    fetchExperiences({ limit: 1 }),
    fetchAllBlogPosts('tr', MAX_BLOG_POSTS),
  ])
  const withBoats = published.filter(d => d.boatCount > 0)
  let destinations: LlmsDestination[] = withBoats.map(d => ({ slug: d.slug, name: d.name, parent: d.parent }))

  if (full) {
    const pages = await Promise.all(
      withBoats.slice(0, MAX_DESTINATION_PAGES).map(d => fetchDestinationPage(d.slug).catch(() => null)),
    )
    destinations = destinations.map(d => {
      const page = pages.find(p => p?.slug === d.slug)
      if (!page || !page.indexable) return d
      return { ...d, title: page.texts.title, intro: page.texts.intro, faq: page.texts.faq.map(f => ({ q: f.q, a: f.a })) }
    })
  }

  return {
    destinations,
    blog: posts.map(p => ({ slug: p.slug, title: p.title, excerpt: p.excerpt })),
    experienceCategories: EXPERIENCE_TYPES.filter(t => !t.hideWhenEmpty).map(t => ({ slug: t.slug, label: tr.experience.types[t.slug].label, href: typeHref(t) })),
    hasLiveExperiences: experiences.total > 0,
  }
}
