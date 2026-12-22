import { createClient } from '@sanity/client'
import { validatePreviewUrl } from '@sanity/preview-url-secret'
import { draftMode } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { previewToken } from '@/lib/cms/client'
import { CMS_API_VERSION, CMS_DATASET, CMS_PROJECT_ID, cmsConfigured } from '@/lib/cms/config'

/**
 * "Önizle" in the Studio opens this address with a one-hour secret that only a signed-in
 * editor can create. When Sanity confirms it, Next's draft mode is switched on for this
 * browser (a signed, httpOnly cookie) and the post or the homepage opens with its unpublished changes.
 */
const noStore = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }
const refuse = (message: string, status: number) => new NextResponse(message, { status, headers: noStore })

export async function GET(req: NextRequest) {
  const token = previewToken()
  if (!cmsConfigured || !token) return refuse('Önizleme henüz ayarlanmadı.', 503)
  const client = createClient({ projectId: CMS_PROJECT_ID, dataset: CMS_DATASET, apiVersion: CMS_API_VERSION, useCdn: false, token })
  const { isValid, redirectTo } = await validatePreviewUrl(client, req.url).catch(() => ({ isValid: false, redirectTo: undefined }))
  if (!isValid) return refuse('Önizleme bağlantısının süresi dolmuş. Sanity’de “Önizle”ye yeniden bas.', 401)

  const { pathname } = new URL(redirectTo ?? '/blog', req.nextUrl.origin)
  if (pathname !== '/' && !/^\/(en\/)?blog(\/|$)/.test(pathname)) return refuse('Bu sayfanın önizlemesi yok.', 400)
  ;(await draftMode()).enable()
  return NextResponse.redirect(new URL(pathname, req.nextUrl.origin), { status: 307, headers: noStore })
}
