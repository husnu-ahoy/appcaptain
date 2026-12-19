import { SITE_URL } from '@/lib/siteLinks'
import { toolCallWait } from './rateLimit'
import { callTool, hasTool, toolError, TOOL_DEFINITIONS } from './tools'

/**
 * Public, read-only MCP server at /mcp: Streamable HTTP, one JSON-RPC message per POST, JSON
 * responses, no sessions. It speaks both eras of the protocol (spec 2026-07-28, "Versioning"):
 *  - modern (2026-07-28): stateless; every request carries its version and client capabilities
 *    in params._meta, mirrored in the MCP-Protocol-Version / Mcp-Method / Mcp-Name headers;
 *    server/discover, tools/list, tools/call;
 *  - legacy (2025-11-25, 2025-06-18, 2025-03-26): initialize handshake, ping, tools/list,
 *    tools/call; served statelessly too (no Mcp-Session-Id is ever issued).
 */

const MODERN_VERSION = '2026-07-28'
const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26']
const SUPPORTED_VERSIONS = [MODERN_VERSION, ...LEGACY_VERSIONS]
/** A request without MCP-Protocol-Version is taken as 2025-03-26 (2025-11-25 transport rule). */
const ASSUMED_VERSION = '2025-03-26'
/** The only revision that allows JSON-RPC batches; 2025-06-18 removed them. */
const BATCH_VERSION = '2025-03-26'

const MAX_BODY_BYTES = 64 * 1024
const MAX_BATCH = 20
/** Cache hint for server/discover and tools/list: the tool set only changes with a deploy. */
const LIST_TTL_MS = 3_600_000

const ERR = {
  PARSE: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL: -32603,
  HEADER_MISMATCH: -32020,
  UNSUPPORTED_VERSION: -32022,
} as const

const META_VERSION = 'io.modelcontextprotocol/protocolVersion'
const META_CAPABILITIES = 'io.modelcontextprotocol/clientCapabilities'
const META_SERVER_INFO = 'io.modelcontextprotocol/serverInfo'

const SERVER_INFO = {
  name: 'ahoy-boat',
  title: 'Ahoy Boat',
  version: '1.0.0',
  description: 'Read-only search of boats for rent on Ahoy Boat, a boat rental marketplace in Türkiye.',
  websiteUrl: SITE_URL,
}

const INSTRUCTIONS = [
  'Ahoy Boat (www.ahoyboat.com) is a boat rental marketplace in Türkiye: gulets, sailboats, catamarans, motor yachts and RIBs, rented hourly, daily, overnight or weekly from captains. The website is in Turkish.',
  'Prices are set per listing by each captain, per rental type and in the currency the listing shows; quote them as given, never convert or estimate them, and say when a listing has no price.',
  'Availability is a pre-check against the listing calendar; the captain confirms each request unless the listing has instant booking.',
  'These tools are read-only. Bookings are completed by the user on the website (use get_booking_link); never say a boat is booked or reserved.',
].join(' ')

const CAPABILITIES = { tools: { listChanged: false } }

const CORS_HEADERS = { 'Access-Control-Allow-Origin': '*' }
const DEFAULT_ALLOWED_HEADERS = 'Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id, Last-Event-ID'

type Id = string | number
type Json = Record<string, unknown>
type Outcome = { status: number; payload: Json }

class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
    /** HTTP status when this error answers a single POST (batch entries are always inside a 200). */
    readonly status = 200,
    readonly data?: unknown,
  ) {
    super(message)
  }
}

interface Context {
  headers: Headers
  ip: string
}

/* ------------------------------------------------------------------ */
/* HTTP                                                                */

export async function handleMcpPost(req: Request): Promise<Response> {
  if (!acceptsJson(req.headers.get('accept'))) return errorReply(406, ERR.INVALID_REQUEST, 'Not Acceptable: this server answers with application/json.')
  if (!/^application\/json\s*(;|$)/i.test(req.headers.get('content-type')?.trim() ?? '')) {
    return errorReply(415, ERR.INVALID_REQUEST, 'Unsupported Media Type: send the JSON-RPC message with Content-Type: application/json.')
  }
  const raw = await readBody(req)
  if (raw === null) return errorReply(413, ERR.INVALID_REQUEST, `Request body is larger than ${MAX_BODY_BYTES / 1024} KB.`)
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return errorReply(400, ERR.PARSE, 'Parse error: the body is not valid JSON.')
  }

  const version = req.headers.get('mcp-protocol-version')
  if (version !== null && !SUPPORTED_VERSIONS.includes(version)) {
    return errorReply(400, ERR.UNSUPPORTED_VERSION, 'Unsupported protocol version', { supported: SUPPORTED_VERSIONS, requested: version }, readId(body))
  }
  const ctx: Context = { headers: req.headers, ip: clientIp(req.headers) }
  if (Array.isArray(body)) return handleBatch(body, version ?? ASSUMED_VERSION, ctx)
  const outcome = await handleMessage(body, version, ctx)
  return outcome ? reply(outcome.status, outcome.payload) : accepted()
}

/** GET (the old SSE stream) and DELETE (the old session end) are not offered: 405, as the spec says. */
export function methodNotAllowed(): Response {
  return new Response(
    JSON.stringify({ jsonrpc: '2.0', error: { code: ERR.INVALID_REQUEST, message: 'Method Not Allowed: send JSON-RPC messages with POST.' } }),
    {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: 'POST, OPTIONS', 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    },
  )
}

/** CORS preflight: any origin, no credentials, the MCP headers plus whatever the client asks for. */
export function preflight(req: Request): Response {
  const asked = req.headers.get('access-control-request-headers')
  const allowed = asked && asked.length <= 1000 && /^[\w!#$%&'*+.^`|~-]+(\s*,\s*[\w!#$%&'*+.^`|~-]+)*$/.test(asked.trim()) ? asked : DEFAULT_ALLOWED_HEADERS
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS_HEADERS,
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': allowed,
      'Access-Control-Max-Age': '86400',
      Vary: 'Access-Control-Request-Headers',
    },
  })
}

function reply(status: number, payload: Json | Json[]): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/** Notifications and client responses: 202 with no body. */
function accepted(): Response {
  return new Response(null, { status: 202, headers: CORS_HEADERS })
}

function errorPayload(code: number, message: string, data?: unknown, id?: Id): Json {
  // Without a readable id the error has none (spec: "error response that has no id").
  return { jsonrpc: '2.0', ...(id !== undefined ? { id } : {}), error: { code, message, ...(data !== undefined ? { data } : {}) } }
}

function errorReply(status: number, code: number, message: string, data?: unknown, id?: Id): Response {
  return reply(status, errorPayload(code, message, data, id))
}

function acceptsJson(accept: string | null): boolean {
  if (!accept?.trim()) return true
  return accept.split(',').some(range => {
    const [type, ...params] = range.split(';').map(p => p.trim().toLowerCase())
    if (params.some(p => /^q=0(\.0*)?$/.test(p))) return false
    return type === 'application/json' || type === 'application/*' || type === '*/*'
  })
}

/** Reads at most MAX_BODY_BYTES; null when the body is larger (whatever Content-Length says). */
async function readBody(req: Request): Promise<string | null> {
  const declared = Number(req.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return null
  if (!req.body) return ''
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(bytes)
}

function clientIp(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip')?.trim() || 'unknown'
}

/* ------------------------------------------------------------------ */
/* JSON-RPC                                                            */

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const isId = (v: unknown): v is Id => typeof v === 'string' || (typeof v === 'number' && Number.isInteger(v))
const readId = (msg: unknown): Id | undefined => (isObject(msg) && isId(msg.id) ? msg.id : undefined)
const short = (v: string) => (v.length > 80 ? `${v.slice(0, 80)}…` : v)

type Kind = 'request' | 'notification' | 'response' | 'invalid'

function classify(msg: unknown): Kind {
  if (!isObject(msg) || msg.jsonrpc !== '2.0') return 'invalid'
  if (typeof msg.method === 'string') {
    if (!('id' in msg)) return 'notification'
    return isId(msg.id) ? 'request' : 'invalid'
  }
  if (!('method' in msg) && isId(msg.id) && ('result' in msg || 'error' in msg)) return 'response'
  return 'invalid'
}

/** One message; null when the answer is 202 with no body. */
async function handleMessage(msg: unknown, version: string | null, ctx: Context): Promise<Outcome | null> {
  const kind = classify(msg)
  const id = readId(msg)
  if (kind === 'invalid') return failure(new RpcError(ERR.INVALID_REQUEST, 'Invalid Request: expected a JSON-RPC 2.0 request or notification.', 400), id)
  // Nothing to do for any notification (notifications/initialized, cancelled, ...): accepted.
  if (kind === 'notification') return null
  if (kind === 'response') {
    if (version === MODERN_VERSION)
      return failure(
        new RpcError(ERR.INVALID_REQUEST, 'Invalid Request: clients do not send JSON-RPC responses in protocol version 2026-07-28.', 400),
        undefined,
      )
    return null
  }

  const request = msg as Json & { id: Id; method: string }
  try {
    if (version === MODERN_VERSION) return { status: 200, payload: { jsonrpc: '2.0', id: request.id, result: await modernRequest(request, ctx) } }
    // A modern request that lost its version header must not be served under legacy rules.
    if (version === null && isObject(request.params) && isObject(request.params._meta) && META_VERSION in request.params._meta) {
      throw new RpcError(
        ERR.HEADER_MISMATCH,
        'Header mismatch: the MCP-Protocol-Version header is required and must match _meta io.modelcontextprotocol/protocolVersion.',
        400,
      )
    }
    return { status: 200, payload: { jsonrpc: '2.0', id: request.id, result: await legacyRequest(request, ctx) } }
  } catch (err) {
    if (err instanceof RpcError) return failure(err, request.id)
    console.error('MCP: request failed:', err)
    return failure(new RpcError(ERR.INTERNAL, 'Internal error', 500), request.id)
  }
}

function failure(err: RpcError, id: Id | undefined): Outcome {
  return { status: err.status, payload: errorPayload(err.code, err.message, err.data, id) }
}

/** 2025-03-26 only; entries run one after another so a batch stays gentle on the API. */
async function handleBatch(batch: unknown[], version: string, ctx: Context): Promise<Response> {
  if (version !== BATCH_VERSION) {
    return errorReply(400, ERR.INVALID_REQUEST, `Invalid Request: JSON-RPC batches are not part of protocol version ${version}; send one message per POST.`)
  }
  if (batch.length === 0) return errorReply(400, ERR.INVALID_REQUEST, 'Invalid Request: empty batch.')
  if (batch.length > MAX_BATCH) return errorReply(400, ERR.INVALID_REQUEST, `Invalid Request: at most ${MAX_BATCH} messages per batch.`)
  const replies: Json[] = []
  for (const msg of batch) {
    if (isObject(msg) && msg.method === 'initialize') {
      // 2025-03-26: "The initialize request MUST NOT be part of a JSON-RPC batch".
      if (classify(msg) === 'request')
        replies.push(errorPayload(ERR.INVALID_REQUEST, 'Invalid Request: initialize must not be part of a batch.', undefined, readId(msg)))
      continue
    }
    const outcome = await handleMessage(msg, version, ctx)
    if (outcome) replies.push(outcome.payload)
  }
  return replies.length > 0 ? reply(200, replies) : accepted()
}

function readParams(request: Json, status: number): Json {
  if (request.params === undefined) return {}
  if (!isObject(request.params)) throw new RpcError(ERR.INVALID_PARAMS, 'Invalid params: params must be an object.', status)
  return request.params
}

const mismatch = (detail: string) => new RpcError(ERR.HEADER_MISMATCH, `Header mismatch: ${detail}`, 400)

/** Mcp-Name may carry a value as =?base64?…?= (Streamable HTTP "Value Encoding"). */
function decodeHeader(value: string | null): string | null {
  const encoded = value && /^=\?base64\?([A-Za-z0-9+/]*={0,2})\?=$/.exec(value)
  return encoded ? Buffer.from(encoded[1] ?? '', 'base64').toString('utf8') : value
}

/** Results of the modern era carry resultType and the server's identity in _meta. */
function modern(result: Json): Json {
  return { resultType: 'complete', ...result, _meta: { [META_SERVER_INFO]: SERVER_INFO } }
}

async function modernRequest(request: Json & { method: string }, ctx: Context): Promise<Json> {
  const method = request.method
  const methodHeader = ctx.headers.get('mcp-method')
  if (methodHeader === null) throw mismatch('the Mcp-Method header is required.')
  if (methodHeader !== method) throw mismatch(`Mcp-Method header value '${short(methodHeader)}' does not match body value '${short(method)}'.`)

  const params = readParams(request, 400)
  const meta = isObject(params._meta) ? params._meta : {}
  const missing = [typeof meta[META_VERSION] === 'string' ? null : META_VERSION, isObject(meta[META_CAPABILITIES]) ? null : META_CAPABILITIES].filter(Boolean)
  if (missing.length > 0) throw new RpcError(ERR.INVALID_PARAMS, `Invalid params: missing required _meta field(s): ${missing.join(', ')}.`, 400)
  if (meta[META_VERSION] !== MODERN_VERSION) {
    throw mismatch(`MCP-Protocol-Version header value '${MODERN_VERSION}' does not match _meta value '${short(String(meta[META_VERSION]))}'.`)
  }

  switch (method) {
    case 'server/discover':
      return modern({ supportedVersions: SUPPORTED_VERSIONS, capabilities: CAPABILITIES, instructions: INSTRUCTIONS, ttlMs: LIST_TTL_MS, cacheScope: 'public' })
    case 'tools/list':
      return modern({ ...listTools(params), ttlMs: LIST_TTL_MS, cacheScope: 'public' })
    case 'tools/call': {
      if (typeof params.name !== 'string') throw new RpcError(ERR.INVALID_PARAMS, 'Invalid params: tools/call needs params.name.', 400)
      const nameHeader = decodeHeader(ctx.headers.get('mcp-name'))
      if (nameHeader === null) throw mismatch('the Mcp-Name header is required for tools/call.')
      if (nameHeader !== params.name) throw mismatch(`Mcp-Name header value '${short(nameHeader)}' does not match body value '${short(params.name)}'.`)
      return modern(await runTool(params, ctx))
    }
    default:
      // initialize and ping belong to the legacy era only.
      throw new RpcError(ERR.METHOD_NOT_FOUND, `Method not found: ${short(method)}`, 404)
  }
}

async function legacyRequest(request: Json & { method: string }, ctx: Context): Promise<Json> {
  const params = readParams(request, 200)
  switch (request.method) {
    case 'initialize': {
      const requested = params.protocolVersion
      if (typeof requested !== 'string') throw new RpcError(ERR.INVALID_PARAMS, 'Invalid params: initialize needs params.protocolVersion.')
      // Same version when supported, otherwise the latest handshake version we speak.
      const protocolVersion = LEGACY_VERSIONS.includes(requested) ? requested : LEGACY_VERSIONS[0]
      return { protocolVersion, capabilities: CAPABILITIES, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS }
    }
    case 'ping':
      return {}
    case 'tools/list':
      return listTools(params)
    case 'tools/call':
      return runTool(params, ctx)
    default:
      throw new RpcError(ERR.METHOD_NOT_FOUND, `Method not found: ${short(request.method)}`)
  }
}

function listTools(params: Json): Json {
  // Five tools fit on one page, so no cursor is ever valid.
  if (params.cursor !== undefined) throw new RpcError(ERR.INVALID_PARAMS, 'Invalid params: unknown cursor.')
  return { tools: TOOL_DEFINITIONS }
}

async function runTool(params: Json, ctx: Context): Promise<Json> {
  const name = params.name
  if (typeof name !== 'string') throw new RpcError(ERR.INVALID_PARAMS, 'Invalid params: tools/call needs params.name.')
  if (!hasTool(name)) throw new RpcError(ERR.INVALID_PARAMS, `Unknown tool: ${short(name)}`)
  const args = params.arguments ?? {}
  if (!isObject(args)) throw new RpcError(ERR.INVALID_PARAMS, 'Invalid params: arguments must be an object.')
  const wait = toolCallWait(ctx.ip)
  if (wait > 0) return toolError(`Too many tool calls from this address. Try again in ${wait} seconds.`)
  return callTool(name, args)
}
