import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

/**
 * Storage URLs and paths from the client (security audit 2026-12-19):
 *  - A-19: a pasted KYC document link must be in this project's Supabase
 *    Storage; private boat documents are opened through a signed URL route.
 *  - A-20: an experience photo path must stay inside `${captainId}/${id}/`.
 *  - A-21: an avatar URL must be a public Supabase Storage object.
 * Real routes; database calls stubbed; Supabase is not configured in tests.
 */

const db = await import("@ahoy/database");
const { uploadedFile } = await import("../src/lib/upload-check.ts");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const { isProjectStorageUrl, STORAGE_URL_MESSAGE } = await import("../src/modules/admin/kyc/storage-url.ts");
const { isAvatarUrlInProject } = await import("../src/modules/profile/services/profile.service.ts");
const experiences = await import("../src/modules/experiences/services/experience.service.ts");
const { avatarUrlSchema, profileSetupSchema, isSupabasePublicObjectUrl } = await import("@ahoy/shared");
const { HttpError } = await import("../src/lib/errors.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

const PROJECT = "https://abcdefghijklmnopqrst.supabase.co";
const OBJECT = `${PROJECT}/storage/v1/object/public/boat-photos/profiles/u1/a.jpg`;

// ── Pure checks ────────────────────────────────────────────────────────────

test("KYC: only https links into this project's Storage object path are accepted", () => {
  assert.equal(isProjectStorageUrl(`${PROJECT}/storage/v1/object/authenticated/kyc/x.pdf`, PROJECT), true);
  assert.equal(isProjectStorageUrl(`${PROJECT}/storage/v1/object/sign/kyc/x.pdf?token=abc`, PROJECT), true);
  for (const bad of [
    `${PROJECT}/storage/v1/object/public/kyc/x.pdf`, // identity papers in a public bucket
    "https://evil.example/storage/v1/object/sign/kyc/x.pdf", // foreign host
    "https://other.supabase.co/storage/v1/object/sign/kyc/x.pdf", // another tenant
    `${PROJECT}/storage/v1/bucket/kyc`, // not an object path
    `${PROJECT}/`,
    `http://abcdefghijklmnopqrst.supabase.co/storage/v1/object/sign/kyc/x.pdf`, // plain http
    "javascript:alert(1)",
    "not a url",
  ]) {
    assert.equal(isProjectStorageUrl(bad, PROJECT), false, bad);
  }
  // Without SUPABASE_URL any *.supabase.co host passes, but nothing else.
  assert.equal(isProjectStorageUrl("https://other.supabase.co/storage/v1/object/sign/kyc/x.pdf", undefined), true);
  assert.equal(isProjectStorageUrl("https://other.supabase.co.evil.example/storage/v1/object/sign/x", undefined), false);
  assert.equal(isProjectStorageUrl("https://evil.example/storage/v1/object/sign/x", undefined), false);
});

test("avatarUrl must be a public Supabase Storage object (shared schema) and in this project (API)", () => {
  assert.equal(avatarUrlSchema.safeParse(OBJECT).success, true);
  for (const bad of [
    "https://evil.example/storage/v1/object/public/a.jpg",
    `${PROJECT}/storage/v1/object/sign/boat-photos/a.jpg`, // signed, not public
    `${PROJECT}/storage/v1/object/public/`.replace("https", "http"),
    "https://x.supabase.co.evil.example/storage/v1/object/public/a.jpg",
    "data:image/png;base64,AAAA",
    "",
    `${PROJECT}:8443/storage/v1/object/public/a.jpg`, // port
    `https://user@abcdefghijklmnopqrst.supabase.co/storage/v1/object/public/a.jpg`, // userinfo
  ]) {
    assert.equal(avatarUrlSchema.safeParse(bad).success, false, bad || "(empty)");
    assert.equal(isSupabasePublicObjectUrl(bad), false, bad || "(empty)");
  }
  // Length cap (500) is the schema's job, not the host check's.
  assert.equal(avatarUrlSchema.safeParse(`${PROJECT}/storage/v1/object/public/${"a".repeat(500)}.jpg`).success, false);

  const profile = { fullName: "Ahmet Yılmaz", phone: "+905551112233", companyName: "Mavi Yat", address: "Bodrum Marina", language: "tr" };
  assert.equal(profileSetupSchema.safeParse({ ...profile, avatarUrl: OBJECT }).success, true);
  assert.equal(profileSetupSchema.safeParse({ ...profile, avatarUrl: "https://evil.example/a.jpg" }).success, false);

  // Exact project host when SUPABASE_URL is configured.
  assert.equal(isAvatarUrlInProject(OBJECT, PROJECT), true);
  assert.equal(isAvatarUrlInProject(OBJECT, "https://other.supabase.co"), false);
  assert.equal(isAvatarUrlInProject("https://other.supabase.co/storage/v1/object/public/p/a.jpg", PROJECT), false);
  assert.equal(isAvatarUrlInProject(OBJECT, undefined), true);
  assert.equal(isAvatarUrlInProject("https://evil.example/storage/v1/object/public/a.jpg", undefined), false);
});

test("experience photo path must stay inside the captain's own experience folder", async () => {
  const captainId = "cap_1";
  const expId = "exp_1";
  const seen: string[] = [];
  stub(db.experienceRepository).getOwned = async (id: never, cid: never) => {
    seen.push(`${id}:${cid}`);
    return { id, captainId: cid, status: "DRAFT", photoUrls: [], coverPhotoUrl: "" };
  };

  for (const bad of [
    "cap_2/exp_1/uuid-photo.jpg", // another captain
    "cap_1/exp_2/uuid-photo.jpg", // another experience
    "cap_10/exp_1/uuid-photo.jpg", // prefix lookalike
    "cap_1/exp_1/../exp_2/uuid.jpg",
    "cap_1/exp_1/",
    "boat_1/uuid-photo.jpg",
  ]) {
    await assert.rejects(
      experiences.registerPhoto(expId, captainId, bad),
      (err: unknown) => err instanceof HttpError && err.statusCode === 400 && err.message === "Geçersiz dosya yolu",
      bad,
    );
  }

  // A path in the right folder reaches the content check, and a real photo reaches
  // the storage step, which in tests fails only because Supabase is not configured.
  uploadedFile.readHead = async () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
  await assert.rejects(
    experiences.registerPhoto(expId, captainId, "cap_1/exp_1/uuid-photo.jpg"),
    (err: unknown) => !(err instanceof HttpError) && /Supabase is not configured/.test(String((err as Error).message)),
  );
  assert.ok(seen.length >= 7, "ownership was checked before the path");
});

// ── Routes ─────────────────────────────────────────────────────────────────

const SUPER = { id: "a0000000-0000-4000-8000-0000000000f1", email: "root@example.com", role: "SUPER_ADMIN" as const };
const ADMIN = { id: "a0000000-0000-4000-8000-0000000000f2", email: "admin@example.com", role: "ADMIN" as const };
const superToken = signAdminToken(SUPER);
const adminToken = signAdminToken(ADMIN);

let app: FastifyInstance;
let created: Array<Record<string, unknown>> = [];
let audits: Array<{ action: string; targetId?: string }> = [];
let documentQueries: Array<Record<string, unknown>> = [];

before(async () => {
  stub(db.prisma.adminUser).findUnique = async (args: never) => {
    const { where } = args as { where: { id: string } };
    const u = [SUPER, ADMIN].find((a) => a.id === where.id);
    return u ? { ...u, isActive: true, sessionsRevokedAt: null } : null;
  };
  stub(db.prisma.systemSetting).findUnique = async () => null;
  stub(db.prisma.auditLog).create = async (args: never) => {
    const { data } = args as { data: { action: string; targetId?: string } };
    audits.push({ action: data.action, targetId: data.targetId });
    return {};
  };
  stub(db.prisma.profile).findUnique = async (args: never) => {
    const { where } = args as { where: { id: string } };
    return where.id === "p1" ? { id: "p1" } : null;
  };
  stub(db.prisma.kycDocument).create = async (args: never) => {
    const { data } = args as { data: Record<string, unknown> };
    created.push(data);
    return { id: "kyc_1", type: data.type, status: "PENDING", publicUrl: data.publicUrl ?? null, notes: null, reviewedAt: null, createdAt: new Date(), updatedAt: new Date(), profile: null, reviewedBy: null };
  };
  stub(db.prisma.boatDocument).findFirst = async (args: never) => {
    const { where } = args as { where: Record<string, unknown> };
    documentQueries.push(where);
    return where.id === "d1" && where.boatId === "b1"
      ? { id: "d1", documentTypeKey: "INSURANCE", storagePath: "b1/INSURANCE/uuid-sigorta.pdf" }
      : null;
  };

  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});

after(async () => {
  await app?.close();
});

let ip = 0;
const call = (method: "GET" | "POST", url: string, opts: { token?: string; payload?: unknown } = {}) =>
  app.inject({
    method,
    url,
    payload: opts.payload as object | undefined,
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
    remoteAddress: `10.9.0.${++ip % 250}`,
  });

test("KYC route rejects a pasted link outside this project's Storage with 400", async () => {
  created = [];
  for (const publicUrl of [
    "https://evil.example/storage/v1/object/public/kyc/passport.pdf",
    "https://other.supabase.co/kyc/passport.pdf",
    "https://other.supabase.co.evil.example/storage/v1/object/public/x.pdf",
  ]) {
    const res = await call("POST", "/api/v1/admin/kyc/profiles/p1", {
      token: superToken,
      payload: { type: "PASSPORT", publicUrl },
    });
    assert.equal(res.statusCode, 400, publicUrl);
    assert.equal(res.json().message, STORAGE_URL_MESSAGE);
  }
  assert.equal(created.length, 0, "nothing was stored");
});

test("KYC route accepts a Supabase Storage object link (and no link at all)", async () => {
  created = [];
  const ok = await call("POST", "/api/v1/admin/kyc/profiles/p1", {
    token: superToken,
    payload: { type: "PASSPORT", publicUrl: "https://abcdefghijklmnopqrst.supabase.co/storage/v1/object/sign/kyc/passport.pdf" },
  });
  assert.equal(ok.statusCode, 200, ok.body);
  const none = await call("POST", "/api/v1/admin/kyc/profiles/p1", { token: superToken, payload: { type: "SELFIE" } });
  assert.equal(none.statusCode, 200, none.body);
  assert.equal(created.length, 2);
});

test("boat document URL route: admin only, document must belong to the boat", async () => {
  audits = [];
  documentQueries = [];

  const anon = await call("GET", "/api/v1/admin/boats/b1/documents/d1/url");
  assert.equal(anon.statusCode, 401);

  const otherBoat = await call("GET", "/api/v1/admin/boats/b2/documents/d1/url", { token: adminToken });
  assert.equal(otherBoat.statusCode, 404);
  assert.deepEqual(documentQueries.at(-1), { id: "d1", boatId: "b2" });

  // The right document reaches the signing step; without Supabase configured
  // in tests that step fails, but no audit row is written before a URL exists.
  const own = await call("GET", "/api/v1/admin/boats/b1/documents/d1/url", { token: adminToken });
  assert.notEqual(own.statusCode, 404);
  assert.notEqual(own.statusCode, 401);
  assert.equal(audits.some((a) => a.action === "DOCUMENT_VIEWED"), false);
});
