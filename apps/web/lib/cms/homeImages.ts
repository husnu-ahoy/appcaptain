import 'server-only'
import {
  cmsObjectPosition,
  HOME_IMAGE_FILES,
  HOME_IMAGE_KEYS,
  HOME_PAGE_TYPE,
  readCmsImage,
  type CmsImageValue,
  type HomeImageKey,
} from '@ahoy/shared'
import type { HomeImageMap } from '@/components/home/HomeImages'
import { cmsFetch } from './client'
import { cmsConfigured } from './config'

/** Cleared by app/api/revalidate/sanity when the homepage document is published. */
export const HOME_CACHE_TAG = 'home-images'

const IMAGE = `{ alt, crop, hotspot, "asset": asset->{ url, "width": metadata.dimensions.width, "height": metadata.dimensions.height } }`
const QUERY = `*[_id == "${HOME_PAGE_TYPE}"][0]{ ${HOME_IMAGE_KEYS.map(k => `${k}${IMAGE}`).join(', ')} }`

/**
 * The homepage's pictures from Sanity (apps/studio/schemas/documents/homePage.ts). A place
 * that is empty there, or all of them when Sanity does not answer, keeps the site's own file.
 */
export async function fetchHomeImages(preview = false): Promise<HomeImageMap> {
  let page: Partial<Record<HomeImageKey, CmsImageValue | null>> | null = null
  if (cmsConfigured) {
    try {
      page = await cmsFetch(QUERY, {}, { tags: [HOME_CACHE_TAG], preview })
    } catch (err) {
      console.error('Homepage images:', err instanceof Error ? err.message : 'unknown error')
    }
  }
  return Object.fromEntries(
    HOME_IMAGE_KEYS.map(key => {
      const image = readCmsImage(page?.[key])
      if (!image) return [key, { src: HOME_IMAGE_FILES[key] }]
      const position = cmsObjectPosition(image.focus)
      return [key, { src: image.src, width: image.width, height: image.height, ...(image.alt ? { alt: image.alt } : {}), ...(position ? { position } : {}) }]
    }),
  ) as HomeImageMap
}
