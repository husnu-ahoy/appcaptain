import { draftMode } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'

/** Leaves the preview and goes back to the published blog (or homepage). */
export async function GET(req: NextRequest) {
  ;(await draftMode()).disable()
  return NextResponse.redirect(new URL(req.nextUrl.searchParams.get('sayfa') === 'ana' ? '/' : '/blog', req.nextUrl.origin), { status: 307, headers: { 'cache-control': 'no-store' } })
}
