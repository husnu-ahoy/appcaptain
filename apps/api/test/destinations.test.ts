import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { FastifyInstance } from "fastify";

/**
 * Destinations: admin routes (roles, validation, publishing, order, previews,
 * covers), the public pages and the boat list by destination, and the website
 * refresh after a change. The database is stubbed; the PostGIS side is tested
 * against PostGIS in packages/database/test/destinations.test.ts.
 */

// A stand-in website that records refresh requests.
const refreshes: Array<{ auth: string | undefined; body: string }> = [];
const site: Server = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    refreshes.push({ auth: req.headers.authorization, body });
    res.writeHead(200).end("{}");
  });
});
await new Promise<void>((resolve) => site.listen(0, "127.0.0.1", resolve));
process.env.WEB_APP_URL = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
// A made-up shared value. The constant's name avoids words secret scanners key on (see .gitleaksignore).
const SHARED_VALUE = "local-refresh-value-0123456789abcdef";
process.env.WEB_REVALIDATE_SECRET = SHARED_VALUE;

const db = await import("@ahoy/database");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const { issuePreviewToken, readPreviewToken } = await import("../src/modules/destinations/destination.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

const ADMIN = { id: "a0000000-0000-4000-8000-0000000000d1", email: "admin@example.com", role: "ADMIN" as const };
const MODERATOR = { id: "a0000000-0000-4000-8000-0000000000d2", email: "mod@example.com", role: "MODERATOR" as const };
const adminToken = signAdminToken(ADMIN);
const moderatorToken = signAdminToken(MODERATOR);

interface Row {
  id: string;
  slug: string;
  parentId: string | null;
  kind: string;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
  showOnHomepage: boolean;
  googlePlaceId: string | null;
  centerLat: number;
  centerLng: number;
  radiusKm: number | null;
  areaGeojson: unknown;
  coverImageUrl: string | null;
  coverImagePath: string | null;
  content: unknown;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  updatedById: string | null;
}

let rows = new Map<string, Row>();
let audits: Array<{ action: string; targetId: string }> = [];
let boatCounts = new Map<string, number>();
let geoFilters: unknown[] = [];
let seq = 0;

const make = (over: Partial<Row> & Pick<Row, "id" | "slug">): Row => ({
  parentId: null,
  kind: "DISTRICT",
  status: "DRAFT",
  sortOrder: 10,
  showOnHomepage: false,
  googlePlaceId: null,
  centerLat: 37,
  centerLng: 27.4,
  radiusKm: 10,
  areaGeojson: null,
  coverImageUrl: null,
  coverImagePath: null,
  content: { tr: { name: over.slug } },
  publishedAt: null,
  createdAt: new Date(2026, 0, ++seq),
  updatedAt: new Date(),
  updatedById: null,
  ...over,
});

/** Prisma-like: honours where (id, slug, status, showOnHomepage, id in/not), select of top-level and parent. */
function matches(r: Row, where: Record<string, unknown> = {}) {
  for (const [k, v] of Object.entries(where)) {
    if (k === "id" && typeof v === "object" && v) {
      const o = v as { in?: string[]; not?: string };
      if (o.in && !o.in.includes(r.id)) return false;
      if (o.not && r.id === o.not) return false;
    } else if ((r as unknown as Record<string, unknown>)[k] !== v) return false;
  }
  return true;
}
function pick(r: Row, select?: Record<string, unknown>) {
  if (!select) return { ...r };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) {
    if (!v) continue;
    if (k === "parent") {
      const p = r.parentId ? rows.get(r.parentId) : undefined;
      out.parent = p ? pick(p, (v as { select: Record<string, unknown> }).select) : null;
    } else out[k] = (r as unknown as Record<string, unknown>)[k];
  }
  return out;
}
const sorted = () => [...rows.values()].sort((a, b) => a.sortOrder - b.sortOrder || +a.createdAt - +b.createdAt);

let app: FastifyInstance;

before(async () => {
  stub(db.prisma.systemSetting).findUnique = async () => null;
  // Admin tokens are re-validated against admin_users on every request (A-15).
  stub(db.prisma.adminUser).findUnique = async (args: never) => {
    const { where } = args as unknown as { where: { id: string } };
    const known = [ADMIN, MODERATOR].find((a) => a.id === where.id);
    return known ? { ...known, isActive: true, sessionsRevokedAt: null } : null;
  };
  stub(db.prisma.auditLog).create = async (args: never) => {
    const { data } = args as { data: { action: string; targetId: string } };
    audits.push({ action: data.action, targetId: data.targetId });
    return {};
  };
  const d = stub(db.prisma.destination);
  d.findMany = async (args: never) => {
    const { where, select } = (args ?? {}) as { where?: Record<string, unknown>; select?: Record<string, unknown> };
    return sorted().filter((r) => matches(r, where)).map((r) => pick(r, select));
  };
  d.findUnique = async (args: never) => {
    const { where, select } = args as { where: { id?: string; slug?: string }; select?: Record<string, unknown> };
    const r = where.id ? rows.get(where.id) : [...rows.values()].find((x) => x.slug === where.slug);
    return r ? pick(r, select) : null;
  };
  d.count = async (args: never) => sorted().filter((r) => matches(r, (args as { where?: Record<string, unknown> })?.where)).length;
  d.aggregate = async () => ({ _max: { sortOrder: Math.max(0, ...[...rows.values()].map((r) => r.sortOrder)) } });
  d.create = async (args: never) => {
    const { data, select } = args as { data: Partial<Row> & { slug: string }; select?: Record<string, unknown> };
    const row = make({ ...(data as Partial<Row>), id: `dest_${++seq}`, slug: data.slug, areaGeojson: data.areaGeojson === db.Prisma.DbNull ? null : data.areaGeojson });
    rows.set(row.id, row);
    return pick(row, select);
  };
  d.update = async (args: never) => {
    const { where, data, select } = args as { where: { id: string }; data: Partial<Row>; select?: Record<string, unknown> };
    const row = rows.get(where.id)!;
    Object.assign(row, data, { updatedAt: new Date() });
    if ((data.areaGeojson as unknown) === db.Prisma.DbNull) row.areaGeojson = null;
    return pick(row, select);
  };
  d.delete = async (args: never) => {
    rows.delete((args as { where: { id: string } }).where.id);
    return {};
  };
  // `prisma` is a lazy proxy that reads from the real client; stub $transaction there.
  void db.prisma.destination;
  stub((globalThis as unknown as { prisma: unknown }).prisma).$transaction = async (ops: never) =>
    Promise.all(ops as unknown as Promise<unknown>[]);
  stub(db.destinationGeoRepository).boatCounts = async (ids: never) =>
    new Map((ids as unknown as string[]).map((id) => [id, boatCounts.get(id) ?? 0]));
  stub(db.destinationGeoRepository).shape = async () => ({ bbox: { west: 27, south: 36.9, east: 27.6, north: 37.2 }, geojson: { type: "MultiPolygon", coordinates: [] } });
  stub(db.destinationGeoRepository).previewArea = async (input: never) =>
    (input as { radiusKm: number | null; areaGeojson: unknown }).radiusKm == null && !(input as { areaGeojson: unknown }).areaGeojson
      ? null
      : { bbox: { west: 27, south: 36.9, east: 27.6, north: 37.2 }, geojson: {}, boatCount: 3, boats: [] };
  stub(db.geoRepository).findActiveBoats = async (filter: never) => {
    geoFilters.push(filter);
    return [];
  };
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
});

after(async () => {
  await app?.close();
  await new Promise<void>((resolve) => site.close(() => resolve()));
});

beforeEach(() => {
  rows = new Map();
  audits = [];
  boatCounts = new Map();
  geoFilters = [];
  refreshes.length = 0;
  for (const r of [
    make({ id: "dest_mugla", slug: "mugla", kind: "PROVINCE", status: "PUBLISHED", sortOrder: 5, centerLat: 37.2, centerLng: 28.4, content: { tr: { name: "Muğla" } } }),
    make({ id: "dest_bodrum", slug: "bodrum", parentId: "dest_mugla", status: "PUBLISHED", sortOrder: 20, showOnHomepage: true, content: { tr: { name: "Bodrum", subtitle: "Muğla", intro: "Bodrum'un koyları." } } }),
    make({ id: "dest_gocek", slug: "gocek", parentId: "dest_mugla", status: "PUBLISHED", sortOrder: 10, showOnHomepage: true, centerLat: 36.75, centerLng: 28.94, content: { tr: { name: "Göcek" } } }),
    make({ id: "dest_datca", slug: "datca", status: "DRAFT", sortOrder: 30, showOnHomepage: true, centerLat: 36.73, centerLng: 27.69, content: { tr: { name: "Datça" } } }),
  ])
    rows.set(r.id, r);
  boatCounts.set("dest_bodrum", 4);
});

let ip = 0;
const call = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, opts: { token?: string; payload?: unknown } = {}) =>
  app.inject({
    method,
    url,
    payload: opts.payload as object | undefined,
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
    remoteAddress: `10.8.0.${++ip % 250}`,
  });

const valid = {
  slug: "kas",
  kind: "DISTRICT",
  centerLat: 36.2,
  centerLng: 29.64,
  radiusKm: 10,
  showOnHomepage: true,
  content: { tr: { name: "Kaş", subtitle: "Antalya" } },
};

const settle = () => new Promise((r) => setTimeout(r, 50));

test("only Admin and Süper Admin manage destinations", async () => {
  assert.equal((await call("GET", "/api/v1/admin/destinations")).statusCode, 401);
  const mod = await call("GET", "/api/v1/admin/destinations", { token: moderatorToken });
  assert.equal(mod.statusCode, 403);
  assert.match((mod.json() as { message: string }).message, /Admin veya Süper Admin/);
  const ok = await call("GET", "/api/v1/admin/destinations", { token: adminToken });
  assert.equal(ok.statusCode, 200);
  const items = (ok.json() as { items: Array<{ slug: string; boatCount: number; name: string }> }).items;
  assert.deepEqual(items.map((i) => i.slug), ["mugla", "gocek", "bodrum", "datca"]);
  assert.equal(items.find((i) => i.slug === "bodrum")!.boatCount, 4);
  assert.equal(items.find((i) => i.slug === "gocek")!.name, "Göcek");
});

test("creating: field errors, taken addresses, and a new one at the end of the list", async () => {
  const bad = await call("POST", "/api/v1/admin/destinations", { token: adminToken, payload: { ...valid, slug: "Kaş Koyu", radiusKm: null } });
  assert.equal(bad.statusCode, 400);
  const fields = (bad.json() as { fields: Array<{ field: string }> }).fields.map((f) => f.field);
  assert.ok(fields.includes("slug") && fields.includes("radiusKm"), JSON.stringify(fields));

  const taken = await call("POST", "/api/v1/admin/destinations", { token: adminToken, payload: { ...valid, slug: "bodrum" } });
  assert.equal(taken.statusCode, 409);
  assert.equal((taken.json() as { code: string }).code, "SLUG_TAKEN");

  const created = await call("POST", "/api/v1/admin/destinations", { token: adminToken, payload: valid });
  assert.equal(created.statusCode, 201);
  const row = [...rows.values()].find((r) => r.slug === "kas")!;
  assert.equal(row.status, "DRAFT", "new destinations start as drafts");
  assert.equal(row.sortOrder, 40);
  assert.equal(row.updatedById, ADMIN.id);
  assert.deepEqual(audits.at(-1), { action: "DESTINATION_CREATED", targetId: row.id });
});

test("a drawn area replaces the radius; a parent cannot be the destination's own child", async () => {
  const polygon = { type: "Polygon", coordinates: [[[29.6, 36.18], [29.7, 36.18], [29.7, 36.22], [29.6, 36.18]]] };
  await call("POST", "/api/v1/admin/destinations", { token: adminToken, payload: { ...valid, areaGeojson: polygon } });
  const kas = [...rows.values()].find((r) => r.slug === "kas")!;
  assert.equal(kas.radiusKm, null);
  assert.deepEqual(kas.areaGeojson, polygon);

  const loop = await call("PUT", "/api/v1/admin/destinations/dest_mugla", {
    token: adminToken,
    payload: { ...valid, slug: "mugla", kind: "PROVINCE", parentId: "dest_bodrum", content: { tr: { name: "Muğla" } } },
  });
  assert.equal(loop.statusCode, 400);
  assert.match((loop.json() as { message: string }).message, /alt destinasyonunun/);
});

test("publishing sets the first publish date once; unpublishing keeps it", async () => {
  const pub = await call("POST", "/api/v1/admin/destinations/dest_datca/publish", { token: adminToken });
  assert.equal(pub.statusCode, 200);
  const first = rows.get("dest_datca")!.publishedAt;
  assert.ok(first instanceof Date);
  await call("POST", "/api/v1/admin/destinations/dest_datca/unpublish", { token: adminToken });
  assert.equal(rows.get("dest_datca")!.status, "DRAFT");
  await call("POST", "/api/v1/admin/destinations/dest_datca/publish", { token: adminToken });
  assert.equal(rows.get("dest_datca")!.publishedAt, first);
  assert.deepEqual(audits.map((a) => a.action), ["DESTINATION_PUBLISHED", "DESTINATION_UNPUBLISHED", "DESTINATION_PUBLISHED"]);
});

test("reordering sets one order for the admin list and the homepage", async () => {
  const res = await call("POST", "/api/v1/admin/destinations/reorder", { token: adminToken, payload: { ids: ["dest_bodrum", "dest_gocek", "dest_mugla", "dest_datca"] } });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(sorted().map((r) => r.slug), ["bodrum", "gocek", "mugla", "datca"]);
  const dup = await call("POST", "/api/v1/admin/destinations/reorder", { token: adminToken, payload: { ids: ["dest_bodrum", "dest_bodrum"] } });
  assert.equal(dup.statusCode, 400);
  const ghost = await call("POST", "/api/v1/admin/destinations/reorder", { token: adminToken, payload: { ids: ["dest_bodrum", "dest_nope"] } });
  assert.equal(ghost.statusCode, 400);
});

test("the editor's live preview validates the area first", async () => {
  const ok = await call("POST", "/api/v1/admin/destinations/preview-area", { token: adminToken, payload: { centerLat: 37, centerLng: 27.4, radiusKm: 15 } });
  assert.equal(ok.statusCode, 200);
  assert.equal((ok.json() as { boatCount: number }).boatCount, 3);
  const none = await call("POST", "/api/v1/admin/destinations/preview-area", { token: adminToken, payload: { centerLat: 37, centerLng: 27.4 } });
  assert.equal(none.statusCode, 400);
});

test("a cover can only come from the destination's own upload folder", async () => {
  for (const storagePath of ["destinations/dest_gocek/x.jpg", "dest_bodrum/x.jpg", "destinations/dest_bodrum/../dest_gocek/x.jpg"]) {
    const res = await call("POST", "/api/v1/admin/destinations/dest_bodrum/cover", { token: adminToken, payload: { storagePath } });
    assert.equal(res.statusCode, 400, storagePath);
  }
});

test("preview links: valid for that destination for an hour, worthless when forged", () => {
  const now = Date.now();
  const { token } = issuePreviewToken("dest_datca", now);
  assert.equal(readPreviewToken(token, now), "dest_datca");
  assert.equal(readPreviewToken(token, now + 61 * 60 * 1000), null, "expired");
  const [payload, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ d: "dest_other", exp: now + 1000 })).toString("base64url");
  assert.equal(readPreviewToken(`${forged}.${sig}`, now), null);
  assert.equal(readPreviewToken(`${payload}.AAAA`, now), null);
  assert.equal(readPreviewToken(undefined, now), null);
});

test("public: drafts are hidden unless previewed, and a previewed draft is never indexable", async () => {
  assert.equal((await call("GET", "/api/v1/public/destinations/datca")).statusCode, 404);
  const link = await call("POST", "/api/v1/admin/destinations/dest_datca/preview-link", { token: adminToken });
  const url = (link.json() as { url: string }).url;
  assert.ok(url.startsWith(`${process.env.WEB_APP_URL}/tekne-kiralama/datca?onizleme=`), url);
  const token = decodeURIComponent(url.split("onizleme=")[1]!);
  const draft = await call("GET", `/api/v1/public/destinations/datca?preview=${encodeURIComponent(token)}`);
  assert.equal(draft.statusCode, 200);
  const body = draft.json() as { preview: boolean; indexable: boolean };
  assert.equal(body.preview, true);
  assert.equal(body.indexable, false);
  assert.equal((await call("GET", "/api/v1/public/destinations/gocek?preview=" + encodeURIComponent(token))).json().preview, false, "a token works for its own destination only");
});

test("public: a page with boats is indexable, one without is not; links to parent, children and nearby", async () => {
  const bodrum = (await call("GET", "/api/v1/public/destinations/bodrum")).json() as {
    indexable: boolean;
    texts: { title: string; seoTitle: string; intro: string };
    parent: { slug: string } | null;
    nearby: Array<{ slug: string }>;
  };
  assert.equal(bodrum.indexable, true);
  assert.equal(bodrum.texts.title, "Bodrum tekne kiralama");
  assert.equal(bodrum.texts.intro, "Bodrum'un koyları.");
  assert.deepEqual(bodrum.parent, { slug: "mugla", name: "Muğla" });
  assert.deepEqual(bodrum.nearby.map((n) => n.slug), ["gocek"], "published only, without the parent");

  const gocek = (await call("GET", "/api/v1/public/destinations/gocek")).json() as { indexable: boolean };
  assert.equal(gocek.indexable, false, "no boats yet");

  const mugla = (await call("GET", "/api/v1/public/destinations/mugla")).json() as { children: Array<{ slug: string }> };
  assert.deepEqual(mugla.children.map((c) => c.slug), ["gocek", "bodrum"]);
});

test("public: homepage lists only published homepage destinations, in the admin's order", async () => {
  const home = (await call("GET", "/api/v1/public/destinations?homepage=1")).json() as { items: Array<{ slug: string; boatCount: number }> };
  assert.deepEqual(home.items.map((i) => i.slug), ["gocek", "bodrum"], "Datça is a draft");
  assert.equal(home.items[1]!.boatCount, 4);
  const all = (await call("GET", "/api/v1/public/destinations")).json() as { items: Array<{ slug: string }> };
  assert.deepEqual(all.items.map((i) => i.slug), ["mugla", "gocek", "bodrum"]);
});

test("public boats by destination: by area, drafts only with a preview link, never with bbox", async () => {
  const res = await call("GET", "/api/v1/public/boats?destination=bodrum");
  assert.equal(res.statusCode, 200);
  assert.deepEqual(geoFilters.at(-1), { kind: "destination", destinationId: "dest_bodrum" });
  assert.equal((await call("GET", "/api/v1/public/boats?destination=datca")).statusCode, 404);
  assert.equal((await call("GET", "/api/v1/public/boats?destination=nowhere")).statusCode, 404);
  assert.equal((await call("GET", "/api/v1/public/boats?destination=bodrum&bbox=27,36,28,37")).statusCode, 400);
});

test("every visible change asks the website to refresh, with the shared secret", async () => {
  await call("POST", "/api/v1/admin/destinations/dest_datca/publish", { token: adminToken });
  await settle();
  assert.equal(refreshes.length, 1);
  assert.equal(refreshes[0]!.auth, `Bearer ${process.env.WEB_REVALIDATE_SECRET}`);
  assert.deepEqual(JSON.parse(refreshes[0]!.body), { tags: ["destinations"] });
  await call("GET", "/api/v1/admin/destinations", { token: adminToken });
  await settle();
  assert.equal(refreshes.length, 1, "reads do not refresh anything");
});
