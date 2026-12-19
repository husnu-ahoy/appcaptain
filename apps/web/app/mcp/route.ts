import type { NextRequest } from 'next/server'
import { handleMcpPost, methodNotAllowed, preflight } from '@/lib/mcp/server'

/**
 * /mcp: the public, read-only MCP server for AI assistants (Streamable HTTP, stateless, JSON
 * responses, no auth). Protocol handling and tools live in lib/mcp; route files may only export
 * handlers and route config.
 */
export const dynamic = 'force-dynamic'
// A search with dates waits for one list and up to ten calendars (6 s timeout each round).
export const maxDuration = 30

export function POST(req: NextRequest) {
  return handleMcpPost(req)
}

export function GET() {
  return methodNotAllowed()
}

export function DELETE() {
  return methodNotAllowed()
}

export function OPTIONS(req: NextRequest) {
  return preflight(req)
}
