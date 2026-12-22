import { isValidSignature, SIGNATURE_HEADER_NAME } from '@sanity/webhook'
import { revalidateTag } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { BLOG_CACHE_TAG, HOME_PAGE_TYPE } from '@ahoy/shared'
import { HOME_CACHE_TAG } from '@/lib/cms/homeImages'

/**
 * Sanity calls this when something is published, changed or unpublished, so the site shows
 * it at once without a new deployment. The request is signed with SANITY_WEBHOOK_SECRET.
 * A new content type adds its cache tag here.
 */
const TAG_OF_TYPE: Record<string, string> = {
  blogPost: BLOG_CACHE_TAG,
  blogCategory: BLOG_CACHE_TAG,
  'translation.metadata': BLOG_CACHE_TAG,
  [HOME_PAGE_TYPE]: HOME_CACHE_TAG,
}
const MAX_BODY = 20_000

export async function POST(req: NextRequest) {
  const secret = process.env.SANITY_WEBHOOK_SECRET?.trim()
  if (!secret || secret.length < 24) return NextResponse.json({ message: 'Refresh is not configured' }, { status: 503 })
  const signature = req.headers.get(SIGNATURE_HEADER_NAME)
  const body = await req.text()
  if (!signature || body.length > MAX_BODY || !(await isValidSignature(body, signature, secret).catch(() => false))) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }
  let type: unknown
  try {
    type = (JSON.parse(body) as { _type?: unknown })._type
  } catch {
    // answered below
  }
  const tag = typeof type === 'string' ? TAG_OF_TYPE[type] : undefined
  if (!tag) return NextResponse.json({ message: 'Nothing to refresh' })
  revalidateTag(tag)
  return NextResponse.json({ revalidated: tag })
}
