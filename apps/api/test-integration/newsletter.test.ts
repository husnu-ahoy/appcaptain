import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";

/** Deniz Bülteni against a real Postgres: join, the admin list, leave. Everyone here is made up. */
const { prisma } = await import("@ahoy/database");
const { buildApp } = await import("../src/app.ts");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const { unsubscribeCode } = await import("../src/lib/newsletter-link.ts");

const run = randomUUID().slice(0, 8);
const email = `abone.${run}@example.com`;
const staff = { SUPPORT: randomUUID(), MODERATOR: randomUUID() } as const;
let app: FastifyInstance;

const post = (path: string, payload: object) => app.inject({ method: "POST", url: `/api/v1/public${path}`, payload, remoteAddress: "10.31.0.1" });
const list = (role: keyof typeof staff, source: string) =>
  app.inject({ url: `/api/v1/admin/subscribers?source=${source}`, headers: { cookie: `admin_token=${signAdminToken({ id: staff[role], email: "x@example.com", role })}` } });
const lists = async () => (await prisma.emailSubscriber.findMany({ where: { email }, orderBy: { source: "asc" } })).map((r) => r.source);

before(async () => {
  app = await buildApp();
  await prisma.adminUser.createMany({
    data: (["SUPPORT", "MODERATOR"] as const).map((role) => ({ id: staff[role], email: `${role}.${run}@example.com`, passwordHash: "-", fullName: role, role })),
  });
});
after(async () => {
  await app?.close();
  await prisma.$disconnect();
});

test("joining twice keeps one row and answers the same", async () => {
  for (const source of ["newsletter", "newsletter", "app"]) {
    const res = await post("/subscribe", { email: email.toUpperCase(), source });
    assert.deepEqual([res.statusCode, res.json()], [200, { ok: true }]);
  }
  assert.deepEqual(await lists(), ["app", "newsletter"]);
});

test("support sees the lists, a moderator does not", async () => {
  const res = await list("SUPPORT", "newsletter");
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(res.json().items[0].email, email);
  assert.ok(res.json().counts.newsletter >= 1 && res.json().counts.app >= 1);
  assert.equal((await list("MODERATOR", "newsletter")).statusCode, 403);
});

test("the link takes the address off the newsletter only, and works twice", async () => {
  const row = await prisma.emailSubscriber.findUniqueOrThrow({ where: { email_source: { email, source: "newsletter" } } });
  const other = await prisma.emailSubscriber.findUniqueOrThrow({ where: { email_source: { email, source: "app" } } });
  await post("/unsubscribe", { code: unsubscribeCode(other.id) });
  assert.deepEqual(await lists(), ["app", "newsletter"], "a code for another list changes nothing");
  for (let i = 0; i < 2; i++) assert.equal((await post("/unsubscribe", { code: unsubscribeCode(row.id) })).statusCode, 200);
  assert.deepEqual(await lists(), ["app"]);
});
