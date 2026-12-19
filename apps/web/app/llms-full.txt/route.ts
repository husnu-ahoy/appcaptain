import type { NextRequest } from 'next/server'
import { buildLlmsFull, llmsHeaders, readLocale } from '@/lib/llms'
import { loadLlmsData } from '@/lib/llmsData'

/** /llms-full.txt: /llms.txt plus how booking, prices, payment and cancellation work, and FAQ. */
export async function GET(req: NextRequest) {
  const locale = readLocale(req.nextUrl.searchParams.get('locale'))
  const body = buildLlmsFull(locale, await loadLlmsData(true))
  return new Response(body, { headers: llmsHeaders(locale) })
}
