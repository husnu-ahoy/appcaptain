import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

/**
 * GET /api/v1/public/boats/ref/:ref — the listing behind the 8-character reference
 * at the end of the website's listing address — and the published destinations a
 * listing belongs to (GET /public/boats/:id). The database is stubbed.
 */

const db = await import("@ahoy/database");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

let app: FastifyInstance;
let findFirstArgs: Array<{ where: Record<string, unknown> }> = [];
let destinationRows: Array<{ id: string; slug: string; kind: string; content: unknown; parent_slug: string | null; parent_content: unknown }> = [];

const BOATS = new Map([
  ["cmr0qlk4k0001l504uv2ebgel", { id: "cmr0qlk4k0001l504uv2ebgel", ownerId: "owner_1", status: "ACTIVE", title: "Mavi Rüya" }],
  ["cmr0draft00001l504uv2ffffa", { id: "cmr0draft00001l504uv2ffffa", ownerId: "owner_1", status: "DRAFT", title: "Taslak" }],
]);

const state = (id: string) => {
  const b = BOATS.get(id);
  return b ? { ...b, structuredRules: null, photos: [], documents: [], rejectionReason: "hidden" } : null;
};

before(async () => {
  stub(db.prisma.boat).findFirst = async (args: { where: Record<string, unknown> }) => {
    findFirstArgs.push(args);
    const suffix = ((args.where.id as { endsWith?: string } | undefined)?.endsWith ?? "").toLowerCase();
    const hit = [...BOATS.values()].find((b) => b.status === "ACTIVE" && b.id.endsWith(suffix));
    return hit ? { id: hit.id } : null;
  };
  stub(db.prisma.profile).findUnique = async () => null;
  stub(db.boatRepository).getState = async (id: never) => state(id as string);
  stub(db.destinationGeoRepository).forBoat = async () => destinationRows;
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
});

after(async () => {
  await app?.close();
});

beforeEach(() => {
  findFirstArgs = [];
  destinationRows = [];
});

test("a listing reference opens the boat whose id ends with it, case-insensitively", async () => {
  const res = await app.inject({ method: "GET", url: "/api/v1/public/boats/ref/UV2EBGEL" });
  assert.equal(res.statusCode, 200);
  const body = res.json() as { id: string; title: string; ownerId?: string; rejectionReason?: string };
  assert.equal(body.id, "cmr0qlk4k0001l504uv2ebgel");
  assert.equal(body.title, "Mavi Rüya");
  assert.equal(body.ownerId, undefined, "the public projection still applies");
  assert.equal(body.rejectionReason, undefined);
  assert.deepEqual(findFirstArgs[0]!.where, { status: "ACTIVE", id: { endsWith: "uv2ebgel" } });
});

test("references must be exactly 8 letters or digits", async () => {
  for (const bad of ["uv2ebge", "uv2ebgel9", "uv2e-gel", "%27%20or%201=1"]) {
    const res = await app.inject({ method: "GET", url: `/api/v1/public/boats/ref/${bad}` });
    assert.equal(res.statusCode, 400, bad);
  }
  assert.equal(findFirstArgs.length, 0, "nothing reaches the database");
});

test("an unknown reference, or one that only matches a draft, is 404", async () => {
  const none = await app.inject({ method: "GET", url: "/api/v1/public/boats/ref/zzzzzzzz" });
  assert.equal(none.statusCode, 404);
  const draft = await app.inject({ method: "GET", url: "/api/v1/public/boats/ref/uv2ffffa" });
  assert.equal(draft.statusCode, 404);
});

test("the boat detail lists its published destinations with their names and parents", async () => {
  destinationRows = [
    { id: "d1", slug: "bebek", kind: "NEIGHBORHOOD", content: { tr: { name: "Bebek" } }, parent_slug: "istanbul", parent_content: { tr: { name: "İstanbul" } } },
    { id: "d2", slug: "istanbul", kind: "PROVINCE", content: { tr: { name: "İstanbul" } }, parent_slug: null, parent_content: null },
  ];
  const res = await app.inject({ method: "GET", url: "/api/v1/public/boats/cmr0qlk4k0001l504uv2ebgel" });
  assert.equal(res.statusCode, 200);
  const body = res.json() as { destinations: unknown };
  assert.deepEqual(body.destinations, [
    { slug: "bebek", kind: "NEIGHBORHOOD", name: "Bebek", parent: { slug: "istanbul", name: "İstanbul" } },
    { slug: "istanbul", kind: "PROVINCE", name: "İstanbul", parent: null },
  ]);
});

test("a failing destination lookup leaves the listing readable with no destinations", async () => {
  stub(db.destinationGeoRepository).forBoat = async () => {
    throw new Error("postgis down");
  };
  try {
    const res = await app.inject({ method: "GET", url: "/api/v1/public/boats/cmr0qlk4k0001l504uv2ebgel" });
    assert.equal(res.statusCode, 200);
    assert.deepEqual((res.json() as { destinations: unknown }).destinations, []);
  } finally {
    stub(db.destinationGeoRepository).forBoat = async () => destinationRows;
  }
});
