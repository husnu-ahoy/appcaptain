import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * A local stand-in for Google's token and Calendar endpoints. Tests point
 * GOOGLE_TOKEN_URL and GOOGLE_CALENDAR_API_URL at it, so the real request code
 * runs and nobody is invited. Like Google it keeps the ids of deleted events.
 */
export interface FakeEvent {
  id: string;
  status: string;
  summary: string;
  description: string;
  location: string;
  start: { date?: string | null; dateTime?: string | null; timeZone?: string };
  end: { date?: string | null; dateTime?: string | null; timeZone?: string };
  attendees: Array<{ email: string }>;
  guestsCanSeeOtherGuests: boolean;
  guestsCanInviteOthers: boolean;
  guestsCanModify: boolean;
}
type Failure = { status: number; reason?: string; /** The write happened, only its answer is lost. */ afterWrite?: boolean };

export async function startMockGoogle(port = 0) {
  const events = new Map<string, FakeEvent>();
  /** Every accepted or refused calendar request, in order: "POST <id> <sendUpdates>". */
  const calls: string[] = [];
  const failures: Failure[] = [];
  const state = { down: false, tokenError: null as string | null, tokens: 0, revoked: new Set<string>() };

  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const json = (status: number, body?: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(body === undefined ? undefined : JSON.stringify(body));
    };
    const refuse = (status: number, reason = "error") => json(status, { error: { code: status, errors: [{ reason }] } });
    const url = new URL(req.url!, "http://mock");
    if (url.pathname === "/token") {
      if (state.tokenError) return json(400, { error: state.tokenError });
      return json(200, { access_token: `erisim-${++state.tokens}`, expires_in: 3600 });
    }
    const [, id] = /^\/calendars\/primary\/events(?:\/([a-v0-9]{5,1024}))?$/.exec(url.pathname) ?? [null, null];
    const body = raw ? (JSON.parse(raw) as FakeEvent) : null;
    const eventId = id ?? body?.id ?? "";
    calls.push(`${req.method} ${eventId} ${url.searchParams.get("sendUpdates") ?? "-"}`);
    const bearer = req.headers.authorization?.replace("Bearer ", "") ?? "";
    if (!bearer || state.revoked.has(bearer)) return refuse(401, "authError");
    if (state.down) return refuse(503, "backendError");
    const failure = failures.shift();
    if (failure && !failure.afterWrite) return refuse(failure.status, failure.reason);

    const found = events.get(eventId);
    if (req.method === "POST") {
      if (!/^[a-v0-9]{5,1024}$/.test(eventId)) return refuse(400, "invalid");
      if (found) return refuse(409, "duplicate");
      events.set(eventId, body!);
    } else if (!found) return refuse(404, "notFound");
    else if (req.method === "PATCH") events.set(eventId, { ...found, ...body, id: eventId });
    else if (req.method === "DELETE") {
      if (found.status === "cancelled") return refuse(410, "deleted");
      events.set(eventId, { ...found, status: "cancelled" });
      if (!failure) return json(204);
    }
    if (failure) return refuse(failure.status, failure.reason);
    json(200, events.get(eventId));
  });
  await new Promise<void>((done) => server.listen(port, "127.0.0.1", done));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    events,
    calls,
    failures,
    state,
    close: () => new Promise((done) => server.close(done)),
  };
}
