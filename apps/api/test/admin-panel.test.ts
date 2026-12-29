import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

/**
 * Admin panel: the listing's region, approve and reject rules, documents, calendars,
 * day filters and guests. Real routes; database calls stubbed.
 */

delete process.env.RESEND_API_KEY;

const db = await import("@ahoy/database");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const { dayRange, turkishDay } = await import("../src/lib/query.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;
type Args = { where: Record<string, never>; data: Record<string, unknown> };

const ROLES = ["ADMIN", "MODERATOR", "SUPPORT"] as const;
type Role = (typeof ROLES)[number];
const admins = ROLES.map((role, i) => ({ id: `a0000000-0000-4000-8000-00000000000${i + 1}`, email: `${role}@example.com`.toLowerCase(), role }));
const session = Object.fromEntries(admins.map((a) => [a.role, signAdminToken(a)])) as Record<Role, string>;

const OWNER = "c0000000-0000-4000-8000-000000000001";
interface Boat {
  id: string;
  status: string;
  ready: boolean;
  submittedAt: Date | null;
  description?: string;
}
let boats: Map<string, Boat>;
let audit: Array<{ action: string; adminId: string }>;
let writes: Array<Args>;
let drafts: number;
let rules: unknown[];
let models: unknown[];
let blocks: unknown[];

let app: FastifyInstance;
before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});
after(async () => {
  await app?.close();
});

beforeEach(() => {
  boats = new Map(
    [
      { id: "ready", status: "PENDING_REVIEW", ready: true, submittedAt: null },
      { id: "draft", status: "DRAFT", ready: false, submittedAt: null },
    ].map((b) => [b.id, b])
  );
  audit = [];
  writes = [];
  drafts = 0;
  rules = [];
  models = [];
  blocks = [];
  const p = db.prisma;
  stub(p.systemSetting).findUnique = async () => null;
  stub(p.adminUser).findUnique = async (args: never) => {
    const known = admins.find((a) => a.id === (args as Args).where.id);
    return known ? { ...known, isActive: true, sessionsRevokedAt: null } : null;
  };
  stub(p.auditLog).create = async (args: never) => void audit.push((args as { data: (typeof audit)[number] }).data);
  stub(p.boat).findUnique = async (args: never) => {
    const b = boats.get((args as Args).where.id);
    return b ? { ...b, title: "Mavi Rüya", owner: { email: null, fullName: null } } : null;
  };
  stub(p.boat).update = async (args: never) => {
    const { where, data } = args as Args;
    writes.push(args);
    Object.assign(boats.get(where.id)!, data);
    return { id: where.id, ...data };
  };
  stub(p.profile).findUnique = async () => ({ id: OWNER, email: "kaptan@example.com", fullName: "Kemal Reis", role: "OWNER", isVerified: true });
  stub(p.profile).count = async () => 0;
  const repo = stub(db.boatRepository);
  repo.getOwnership = async (id: never) => (boats.has(id) ? { id, ownerId: OWNER, status: boats.get(id)!.status } : null);
  const state = (b: Boat) => ({
    ...b,
    ownerId: OWNER,
    title: "Mavi Rüya",
    structuredRules: {},
    progress: { isReadyForReview: b.ready, completedSteps: [], currentStep: "LISTING_MODEL", activeStep: "LISTING_MODEL" },
    photos: b.ready ? [{ id: "ph" }] : [],
    pricing: b.ready ? [{ listingModelKey: "hourly", price: 100 }] : [],
  });
  repo.getState = async (id: never) => (boats.has(id) ? state(boats.get(id)!) : null);
  repo.createDraft = async () => {
    drafts++;
    boats.set("new", { id: "new", status: "DRAFT", ready: false, submittedAt: null });
    return state(boats.get("new")!);
  };
  repo.mergeStructuredRules = async (...args: never[]) => void rules.push(args[1]);
  repo.replaceListingModels = async (...args: never[]) => void models.push(args[1]);
  repo.getCompletedSteps = async () => [];
  repo.updateProgress = async () => undefined;
  stub(db.onboardingLookupRepository).countByKeys = async (...args: never[]) => (args[1] as string[]).length;
});

let ip = 0;
const call = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, role?: Role, payload?: object) =>
  app.inject({
    method,
    url: `/api/v1/admin${url}`,
    payload,
    headers: role ? { authorization: `Bearer ${session[role]}` } : {},
    remoteAddress: `10.8.0.${++ip % 250}`,
  });

test("a boat opened for a captain carries the region the admin picked", async () => {
  assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "istanbul" })).statusCode, 201);
  assert.deepEqual(rules, [{ market: "istanbul" }]);
  assert.deepEqual(models, [["hourly"]], "an Istanbul boat is hourly from the start");
  assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "coastal" })).statusCode, 201);
  assert.deepEqual(rules.at(-1), { market: "coastal" });
  assert.equal(models.length, 1, "the coastal flow asks for the listing model itself");
  assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "ankara" })).statusCode, 400);
  assert.equal(drafts, 2);
});

/** Everything prefillLocation writes, in one place. */
function watchLocation() {
  const saved: { key: string; value: string | null }[] = [];
  const repo = stub(db.boatRepository);
  repo.upsertFeatureValues = async (...args: never[]) => void saved.push(...(args[1] as typeof saved));
  // The draft remembers its region, as the database would.
  let kept: Record<string, unknown> = {};
  const getState = repo.getState!;
  repo.mergeStructuredRules = async (...args: never[]) => void (kept = { ...kept, ...(args[1] as object) });
  repo.getState = async (id: never) => {
    const b = await getState(id);
    return b ? { ...(b as object), structuredRules: kept } : null;
  };
  return { value: (key: string) => saved.find((f) => f.key === key)?.value, count: () => saved.length, rules: () => kept };
}
const YALIKAVAK = { latitude: 37.1056, longitude: 27.2847, address: "Yalıkavak Marina, Bodrum/Muğla", marina: "Yalıkavak Marina", city: "Bodrum", region: "Muğla", country: "Türkiye", placeId: "g1" };
const BEBEK = { latitude: 41.077, longitude: 29.043, address: "Bebek, Beşiktaş, İstanbul", city: "Beşiktaş", region: "İstanbul" };

test("the picked place fills the new boat: a pin on the coast, the nearest harbour in Istanbul", async () => {
  let saved = watchLocation();
  assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "coastal", location: YALIKAVAK })).statusCode, 201);
  assert.deepEqual([saved.value("marina"), saved.value("latitude"), saved.value("google_place_id")], ["Yalıkavak Marina", "37.1056", "g1"]);

  saved = watchLocation();
  assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "istanbul", location: BEBEK })).statusCode, 201);
  assert.equal(saved.value("marina"), "Bebek");
  assert.match(JSON.stringify(saved.rules()), /bebek/);

  // A place that does not belong to the chosen region is left out; the draft still opens.
  for (const body of [{ market: "istanbul", location: YALIKAVAK }, { market: "coastal", location: BEBEK }]) {
    saved = watchLocation();
    assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", body)).statusCode, 201);
    assert.equal(saved.count(), 0);
  }
  assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "coastal", location: { ...BEBEK, latitude: 141 } })).statusCode, 400);
});

test("without a picked place the captain's saved address decides, when it names one of our destinations", async () => {
  const captain = (address: string | null) => {
    stub(db.prisma.profile).findUnique = async () => ({ id: OWNER, email: "kaptan@example.com", role: "OWNER", isVerified: true, address });
  };
  stub(db.prisma.destination).findMany = async () => [
    { kind: "DISTRICT", centerLat: 37.03, centerLng: 27.43, content: { tr: { name: "Bodrum", subtitle: "Muğla" } } },
  ];
  captain("Neyzen Tevfik Cd., Bodrum/Muğla");
  let saved = watchLocation();
  await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "coastal" });
  assert.deepEqual([saved.value("city"), saved.value("region"), saved.value("latitude")], ["Bodrum", "Muğla", "37.03"]);
  captain("Çeşme");
  saved = watchLocation();
  assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "coastal" })).statusCode, 201);
  assert.equal(saved.count(), 0);
  // A lookup that fails does not cost the draft.
  captain("Bodrum");
  stub(db.prisma.destination).findMany = async () => {
    throw new Error("down");
  };
  assert.equal((await call("POST", `/captains/${OWNER}/boats`, "ADMIN", { market: "coastal" })).statusCode, 201);
});

test("a waiting listing can be approved; the first approval also dates the submission", async () => {
  const res = await call("PATCH", "/boats/ready/status", "MODERATOR", { status: "ACTIVE" });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(boats.get("ready")!.status, "ACTIVE");
  assert.ok(boats.get("ready")!.submittedAt instanceof Date);
  assert.deepEqual(audit.map((a) => a.action), ["BOAT_STATUS_CHANGED_TO_ACTIVE"]);
});

test("an unfinished draft is never published, and a rejection needs a reason", async () => {
  const draft = await call("PATCH", "/boats/draft/status", "ADMIN", { status: "ACTIVE" });
  assert.equal(draft.statusCode, 409);
  assert.match(draft.body, /BOAT_INCOMPLETE/);
  assert.equal((await call("PATCH", "/boats/ready/status", "ADMIN", { status: "REJECTED" })).statusCode, 400);
  assert.equal(writes.length, 0);
  assert.equal((await call("PATCH", "/boats/ready/status", "ADMIN", { status: "REJECTED", rejectionReason: "Fotoğraflar bulanık" })).statusCode, 200);
  assert.equal(boats.get("ready")!.status, "REJECTED");
});

test("bulk approval publishes what is ready and names what is not", async () => {
  const res = await call("POST", "/boats/bulk-status", "ADMIN", { ids: ["ready", "draft", "ready"], status: "ACTIVE" });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(res.json().updated, 1);
  assert.deepEqual(res.json().skipped.map((s: { id: string }) => s.id), ["draft"]);
});

test("a listing whose title or description carries a phone, a link or an account is not published", async () => {
  const ready = boats.get("ready")!;
  for (const text of ["Rezervasyon için 0532 123 45 67", "instagram: @mavi.ruya.tekne", "www.maviruya.com.tr"]) {
    ready.description = text;
    const res = await call("PATCH", "/boats/ready/status", "ADMIN", { status: "ACTIVE" });
    assert.equal(res.statusCode, 409, text);
    assert.equal(res.json().code, "LISTING_TEXT_HAS_CONTACT");
  }
  ready.description = "12 metre, 2021 model, 4 saatlik Boğaz turu 9.500 TL. Kuruçeşme'den kalkar.";
  assert.equal((await call("PATCH", "/boats/ready/status", "ADMIN", { status: "ACTIVE" })).statusCode, 200);
});

test("a document is reviewed only through its own boat", async () => {
  stub(db.prisma.boatDocument).findFirst = async (args: never) =>
    (args as Args).where.boatId === "ready" ? { id: "d1", documentTypeKey: "licence", status: "PENDING" } : null;
  stub(db.prisma.boatDocument).update = async (args: never) => ({ id: "d1", ...(args as Args).data });
  assert.equal((await call("PATCH", "/boats/ready/documents/d1", "MODERATOR", { status: "APPROVED" })).statusCode, 200);
  assert.equal((await call("PATCH", "/boats/ready/documents/d1", "MODERATOR", { status: "REJECTED" })).statusCode, 400);
  assert.equal((await call("PATCH", "/boats/draft/documents/d1", "MODERATOR", { status: "APPROVED" })).statusCode, 404);
  assert.equal((await call("PATCH", "/boats/ready/documents/d1", "SUPPORT", { status: "APPROVED" })).statusCode, 403);
});

test("calendar: a month at most, booking readers only, and closed days belong to the boat in the address", async () => {
  stub(db.prisma.booking).findMany = async () => [{ id: "b1", guestName: "Ece", boat: { title: "Mavi Rüya" } }];
  const month = await call("GET", "/calendar?from=2026-12-01&to=2026-12-31", "SUPPORT");
  assert.equal(month.json().bookings[0].boatTitle, "Mavi Rüya");
  assert.equal((await call("GET", "/calendar?from=2026-01-01&to=2026-12-31", "ADMIN")).statusCode, 400);
  assert.equal((await call("GET", "/calendar?from=2026-12-01&to=2026-12-31", "MODERATOR")).statusCode, 403);
  assert.equal((await call("GET", "/calendar?from=2026-12-01&to=2026-12-31")).statusCode, 401);
  stub(db.prisma.calendarBlock).findFirst = async (args: never) => {
    blocks.push((args as Args).where);
    return null;
  };
  assert.equal((await call("DELETE", "/boats/ready/calendar/blocks/other", "ADMIN")).statusCode, 404);
  assert.deepEqual(blocks, [{ id: "other", boatId: "ready" }]);
  assert.equal((await call("DELETE", "/boats/ready/calendar/blocks/other", "SUPPORT")).statusCode, 403);
  assert.equal(audit.length, 0);
});

test("an experience only moves along the review steps", async () => {
  let status = "DRAFT";
  stub(db.prisma.experience).findUnique = async () => ({ id: "e1", title: "Yoga", status, owner: { email: null, fullName: null } });
  stub(db.prisma.experience).update = async (args: never) => ({ id: "e1", ...(args as Args).data });
  const url = "/experiences/33b5c218-1a58-4aaa-9ffd-1d5fc3ae77ef/status";
  assert.equal((await call("PATCH", url, "ADMIN", { status: "APPROVED" })).statusCode, 409);
  status = "PENDING_REVIEW";
  assert.equal((await call("PATCH", url, "ADMIN", { status: "APPROVED" })).statusCode, 200);

  // The captain deleted the account: nothing of theirs goes live again.
  stub(db.prisma.profile).count = async () => 1;
  const closed = await call("PATCH", url, "ADMIN", { status: "APPROVED" });
  assert.equal(closed.statusCode, 409);
  assert.equal(closed.json().code, "ACCOUNT_DELETED");
});

test("guests are grouped from bookings by e-mail address", async () => {
  const row = (id: string, day: string, amount: number, phone: string | null) => ({
    id,
    guestEmail: "ece@example.com",
    guestName: "Ece",
    guestPhone: phone,
    createdAt: new Date(day),
    bookingPayment: { status: amount ? "PAID" : "PENDING", amount },
  });
  stub(db.prisma.booking).groupBy = async () => [{ guestEmail: "ece@example.com" }];
  stub(db.prisma.booking).findMany = async () => [row("b2", "2026-12-20", 0, null), row("b1", "2026-12-01", 500, "0532")];
  const { items, total } = (await call("GET", "/users/guests", "SUPPORT")).json();
  assert.equal(total, 1);
  assert.deepEqual([items[0].id, items[0].bookingCount, items[0].paid, items[0].phone], ["b2", 2, 500, "0532"]);
});

test("day filters are Turkish calendar days, both ends included", () => {
  const range = dayRange("2026-12-23", "2026-12-23")!;
  assert.equal(range.gte!.toISOString(), "2026-12-22T21:00:00.000Z");
  assert.equal(range.lt!.toISOString(), "2026-12-23T21:00:00.000Z");
  assert.equal(dayRange(undefined, ""), undefined);
  assert.throws(() => dayRange("23.12.2026", undefined));
  assert.equal(turkishDay(new Date("2026-12-22T21:30:00Z")), "2026-12-23");
});
