import { env } from "../../config/env.js";
import type { GoogleEvent } from "./booking-event.js";

/**
 * Google Calendar's REST API for AhoyBoat's own account: insert, change and
 * delete events on its primary calendar. Every write tells the invited person
 * (sendUpdates=all). Errors carry a short code, never an address or a token.
 */

const TIMEOUT_MS = 8_000;

export class GoogleCalendarError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    /** Worth another try within seconds. */
    readonly retryable: boolean,
    /** Not this booking's fault (connection lost, quota): does not use up its attempts. */
    readonly ours: boolean
  ) {
    super(code);
  }
}

export function calendarConfigured(): boolean {
  return !!(env.GOOGLE_CALENDAR_CLIENT_ID && env.GOOGLE_CALENDAR_CLIENT_SECRET && env.GOOGLE_CALENDAR_REFRESH_TOKEN);
}

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new GoogleCalendarError("NETWORK", 0, true, false);
  }
}

let cached: { value: string; until: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.until > Date.now()) return cached.value;
  const res = await send(env.GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.GOOGLE_CALENDAR_CLIENT_ID!,
      client_secret: env.GOOGLE_CALENDAR_CLIENT_SECRET!,
      refresh_token: env.GOOGLE_CALENDAR_REFRESH_TOKEN!,
    }),
  });
  const data = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number; error?: string } | null;
  if (!res.ok || !data?.access_token) {
    // "invalid_grant": the permission was withdrawn or ran out; the account has to be connected again.
    throw new GoogleCalendarError(`AUTH:${data?.error ?? res.status}`, res.status, res.status >= 500, true);
  }
  cached = { value: data.access_token, until: Date.now() + ((data.expires_in ?? 3600) - 120) * 1000 };
  return cached.value;
}

/** For tests: the next request asks for a new access token. */
export function forgetAccessToken(): void {
  cached = null;
}

const LIMITS = /limit|quota/i;

async function errorOf(res: Response): Promise<GoogleCalendarError> {
  const data = (await res.json().catch(() => null)) as { error?: { errors?: Array<{ reason?: string }> } } | null;
  const reason = (data?.error?.errors?.[0]?.reason ?? "").replace(/[^A-Za-z]/g, "").slice(0, 40);
  const limited = res.status === 429 || (res.status === 403 && LIMITS.test(reason));
  return new GoogleCalendarError(`HTTP_${res.status}${reason ? `:${reason}` : ""}`, res.status, limited || res.status >= 500, limited || res.status === 401);
}

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await send(`${env.GOOGLE_CALENDAR_API_URL}/calendars/primary/events${path}`, {
      method,
      headers: { Authorization: `Bearer ${await accessToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (res.ok) return res;
    if (res.status === 401 && attempt === 0) {
      forgetAccessToken();
      continue;
    }
    throw await errorOf(res);
  }
}

const NOTIFY = "sendUpdates=all";
const isStatus = (err: unknown, ...statuses: number[]) => err instanceof GoogleCalendarError && statuses.includes(err.status);

const insert = (event: GoogleEvent) => request("POST", `?${NOTIFY}`, event);
const patch = ({ id, ...event }: GoogleEvent) => request("PATCH", `/${id}?${NOTIFY}`, event);

/** The event is already there, from an attempt whose answer got lost. True when it also says the same. */
async function sameAtGoogle(event: GoogleEvent): Promise<boolean> {
  const found = (await (await request("GET", `/${event.id}`)).json()) as {
    status?: string;
    summary?: string;
    description?: string;
    attendees?: Array<{ email?: string }>;
  };
  return (
    found.status === "confirmed" &&
    found.summary === event.summary &&
    found.description === event.description &&
    found.attendees?.length === 1 &&
    found.attendees[0]!.email?.toLowerCase() === event.attendees[0]!.email.toLowerCase()
  );
}

/** Creates the event, or changes the one that exists. Never makes a second one: the id is ours. */
export async function putEvent(event: GoogleEvent, existing: boolean): Promise<void> {
  if (existing) {
    try {
      await patch(event);
      return;
    } catch (err) {
      if (!isStatus(err, 404, 410)) throw err;
    }
  }
  try {
    await insert(event);
  } catch (err) {
    if (!isStatus(err, 409)) throw err;
    if (!(await sameAtGoogle(event))) await patch(event);
  }
}

/** Cancels the event for the invited person. One that is already gone is fine. */
export async function cancelEvent(id: string): Promise<void> {
  try {
    await request("DELETE", `/${id}?${NOTIFY}`);
  } catch (err) {
    if (!isStatus(err, 404, 410)) throw err;
  }
}
