import { timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { BLOG_CACHE_TAG } from '@ahoy/shared'
import { DESTINATIONS_TAG } from '@/lib/destinations'

/**
 * The API calls this right after an admin publishes or edits a destination or a
 * blog post, so the change is live at once instead of within five minutes.
 * WEB_REVALIDATE_SECRET is shared with the API (server-only; never NEXT_PUBLIC_).
 */
const KNOWN_TAGS = new Set([DESTINATIONS_TAG, BLOG_CACHE_TAG])

export async function POST(req: NextRequest) {
  const secret = process.env.WEB_REVALIDATE_SECRET?.trim()
  if (!secret || secret.length < 24) {
    return NextResponse.json({ message: 'Refresh is not configured' }, { status: 503 })
  }
  const given = Buffer.from(req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '')
  const expected = Buffer.from(secret)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }
  let tags: unknown = null
  try {
    tags = ((await req.json()) as { tags?: unknown }).tags
  } catch {
    // an empty or broken body is answered below
  }
  const valid = Array.isArray(tags) ? tags.filter((t): t is string => typeof t === 'string' && KNOWN_TAGS.has(t)) : []
  if (valid.length === 0) return NextResponse.json({ message: 'No known tags' }, { status: 400 })
  for (const tag of valid) revalidateTag(tag)
  return NextResponse.json({ revalidated: valid })
}
