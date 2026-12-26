import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * A local stand-in for Resend's POST /emails. Tests point RESEND_API_URL at
 * it, so the real fetch path runs and no e-mail leaves the machine.
 */

export interface SentEmail {
  headers: IncomingHttpHeaders;
  body: {
    from: string;
    to: string[];
    subject: string;
    html: string;
    text: string;
    reply_to?: string;
    tags?: Array<{ name: string; value: string }>;
  };
}

export async function startMockResend() {
  const sent: SentEmail[] = [];
  /** Answer the next requests with this error instead of accepting them. */
  let failWith: { status: number; name: string; message: string; retryAfter?: number } | null = null;
  /** How many more requests fail; Infinity: until fail(null). */
  let failLeft = 0;
  /** Every POST /emails, refused ones included. */
  let requests = 0;

  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (req.method !== "POST" || req.url !== "/emails") {
      res.writeHead(404).end();
      return;
    }
    requests += 1;
    if (failWith && failLeft > 0) {
      failLeft -= 1;
      res.writeHead(failWith.status, {
        "content-type": "application/json",
        ...(failWith.retryAfter === undefined ? {} : { "retry-after": String(failWith.retryAfter) }),
      });
      res.end(JSON.stringify({ statusCode: failWith.status, name: failWith.name, message: failWith.message }));
      return;
    }
    sent.push({ headers: req.headers, body: JSON.parse(raw) });
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: `email_mock_${sent.length}` }));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    sent,
    /** `times`: only the next so many requests fail, later ones are accepted again. */
    fail(error: { status: number; name: string; message: string; retryAfter?: number } | null, times = Infinity) {
      failWith = error;
      failLeft = error ? times : 0;
    },
    get requests() {
      return requests;
    },
    resetRequests() {
      requests = 0;
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
