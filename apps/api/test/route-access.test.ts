import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import Fastify, { type FastifyInstance } from "fastify";
import jwt from "jsonwebtoken";
import { SignJWT } from "jose";
import { ADMIN_PERMISSIONS, adminCan, type AdminPermission } from "@ahoy/shared";

/**
 * Every route the API registers, called without a session, with the wrong kind of
 * session and with the wrong administrator role. A new route is covered the moment it
 * is registered: one that forgets its guard fails here unless it is added to PUBLIC.
 */

const CUSTOMER_SIGNING = "route-access-test-signing-value-0123456789";
process.env.SUPABASE_JWT_SECRET = CUSTOMER_SIGNING;

const db = await import("@ahoy/database");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

/** Routes that answer without a session, on purpose. */
const PUBLIC = new Set([
  "GET /",
  "GET /health",
  "POST /api/v1/auth/signup/start",
  "POST /api/v1/auth/signup/verify",
  "POST /api/v1/auth/email-check",
  "POST /api/v1/auth/login",
  "POST /api/v1/auth/google",
  "POST /api/v1/auth/apple",
  "POST /api/v1/auth/refresh",
  "POST /api/v1/auth/logout",
  "POST /api/v1/auth/forgot-password",
  "POST /api/v1/auth/reset-password",
  "POST /api/v1/auth/invite/inspect",
  "POST /api/v1/auth/activate",
  "POST /api/v1/bookings",
  // The code that proves a guest's e-mail address, before the request itself.
  "POST /api/v1/bookings/email-code",
  "POST /api/v1/bookings/email-code/verify",
  "GET /api/v1/bookings/boat/:boatId/availability",
  // One booking, for whoever holds the signed link from the guest's e-mail.
  "GET /api/v1/bookings/track/:code",
  "POST /api/v1/bookings/track/:code/accept",
  "POST /api/v1/bookings/track/:code/cancel",
  "POST /api/v1/bookings/track/:code/review",
  "GET /api/v1/boats/:boatId/calendar/availability",
  "POST /api/v1/admin/auth/login",
  "POST /api/v1/admin/support/tickets", // the site's contact form
  "GET /api/v1/admin/notifications/track/:deliveryId", // open counter in e-mails
]);
/** Option lists of the boat wizard: the same fixed catalogue for everyone. */
const CATALOGUE = /^GET \/api\/v1\/onboarding\/(boat-types|listing-models|feature-groups|amenities|document-types|fields|config)$/;
const isPublic = (key: string) => PUBLIC.has(key) || CATALOGUE.test(key) || / \/api\/v1\/public\//.test(key);

const ROLES = ["SUPER_ADMIN", "ADMIN", "MODERATOR", "SUPPORT"] as const;
type Role = (typeof ROLES)[number];
const adminId = (role: Role) => `a0000000-0000-4000-8000-00000000000${ROLES.indexOf(role) + 1}`;

interface Route {
  method: string;
  url: string;
  permission: AdminPermission | null;
}
let routes: Route[] = [];
let app: FastifyInstance;

/** The route table, read from the real route files with stand-in guards that carry their permission. */
async function collectRoutes(): Promise<Route[]> {
  const { registerRoutes } = await import("../src/routes/index.ts");
  const probe = Fastify();
  const guard = async () => {};
  for (const name of ["requireAuth", "requireCustomer", "requireAdminAuth"]) probe.decorate(name, guard);
  probe.decorate("requireAdminPermission", (permission: AdminPermission) => Object.assign(async () => {}, { permission }));
  const found: Route[] = [];
  probe.addHook("onRoute", (r) => {
    if (r.method === "HEAD" || r.method === "OPTIONS") return;
    const tagged = [r.onRequest, r.preHandler].flat().find((h) => h && "permission" in h) as { permission: AdminPermission } | undefined;
    for (const method of [r.method].flat()) found.push({ method, url: r.url, permission: tagged?.permission ?? null });
  });
  await registerRoutes(probe);
  await probe.ready();
  await probe.close();
  return found;
}

before(async () => {
  routes = await collectRoutes();
  stub(db.prisma.adminUser).findUnique = async (args: never) => {
    const { where } = args as unknown as { where: { id?: string } };
    const role = ROLES.find((r) => adminId(r) === where.id);
    return role ? { id: where.id, email: `${role}@example.com`.toLowerCase(), role, isActive: true, sessionsRevokedAt: null } : null;
  };
  stub(db.prisma.systemSetting).findUnique = async () => null;
  stub(db.prisma.profile).findUnique = async (args: never) => {
    const { where } = args as unknown as { where: { id?: string } };
    return { id: where.id, email: "kaptan@example.com", role: "OWNER", suspendedAt: null };
  };
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});
after(() => app?.close());

let n = 0;
const call = (r: Route, headers: Record<string, string> = {}) =>
  app.inject({
    method: r.method as "GET",
    url: r.url.replace(/:\w+/g, "00000000-0000-4000-8000-000000000000"),
    headers,
    remoteAddress: `10.20.${Math.floor(++n / 250) % 250}.${n % 250}`,
    ...(r.method === "GET" ? {} : { payload: {} }),
  });
const name = (r: Route) => `${r.method} ${r.url}`;
const captainToken = () => jwt.sign({ sub: "8b0f5c4e-1111-4222-8333-944455550001", role: "OWNER", email: "kaptan@example.com" }, process.env.JWT_SECRET!, { expiresIn: "5m" });
const customerToken = (claims: Record<string, unknown> = {}, audience = "authenticated") =>
  new SignJWT({ role: "authenticated", email: "misafir@example.com", ...claims })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("c0000000-0000-4000-8000-000000000001")
    .setAudience(audience)
    .setExpirationTime("5m")
    .sign(new TextEncoder().encode(CUSTOMER_SIGNING));

test("without a session every non-public route answers 401", async () => {
  assert.ok(routes.length > 200, `only ${routes.length} routes found`);
  for (const key of PUBLIC) assert.ok(routes.some((r) => name(r) === key), `${key} no longer exists: remove it from PUBLIC`);
  const open: string[] = [];
  for (const r of routes.filter((x) => !isPublic(name(x)))) {
    const { statusCode } = await call(r);
    if (statusCode !== 401) open.push(`${name(r)} -> ${statusCode}`);
  }
  assert.deepEqual(open, []);
});

test("captain and customer tokens open no admin route", async () => {
  const customer = await customerToken();
  for (const r of routes.filter((x) => x.url.startsWith("/api/v1/admin/") && !isPublic(name(x)) && !x.url.startsWith("/api/v1/admin/discounts"))) {
    assert.equal((await call(r, { authorization: `Bearer ${captainToken()}` })).statusCode, 401, `captain: ${name(r)}`);
    assert.equal((await call(r, { authorization: `Bearer ${customer}` })).statusCode, 401, `customer: ${name(r)}`);
  }
});

test("each administrator role is refused where the permission table says so", async () => {
  let refused = 0;
  for (const role of ROLES) {
    const token = signAdminToken({ id: adminId(role), email: "x@example.com", role: "SUPER_ADMIN" }); // the claim must not matter
    for (const r of routes.filter((x) => x.permission && !adminCan(role, x.permission))) {
      const res = await call(r, { cookie: `admin_token=${token}` });
      assert.equal(res.statusCode, 403, `${role}: ${name(r)}`);
      assert.equal(res.json().code, "ADMIN_FORBIDDEN");
      refused++;
    }
  }
  assert.ok(refused > 100, `only ${refused} refusals checked`);
});

test("routes with their own role check refuse MODERATOR and SUPPORT", async () => {
  const own = routes.filter((r) => /^\/api\/v1\/admin\/(captains|onboarding|destinations|blog)\b/.test(r.url) && r.method !== "GET");
  assert.ok(own.length > 20);
  for (const role of ["MODERATOR", "SUPPORT"] as const) {
    const token = signAdminToken({ id: adminId(role), email: "x@example.com", role });
    for (const r of own) assert.equal((await call(r, { cookie: `admin_token=${token}` })).statusCode, 403, `${role}: ${name(r)}`);
  }
});

test("money, accounts and deletions belong to SUPER_ADMIN alone", () => {
  for (const p of ["finance.manage", "admins.manage", "users.manage", "settings.manage", "listings.delete", "kyc.manage", "audit.read"] as const) {
    assert.deepEqual(ROLES.filter((r) => adminCan(r, p)), ["SUPER_ADMIN"], p);
  }
  assert.equal(adminCan("OWNER" as never, "dashboard.view"), false);
  assert.equal(adminCan("SUPER_ADMIN", "no.such.permission" as never), false);
  assert.ok(Object.keys(ADMIN_PERMISSIONS).length > 20);
});

test("a customer session must be a signed-in person's token of this project", async () => {
  stub(db.prisma.booking).findMany = async () => [];
  const mine = routes.find((r) => name(r) === "GET /api/v1/bookings/mine")!;
  const status = async (token: string) => (await call(mine, { authorization: `Bearer ${token}` })).statusCode;
  assert.notEqual(await status(await customerToken()), 401);
  assert.equal(await status(await customerToken({ role: "anon" })), 401);
  assert.equal(await status(await customerToken({ role: "service_role" })), 401);
  assert.equal(await status(await customerToken({ is_anonymous: true })), 401);
  assert.equal(await status(await customerToken({}, "something-else")), 401);
  assert.equal(await status(captainToken()), 401);
  const unsigned = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify({ sub: "x", email: "misafir@example.com", role: "authenticated", aud: "authenticated" })).toString("base64url")}.`;
  assert.equal(await status(unsigned), 401);
});
