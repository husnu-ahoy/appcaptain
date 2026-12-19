import type { NextRequest } from 'next/server'
import { buildLlmsTxt, llmsHeaders, readLocale } from '@/lib/llms'
import { loadLlmsData } from '@/lib/llmsData'

/**
 * /llms.txt (https://llmstxt.org): the site map for AI assistants and answer engines.
 * English by default; ?locale=tr for Turkish. Built from live data (lib/llmsData.ts).
 */
export async function GET(req: NextRequest) {
  const locale = readLocale(req.nextUrl.searchParams.get('locale'))
  const body = buildLlmsTxt(locale, await loadLlmsData(false))
  return new Response(body, { headers: llmsHeaders(locale) })
}
