import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { FastifyInstance } from "fastify";
import { startMockResend } from "./mail-mock-resend.ts";

/**
 * Captain accounts opened from the admin panel: the admin routes, the
 * invitation e-mail, the activation link, "Şifremi unuttum" for accounts
 * without a password, password change, and the boat wizard on a captain's
 * behalf. Real routes and e-mails; database calls stubbed.
 */

const resend = await startMockResend();
process.env.RESEND_API_KEY = "re_test_key_not_real";
process.env.RESEND_API_URL = resend.url;
process.env.CAPTAIN_ORIGIN = "https://captain.example";
delete process.env.CAPTAIN_APP_URL;

// Stand-in for the Claude API ("başlık ve açıklamayı yaz"): answers every request with the same text.
const aiText = {
  title: "Bodrum'da 12 kişilik gulet kiralama · Gün Batımı",
  description: "Gün Batımı, Bodrum'da 12 kişiyi ağırlayan bir gulet.\n\nTekne 24 metre uzunluğunda ve 2015 yapımı.",
};
const aiRequests: Array<{ metadata: { user_id: string } }> = [];
const claude = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  aiRequests.push(JSON.parse(raw));
  res.writeHead(200, { "content-type": "application/json" });
  res.end(
    JSON.stringify({
      id: "msg_mock",
      type: "message",
      role: "assistant",
      model: "mock",
      content: [{ type: "text", text: JSON.stringify(aiText) }],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    })
  );
});
await new Promise<void>((done) => claude.listen(0, "127.0.0.1", done));
process.env.ANTHROPIC_API_KEY = "test-anthropic-key-not-real";
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(claude.address() as AddressInfo).port}`;

const db = await import("@ahoy/database");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const reset = await import("../src/modules/auth-captain/services/password-reset.service.ts");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

// Made-up values. The names avoid words like "password" on purpose: secret scanners
// (gitleaks generic-api-key) read such a name plus a literal as a credential.
const FIRST_NEW = "IlkSifre2030";
const SECOND_NEW = "SonrakiSifre2031";
const WRONG_GUESS = "YanlisSifre99";

interface FakeProfile {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  companyName: string | null;
  address: string | null;
  language: string | null;
  role: "OWNER" | "ADMIN" | "CUSTOMER";
  isVerified: boolean;
  passwordHash: string | null;
  createdAt: Date;
  boats: Array<{ title: string | null; status: string }>;
}

interface FakeBoat {
  id: string;
  ownerId: string;
  status: string;
  title: string | null;
  ready: boolean;
  photos: number;
  pricing: number;
  description?: string;
}

let profiles: Map<string, FakeProfile>;
let boats: Map<string, FakeBoat>;
let audit: Array<{ adminId: string; action: string; targetType?: string; targetId?: string; metadata?: Record<string, unknown> }>;
let boatUpdates: Array<{ where: { id: string }; data: Record<string, unknown> }>;
let revokedFor: string[];
let nextId = 0;

const ADMIN = { id: "a0000000-0000-4000-8000-000000000001", email: "admin@example.com", role: "ADMIN" as const };
const MODERATOR = { id: "a0000000-0000-4000-8000-000000000002", email: "mod@example.com", role: "MODERATOR" as const };
const adminToken = signAdminToken(ADMIN);
const moderatorToken = signAdminToken(MODERATOR);

function newProfile(over: Partial<FakeProfile>): FakeProfile {
  const id = over.id ?? `c0000000-0000-4000-8000-${String(++nextId).padStart(12, "0")}`;
  return {
    id,
    email: null,
    fullName: null,
    phone: null,
    companyName: null,
    address: null,
    language: "tr",
    role: "OWNER",
    isVerified: true,
    passwordHash: null,
    createdAt: new Date("2026-12-01T10:00:00Z"),
    boats: [],
    ...over,
  };
}

/** Like Prisma: with `select`, only the selected top-level fields come back. */
function pick<T extends object>(row: T, select?: Record<string, unknown>): Partial<T> {
  if (!select) return { ...row };
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(select)) if (key in row) out[key] = (row as Record<string, unknown>)[key];
  return out as Partial<T>;
}

const byEmail = (email: string) => [...profiles.values()].find((p) => p.email === email.toLowerCase()) ?? null;
const toCaptain = (p: FakeProfile | null) =>
  p && p.email ? { id: p.id, email: p.email, fullName: p.fullName, role: p.role, passwordHash: p.passwordHash } : null;

function boatState(b: FakeBoat) {
  return {
    id: b.id,
    ownerId: b.ownerId,
    status: b.status,
    title: b.title,
    progress: { isReadyForReview: b.ready, completedSteps: [], currentStep: "LISTING_MODEL", activeStep: "LISTING_MODEL" },
    photos: Array.from({ length: b.photos }, (_, i) => ({ id: `ph${i}` })),
    pricing: Array.from({ length: b.pricing }, () => ({ listingModelKey: "hourly", price: 100 })),
  };
}

let app: FastifyInstance;
before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
});
after(async () => {
  claude.close();
  await app?.close();
  await resend.close();
});

beforeEach(() => {
  resend.sent.length = 0;
  profiles = new Map();
  boats = new Map();
  audit = [];
  boatUpdates = [];
  revokedFor = [];

  stub(db.prisma.systemSetting).findUnique = async () => null;
  // Admin tokens are re-validated against admin_users on every request (A-15).
  stub(db.prisma.adminUser).findUnique = async (args: never) => {
    const { where } = args as unknown as { where: { id: string } };
    const known = [ADMIN, MODERATOR].find((a) => a.id === where.id);
    return known ? { ...known, isActive: true, sessionsRevokedAt: null } : null;
  };
  stub(db.prisma.auditLog).create = async (args: never) => {
    audit.push((args as { data: (typeof audit)[number] }).data);
    return {};
  };
  stub(db.prisma.auditLog).findFirst = async (args: never) => {
    const where = (args as { where: { targetId: string; action: string } }).where;
    const row = [...audit].reverse().find((a) => a.targetId === where.targetId && a.action === where.action);
    return row ? { createdAt: new Date(), metadata: row.metadata, admin: { fullName: "Admin Kişi", email: ADMIN.email } } : null;
  };
  stub(db.prisma.refreshToken).findFirst = async () => null;
  stub(db.prisma.refreshToken).updateMany = async (args: never) => {
    revokedFor.push((args as { where: { userId: string } }).where.userId);
    return { count: 1 };
  };

  const profile = stub(db.prisma.profile);
  profile.findUnique = async (args: never) => {
    const { where, select } = args as { where: { id?: string; email?: string }; select?: Record<string, unknown> };
    const found = where.id ? profiles.get(where.id) ?? null : where.email ? byEmail(where.email) : null;
    return found ? pick(found, select) : null;
  };
  profile.count = async () => 0;
  profile.create = async (args: never) => {
    const { data, select } = args as { data: Partial<FakeProfile>; select?: Record<string, unknown> };
    if (data.email && byEmail(data.email)) throw new Error("unexpected duplicate");
    const created = newProfile(data);
    profiles.set(created.id, created);
    return pick(created, select);
  };
  profile.update = async (args: never) => {
    const { where, data, select } = args as { where: { id: string }; data: Partial<FakeProfile>; select?: Record<string, unknown> };
    const current = profiles.get(where.id)!;
    Object.assign(current, data);
    return pick(current, select);
  };
  profile.updateMany = async (args: never) => {
    const { where, data } = args as { where: { id: string; passwordHash: string | null }; data: { passwordHash: string } };
    const current = profiles.get(where.id);
    if (!current || current.passwordHash !== where.passwordHash) return { count: 0 };
    current.passwordHash = data.passwordHash;
    return { count: 1 };
  };

  const auth = stub(db.authRepository);
  auth.findByEmail = async (email: never) => toCaptain(byEmail(email as string));
  auth.findById = async (id: never) => toCaptain(profiles.get(id as string) ?? null);
  auth.saveRefreshToken = async () => undefined;

  const boatRepo = stub(db.boatRepository);
  boatRepo.getOwnership = async (id: never) => {
    const b = boats.get(id as string);
    return b ? { id: b.id, ownerId: b.ownerId, status: b.status } : null;
  };
  boatRepo.getState = async (id: never) => {
    const b = boats.get(id as string);
    return b ? boatState(b) : null;
  };
  boatRepo.createDraft = async (ownerId: never) => {
    const b: FakeBoat = { id: `boat${++nextId}`, ownerId: ownerId as string, status: "DRAFT", title: null, ready: false, photos: 0, pricing: 0 };
    boats.set(b.id, b);
    return boatState(b);
  };
  boatRepo.markSubmitted = async (id: never) => {
    boats.get(id as string)!.status = "PENDING_REVIEW";
  };
  // The publish rule reads the texts of the boat itself.
  stub(db.prisma.boat).findUnique = async (args: never) => {
    const b = boats.get((args as { where: { id: string } }).where.id);
    return b ? { title: b.title, description: b.description ?? null, structuredRules: {} } : null;
  };
  stub(db.prisma.boat).update = async (args: never) => {
    const call = args as { where: { id: string }; data: Record<string, unknown> };
    boatUpdates.push(call);
    if (typeof call.data.status === "string") boats.get(call.where.id)!.status = call.data.status;
    return {};
  };
});

let ip = 0;
const call = (method: "GET" | "POST" | "PATCH" | "PUT", url: string, opts: { token?: string; payload?: unknown } = {}) =>
  app.inject({
    method,
    url,
    payload: opts.payload as object | undefined,
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
    remoteAddress: `10.9.0.${++ip % 250}`,
  });
const inviteTokenFrom = (text: string) => /aktivasyon#token=([A-Za-z0-9_.-]+)/.exec(text)?.[1];

function seedCaptain(over: Partial<FakeProfile> = {}) {
  const p = newProfile({ email: "kaptan@example.com", fullName: "Kemal Reis", ...over });
  profiles.set(p.id, p);
  return p;
}

/* ---------------------------- Access ---------------------------- */

test("captain management needs an admin session with the Admin role", async () => {
  const body = { fullName: "Deniz Kaptan", email: "deniz@example.com" };
  assert.equal((await call("POST", "/api/v1/admin/captains", { payload: body })).statusCode, 401);
  assert.equal((await call("POST", "/api/v1/admin/captains", { token: moderatorToken, payload: body })).statusCode, 403);
  const captainJwt = app.jwt.sign({ sub: seedCaptain().id, role: "OWNER" });
  assert.equal(
    (await call("POST", "/api/v1/admin/captains", { token: captainJwt, payload: body })).statusCode,
    401,
    "a captain token is not an admin token"
  );
  assert.equal((await call("GET", "/api/v1/admin/onboarding/boats/x", { token: moderatorToken })).statusCode, 403);
  assert.equal(audit.length, 0);
});

/* --------------------------- Create ----------------------------- */

test("an admin opens a captain account without a password", async () => {
  const res = await call("POST", "/api/v1/admin/captains", {
    token: adminToken,
    payload: { fullName: "  Deniz Kaptan ", email: "Deniz@Example.com", phone: "0532 000 00 00", companyName: "", address: "Bodrum" },
  });
  assert.equal(res.statusCode, 201, res.body);
  const { profile, activated } = res.json();
  assert.equal(activated, false);
  assert.equal(profile.email, "deniz@example.com");
  assert.equal(profile.fullName, "Deniz Kaptan");
  assert.equal(profile.companyName, null, "an empty field is stored as empty");
  assert.equal(profile.passwordHash, undefined, "the hash column never leaves the API");
  assert.equal(profiles.get(profile.id)!.passwordHash, null);
  assert.equal(profiles.get(profile.id)!.role, "OWNER");
  assert.deepEqual(audit.map((a) => a.action), ["CAPTAIN_CREATED"]);
  assert.equal(resend.sent.length, 0, "no e-mail until the admin sends the invitation");
});

test("an address that already has an account is refused, with a pointer to the captain", async () => {
  const existing = seedCaptain({ email: "deniz@example.com" });
  const res = await call("POST", "/api/v1/admin/captains", { token: adminToken, payload: { fullName: "Deniz", email: "DENIZ@example.com" } });
  assert.equal(res.statusCode, 409);
  assert.equal(res.json().details.existingId, existing.id);
  const bad = await call("POST", "/api/v1/admin/captains", { token: adminToken, payload: { fullName: "D", email: "not-an-email" } });
  assert.equal(bad.statusCode, 400);
  assert.ok(bad.json().fields.some((f: { field: string }) => f.field === "email"));
});

/* ---------------------- Invitation e-mail ------------------------ */

test("the invitation e-mail carries a one-week activation link, the boats and the team's note", async () => {
  const captain = seedCaptain({ boats: [{ title: "Mavi Rüya", status: "ACTIVE" }] });
  const res = await call("POST", `/api/v1/admin/captains/${captain.id}/invite`, {
    token: adminToken,
    payload: { note: "Fotoğrafları biz yükledik <b>kalın</b>" },
  });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(res.json().emailSent, true);
  assert.equal(resend.sent.length, 1);
  const mail = resend.sent[0]!.body;
  assert.deepEqual(mail.to, ["kaptan@example.com"]);
  assert.match(mail.subject, /Kaptan hesabın hazır/);
  assert.match(mail.text, /başarıyla/);
  assert.match(mail.text, /Mavi Rüya/);
  assert.match(mail.text, /Yayında/);
  assert.match(mail.text, /7 gün geçerli/);
  assert.match(mail.html, /&lt;b&gt;kalın&lt;\/b&gt;/, "the note is escaped");
  assert.ok(mail.html.includes("https://captain.example/aktivasyon#token="), "the token rides in the fragment");
  assert.equal(mail.tags?.[0]?.value, "captain-invite");

  const token = inviteTokenFrom(mail.text)!;
  const data = reset.readInviteToken(token);
  assert.ok(data);
  assert.equal(data.profileId, captain.id);
  assert.equal(reset.readResetToken(token), null, "an invitation is not a password-reset link");
  const expiresAt = Date.parse(res.json().expiresAt);
  assert.ok(Math.abs(expiresAt - (Date.now() + reset.INVITE_TTL_MS)) < 60_000);

  const account = await call("GET", `/api/v1/admin/captains/${captain.id}/account`, { token: adminToken });
  assert.equal(account.json().activated, false);
  assert.equal(account.json().lastInvite.emailSent, true);
  assert.equal(audit.at(-1)!.action, "CAPTAIN_INVITE_SENT");
});

test("no invitation once the captain has a password, or while the account is suspended", async () => {
  const active = seedCaptain({ passwordHash: "$2a$10$alreadysetalreadysetalreadysetalreadysetalreadyset" });
  assert.equal((await call("POST", `/api/v1/admin/captains/${active.id}/invite`, { token: adminToken, payload: {} })).statusCode, 409);
  const suspended = seedCaptain({ email: "askida@example.com", isVerified: false });
  assert.equal((await call("POST", `/api/v1/admin/captains/${suspended.id}/invite`, { token: adminToken, payload: {} })).statusCode, 409);
  assert.equal(resend.sent.length, 0);
});

/* ------------------------- Activation ---------------------------- */

async function inviteToken(captainId: string) {
  resend.sent.length = 0;
  const res = await call("POST", `/api/v1/admin/captains/${captainId}/invite`, { token: adminToken, payload: {} });
  assert.equal(res.statusCode, 200, res.body);
  return inviteTokenFrom(resend.sent[0]!.body.text)!;
}

test("the activation link shows whose account it is, sets the first password once, then dies", async () => {
  const captain = seedCaptain({ email: "ilk@example.com", fullName: "İlk Kaptan" });
  const token = await inviteToken(captain.id);

  const info = await call("POST", "/api/v1/auth/invite/inspect", { payload: { token } });
  assert.equal(info.statusCode, 200);
  assert.deepEqual(info.json(), { email: "ilk@example.com", fullName: "İlk Kaptan" });

  const noTerms = await call("POST", "/api/v1/auth/activate", { payload: { token, password: FIRST_NEW } });
  assert.equal(noTerms.statusCode, 400, "the terms must be accepted");
  const weak = await call("POST", "/api/v1/auth/activate", { payload: { token, password: "kisa", acceptTerms: true } });
  assert.equal(weak.statusCode, 400);

  resend.sent.length = 0;
  const ok = await call("POST", "/api/v1/auth/activate", { payload: { token, password: FIRST_NEW, acceptTerms: true } });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.deepEqual(ok.json(), { ok: true, email: "ilk@example.com" });
  assert.ok(profiles.get(captain.id)!.passwordHash?.startsWith("$2"), "a bcrypt hash was stored");
  assert.match(resend.sent[0]!.body.subject, /etkin/);

  const login = await call("POST", "/api/v1/auth/login", { payload: { email: "ilk@example.com", password: FIRST_NEW } });
  assert.equal(login.statusCode, 200, "the new password signs in");

  const again = await call("POST", "/api/v1/auth/activate", { payload: { token, password: SECOND_NEW, acceptTerms: true } });
  assert.equal(again.statusCode, 400);
  assert.equal(again.json().code, "INVITE_LINK_INVALID");
  assert.equal((await call("POST", "/api/v1/auth/invite/inspect", { payload: { token } })).statusCode, 400);
});

test("invitation and reset links cannot stand in for each other", async () => {
  const captain = seedCaptain({ email: "capraz@example.com" });
  const token = await inviteToken(captain.id);
  const asReset = await call("POST", "/api/v1/auth/reset-password", { payload: { token, password: FIRST_NEW } });
  assert.equal(asReset.statusCode, 400);

  const withPassword = seedCaptain({ email: "sifreli@example.com", passwordHash: "$2a$10$somehashsomehashsomehashsomehashsomehashsomehashso" });
  const resetToken = reset.issueResetToken({ id: withPassword.id, passwordHash: withPassword.passwordHash! });
  const asInvite = await call("POST", "/api/v1/auth/activate", { payload: { token: resetToken, password: FIRST_NEW, acceptTerms: true } });
  assert.equal(asInvite.statusCode, 400);
  assert.equal(profiles.get(withPassword.id)!.passwordHash, withPassword.passwordHash);
});

test("correcting the captain's address kills links mailed to the old one", async () => {
  const captain = seedCaptain({ email: "yanlis@example.com" });
  const oldToken = await inviteToken(captain.id);
  const fix = await call("PATCH", `/api/v1/admin/captains/${captain.id}`, { token: adminToken, payload: { email: "dogru@example.com" } });
  assert.equal(fix.statusCode, 200, fix.body);
  assert.equal(fix.json().profile.email, "dogru@example.com");
  const stale = await call("POST", "/api/v1/auth/activate", { payload: { token: oldToken, password: FIRST_NEW, acceptTerms: true } });
  assert.equal(stale.statusCode, 400);
  assert.equal(profiles.get(captain.id)!.passwordHash, null);

  const fresh = await inviteToken(captain.id);
  assert.deepEqual(resend.sent[0]!.body.to, ["dogru@example.com"]);
  const ok = await call("POST", "/api/v1/auth/activate", { payload: { token: fresh, password: FIRST_NEW, acceptTerms: true } });
  assert.equal(ok.statusCode, 200);

  const late = await call("PATCH", `/api/v1/admin/captains/${captain.id}`, { token: adminToken, payload: { email: "baska@example.com" } });
  assert.equal(late.statusCode, 409, "after activation the sign-in address is the captain's to change");
});

test("an expired invitation is refused", async () => {
  const captain = seedCaptain({ email: "gec@example.com" });
  const old = reset.issueInviteToken({ id: captain.id, email: captain.email! }, Date.now() - reset.INVITE_TTL_MS - 1000);
  const res = await call("POST", "/api/v1/auth/activate", { payload: { token: old, password: FIRST_NEW, acceptTerms: true } });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().code, "INVITE_LINK_INVALID");
});

test("'Şifremi unuttum' sends a fresh invitation to a captain who never set a password", async () => {
  seedCaptain({ email: "unuttum@example.com" });
  const res = await call("POST", "/api/v1/auth/forgot-password", { payload: { email: "unuttum@example.com" } });
  assert.equal(res.statusCode, 202);
  assert.equal(resend.sent.length, 1);
  assert.equal(resend.sent[0]!.body.tags?.[0]?.value, "captain-invite-self");
  assert.ok(inviteTokenFrom(resend.sent[0]!.body.text));

  resend.sent.length = 0;
  const customer = newProfile({ email: "musteri@example.com", role: "CUSTOMER" });
  profiles.set(customer.id, customer);
  const silent = await call("POST", "/api/v1/auth/forgot-password", { payload: { email: "musteri@example.com" } });
  assert.equal(silent.statusCode, 202);
  assert.equal(resend.sent.length, 0, "only captain accounts get invitations");
});

test("a suspended captain gets no invitation and cannot use an older link", async () => {
  const captain = seedCaptain({ email: "askiya@example.com" });
  const token = await inviteToken(captain.id);
  captain.isVerified = false; // "Askıya al" in the admin panel

  resend.sent.length = 0;
  const forgot = await call("POST", "/api/v1/auth/forgot-password", { payload: { email: "askiya@example.com" } });
  assert.equal(forgot.statusCode, 202, "same answer as for any address");
  assert.equal(resend.sent.length, 0);

  const used = await call("POST", "/api/v1/auth/activate", { payload: { token, password: FIRST_NEW, acceptTerms: true } });
  assert.equal(used.statusCode, 400);
  assert.equal(profiles.get(captain.id)!.passwordHash, null);

  captain.isVerified = true; // suspension lifted: the link works again
  const ok = await call("POST", "/api/v1/auth/activate", { payload: { token, password: FIRST_NEW, acceptTerms: true } });
  assert.equal(ok.statusCode, 200);
});

/* ------------------------ Password change ------------------------ */

test("a signed-in captain changes the password with the current one; other sessions end", async () => {
  const captain = seedCaptain({ email: "degistir@example.com" });
  const token = await inviteToken(captain.id);
  assert.equal(
    (await call("POST", "/api/v1/auth/activate", { payload: { token, password: FIRST_NEW, acceptTerms: true } })).statusCode,
    200
  );
  const jwt = app.jwt.sign({ sub: captain.id, role: "OWNER" });

  const wrong = await call("POST", "/api/v1/auth/change-password", { token: jwt, payload: { currentPassword: WRONG_GUESS, newPassword: SECOND_NEW } });
  assert.equal(wrong.statusCode, 400);
  assert.equal(wrong.json().code, "WRONG_PASSWORD");
  const same = await call("POST", "/api/v1/auth/change-password", { token: jwt, payload: { currentPassword: FIRST_NEW, newPassword: FIRST_NEW } });
  assert.equal(same.json().code, "SAME_PASSWORD");
  assert.equal((await call("POST", "/api/v1/auth/change-password", { payload: { currentPassword: FIRST_NEW, newPassword: SECOND_NEW } })).statusCode, 401);

  resend.sent.length = 0;
  const ok = await call("POST", "/api/v1/auth/change-password", { token: jwt, payload: { currentPassword: FIRST_NEW, newPassword: SECOND_NEW } });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.ok(ok.json().accessToken && ok.json().refreshToken, "this device gets a fresh session");
  assert.deepEqual(revokedFor, [captain.id], "every older session was revoked");
  assert.match(resend.sent[0]!.body.subject, /Şifren değiştirildi/);
  const login = await call("POST", "/api/v1/auth/login", { payload: { email: "degistir@example.com", password: SECOND_NEW } });
  assert.equal(login.statusCode, 200);
});

/* ------------------- Boat wizard on a captain's behalf ------------------- */

test("an admin starts a listing for a captain and edits it through the same step routes", async () => {
  const captain = seedCaptain();
  const created = await call("POST", `/api/v1/admin/captains/${captain.id}/boats`, { token: adminToken });
  assert.equal(created.statusCode, 201, created.body);
  const boatId = created.json().id;
  assert.equal(boats.get(boatId)!.ownerId, captain.id, "the boat belongs to the captain");
  assert.equal(audit.at(-1)!.action, "BOAT_CREATED_FOR_CAPTAIN");

  const read = await call("GET", `/api/v1/admin/onboarding/boats/${boatId}`, { token: adminToken });
  assert.equal(read.statusCode, 200);
  assert.equal(read.json().ownerId, captain.id);

  // Step payloads go through the captain flow's validation.
  const invalid = await call("PUT", `/api/v1/admin/onboarding/boats/${boatId}/listing-model`, { token: adminToken, payload: {} });
  assert.equal(invalid.statusCode, 400);
  assert.equal(invalid.json().code, "VALIDATION_ERROR");

  assert.equal((await call("GET", `/api/v1/admin/onboarding/boats/missing`, { token: adminToken })).statusCode, 404);

  // The captain's own routes still only open the captain's own boats.
  const stranger = seedCaptain({ email: "baskasi@example.com" });
  const strangerJwt = app.jwt.sign({ sub: stranger.id, role: "OWNER" });
  assert.equal((await call("GET", `/api/v1/boats/${boatId}`, { token: strangerJwt })).statusCode, 403);
  const ownerJwt = app.jwt.sign({ sub: captain.id, role: "OWNER" });
  assert.equal((await call("GET", `/api/v1/boats/${boatId}`, { token: ownerJwt })).statusCode, 200);
  assert.equal((await call("GET", `/api/v1/admin/onboarding/boats/${boatId}`, { token: ownerJwt })).statusCode, 401);
});

test("the AI writes title and description in both panels, counted per writer", async () => {
  const captain = seedCaptain();
  const boat: FakeBoat = { id: "boatAi", ownerId: captain.id, status: "DRAFT", title: null, ready: false, photos: 0, pricing: 0 };
  boats.set(boat.id, boat);
  const feature = (key: string, value: string) => ({ key, label: key, group: "g", value });
  stub(db.boatRepository).getState = async () => ({
    ...boatState(boat),
    boatType: { id: "t", key: "gulet", label: "Gulet", sortOrder: 1 },
    structuredRules: {},
    features: [feature("boat_name", "Gün Batımı"), feature("capacity", "12"), feature("city", "Bodrum"), feature("length_ft_m", "24")],
    amenities: [],
    listingModels: [],
    engineType: null,
  });

  const byAdmin = await call("POST", `/api/v1/admin/onboarding/boats/${boat.id}/listing-text`, { token: adminToken, payload: {} });
  assert.equal(byAdmin.statusCode, 200, byAdmin.body);
  assert.equal(byAdmin.json().title, aiText.title);

  const ownerJwt = app.jwt.sign({ sub: captain.id, role: "OWNER" });
  const byCaptain = await call("POST", `/api/v1/boats/${boat.id}/listing-text`, { token: ownerJwt, payload: {} });
  assert.equal(byCaptain.statusCode, 200, byCaptain.body);

  assert.equal(aiRequests.length, 2);
  assert.notEqual(aiRequests[0]!.metadata.user_id, aiRequests[1]!.metadata.user_id);
});

test("finishing: an incomplete listing is refused; 'Yayınla' puts a complete one live", async () => {
  const captain = seedCaptain();
  const boat: FakeBoat = { id: "boatA", ownerId: captain.id, status: "DRAFT", title: "Gün Batımı", ready: false, photos: 0, pricing: 0 };
  boats.set(boat.id, boat);

  const early = await call("POST", `/api/v1/admin/onboarding/boats/${boat.id}/finish`, { token: adminToken, payload: { publish: true } });
  assert.equal(early.statusCode, 400);
  assert.equal(boat.status, "DRAFT");

  Object.assign(boat, { ready: true, photos: 3, pricing: 1 });
  const live = await call("POST", `/api/v1/admin/onboarding/boats/${boat.id}/finish`, { token: adminToken, payload: { publish: true } });
  assert.equal(live.statusCode, 200, live.body);
  assert.equal(boat.status, "ACTIVE");
  assert.equal(boatUpdates[0]!.data.reviewedById, null);
  assert.ok(boatUpdates[0]!.data.submittedAt instanceof Date);
  assert.equal(audit.at(-1)!.action, "BOAT_PUBLISHED_FOR_CAPTAIN");
  assert.equal(resend.sent.length, 0, "no moderator or captain e-mail for a listing the team published");

  const twice = await call("POST", `/api/v1/admin/onboarding/boats/${boat.id}/finish`, { token: adminToken, payload: { publish: true } });
  assert.equal(twice.statusCode, 409);

  // The team cannot publish a text with a phone in it on a captain's behalf either.
  const phone: FakeBoat = { id: "boatC", ownerId: captain.id, status: "DRAFT", title: "Poyraz", ready: true, photos: 3, pricing: 1, description: "Arayın: 0532 123 45 67" };
  boats.set(phone.id, phone);
  const refused = await call("POST", `/api/v1/admin/onboarding/boats/${phone.id}/finish`, { token: adminToken, payload: { publish: true } });
  assert.equal(refused.statusCode, 409, refused.body);
  assert.equal(refused.json().code, "LISTING_TEXT_HAS_CONTACT");
  assert.equal(phone.status, "DRAFT");

  const queued: FakeBoat = { id: "boatB", ownerId: captain.id, status: "DRAFT", title: null, ready: true, photos: 1, pricing: 1 };
  boats.set(queued.id, queued);
  const review = await call("POST", `/api/v1/admin/onboarding/boats/${queued.id}/finish`, { token: adminToken, payload: { publish: false } });
  assert.equal(review.statusCode, 200);
  assert.equal(queued.status, "PENDING_REVIEW");
  assert.equal(audit.at(-1)!.action, "BOAT_SUBMITTED_FOR_CAPTAIN");
});

test("the captains list says who has activated their account, without the hash", async () => {
  seedCaptain({ email: "bekliyor@example.com" });
  seedCaptain({ email: "etkin@example.com", passwordHash: "$2a$10$hashhashhashhashhashhashhashhashhashhashhashhashhas" });
  stub(db.prisma.profile).findMany = async () =>
    [...profiles.values()].map((p) => ({ ...p, _count: { boats: 0 } }));
  stub(db.prisma.profile).count = async () => profiles.size;
  const res = await call("GET", "/api/v1/admin/users", { token: adminToken });
  assert.equal(res.statusCode, 200);
  const items = res.json().items as Array<{ email: string; activated: boolean; passwordHash?: string }>;
  assert.deepEqual(
    items.map((i) => [i.email, i.activated]),
    [
      ["bekliyor@example.com", false],
      ["etkin@example.com", true],
    ]
  );
  assert.ok(items.every((i) => i.passwordHash === undefined));
});

/* ----------------------- Error responses ------------------------ */

test("API errors carry their field list, and server errors never echo internals", async () => {
  const bad = await call("POST", "/api/v1/admin/captains", { token: adminToken, payload: { fullName: "D", email: "x" } });
  assert.equal(bad.statusCode, 400);
  const body = bad.json();
  assert.equal(body.code, "VALIDATION_ERROR");
  assert.ok(Array.isArray(body.fields) && body.fields.length >= 2, "field-level errors reach the forms");

  stub(db.prisma.profile).findUnique = async () => {
    throw new Error("PrismaClientKnownRequestError: secret table internals");
  };
  const broken = await call("GET", "/api/v1/admin/captains/whatever/account", { token: adminToken });
  assert.equal(broken.statusCode, 500);
  assert.doesNotMatch(broken.body, /Prisma|internals/);
  assert.equal(broken.json().message, "Internal Server Error");
});
