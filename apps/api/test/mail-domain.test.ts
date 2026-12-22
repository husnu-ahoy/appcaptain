import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import {
  clearMailDomainCache,
  lookupMailDomain,
  mailDns,
  mailDomainOf,
  type MailDnsResolver,
} from "../src/lib/mail-domain.ts";

/** Sign-up e-mail check: DNS answers are faked, tests never touch the network. */

const dnsError = (code: string) => Object.assign(new Error(code), { code });

function fakeDns(zone: Record<string, { mx?: Array<{ exchange: string; priority: number }> | string; a?: string[] | string; aaaa?: string[] | string }>): MailDnsResolver {
  const answer = async <T>(value: T[] | string | undefined, domain: string): Promise<T[]> => {
    if (!(domain in zone)) throw dnsError("ENOTFOUND");
    if (value === undefined) throw dnsError("ENODATA");
    if (typeof value === "string") throw dnsError(value);
    return value;
  };
  return {
    resolveMx: (d) => answer(zone[d]?.mx, d),
    resolve4: (d) => answer(zone[d]?.a, d),
    resolve6: (d) => answer(zone[d]?.aaaa, d),
  };
}

const ZONE = fakeDns({
  "gmail.com": { mx: [{ exchange: "gmail-smtp-in.l.google.com", priority: 5 }] },
  "nullmx.example": { mx: [{ exchange: "", priority: 0 }], a: ["192.0.2.1"] },
  "webonly.example": { a: ["192.0.2.2"] },
  "v6only.example": { aaaa: ["2001:db8::1"] },
  "parked.example": {},
  "broken.example": { mx: "ESERVFAIL" },
  "slowaddr.example": { a: "ETIMEOUT" },
});

test("mail servers or an address record mean the domain takes mail", async () => {
  assert.equal(await lookupMailDomain("gmail.com", ZONE), "ok");
  assert.equal(await lookupMailDomain("webonly.example", ZONE), "ok");
  assert.equal(await lookupMailDomain("v6only.example", ZONE), "ok");
});

test("a missing domain, a null MX or no records at all mean no mail", async () => {
  assert.equal(await lookupMailDomain("gmial-yok.example", ZONE), "no-mail");
  assert.equal(await lookupMailDomain("nullmx.example", ZONE), "no-mail");
  assert.equal(await lookupMailDomain("parked.example", ZONE), "no-mail");
});

test("DNS failures are unknown, never a rejection", async () => {
  assert.equal(await lookupMailDomain("broken.example", ZONE), "unknown");
  assert.equal(await lookupMailDomain("slowaddr.example", ZONE), "unknown");
});

test("only real-looking host names are looked up", () => {
  assert.equal(mailDomainOf("Ahmet@GMAIL.com"), "gmail.com");
  assert.equal(mailDomainOf("ahmet@gmail.com."), "gmail.com");
  assert.equal(mailDomainOf("ahmet@localhost"), null);
  assert.equal(mailDomainOf("ahmet@192.168.1.1"), null);
  assert.equal(mailDomainOf("ahmet@-bad-.com"), null);
  assert.equal(mailDomainOf("ahmet"), null);
});

let app: FastifyInstance;
const realResolver = mailDns.resolver;
before(async () => {
  mailDns.resolver = ZONE;
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});
after(async () => {
  mailDns.resolver = realResolver;
  await app?.close();
});
beforeEach(() => clearMailDomainCache());

let ip = 0;
const check = (payload: unknown, remoteAddress = `10.9.0.${++ip}`) =>
  app.inject({ method: "POST", url: "/api/v1/auth/email-check", payload: payload as object, remoteAddress });

test("POST /auth/email-check answers ok / no-mail / unknown", async () => {
  for (const [email, status] of [
    ["kaptan@gmail.com", "ok"],
    ["kaptan@parked.example", "no-mail"],
    ["kaptan@broken.example", "unknown"],
  ] as const) {
    const res = await check({ email });
    assert.equal(res.statusCode, 200, email);
    assert.deepEqual(res.json(), { status }, email);
  }
});

test("POST /auth/email-check refuses a malformed address", async () => {
  const res = await check({ email: "kaptan-at-gmail" });
  assert.equal(res.statusCode, 400);
});

test("POST /auth/email-check is rate limited per IP", async () => {
  const address = "10.9.9.9";
  let last = 0;
  for (let i = 0; i < 41; i++) last = (await check({ email: "kaptan@gmail.com" }, address)).statusCode;
  assert.equal(last, 429);
});
