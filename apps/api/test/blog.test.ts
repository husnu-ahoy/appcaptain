import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { FastifyInstance } from "fastify";

/**
 * Blog: admin routes (roles, validation, publishing, covers and images, previews),
 * the public list and post, the missing-table fallbacks and the website refresh.
 * The database and Storage are stubbed; the table itself is tested against
 * Postgres in packages/database/test/blog-posts.test.ts.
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

// Refreshes are fire-and-forget. Track them so a test can wait until every one has
// reached the stand-in site, instead of guessing with a timer (one from the previous
// test could otherwise land in the next test's count on a busy machine).
const inFlight = new Set<Promise<unknown>>();
const realFetch = globalThis.fetch;
globalThis.fetch = ((...args: Parameters<typeof fetch>) => {
  const sent = realFetch(...args);
  inFlight.add(sent);
  void sent.catch(() => undefined).finally(() => inFlight.delete(sent));
  return sent;
}) as typeof fetch;
/** Resolves once every refresh sent so far has been answered by the stand-in site. */
const settle = async () => {
  while (inFlight.size) await Promise.allSettled([...inFlight]);
};

const db = await import("@ahoy/database");
const { signAdminToken } = await import("../src/plugins/admin-auth.ts");
const blog = await import("../src/modules/blog/blog.service.ts");
const { issuePreviewToken } = await import("../src/modules/destinations/destination.service.ts");
const { blogReadingMinutes } = await import("@ahoy/shared");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

const ADMIN = { id: "a0000000-0000-4000-8000-0000000000b1", email: "admin@example.com", role: "ADMIN" as const };
const SUPER = { id: "a0000000-0000-4000-8000-0000000000b2", email: "super@example.com", role: "SUPER_ADMIN" as const };
const MODERATOR = { id: "a0000000-0000-4000-8000-0000000000b3", email: "mod@example.com", role: "MODERATOR" as const };
const adminToken = signAdminToken(ADMIN);
const superToken = signAdminToken(SUPER);
const moderatorToken = signAdminToken(MODERATOR);

interface Row {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  coverImageUrl: string | null;
  coverImagePath: string | null;
  coverImageAlt: string | null;
  authorName: string;
  seoTitle: string | null;
  seoDescription: string | null;
  featured: boolean;
  status: "DRAFT" | "PUBLISHED";
  readingMinutes: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  updatedById: string | null;
}

let rows = new Map<string, Row>();
let audits: Array<{ action: string; targetId: string; targetType?: string }> = [];
/** Objects in the stand-in Storage bucket. */
let objects = new Set<string>();
let missingTable = false;
let seq = 0;

const prismaError = (code: string, message: string) =>
  new db.Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: "test" });
const missing = () => prismaError("P2021", "The table `public.blog_posts` does not exist in the current database.");

/** Long enough to publish (300+ characters of text). */
const LONG_BODY = `## Göcek'te ilk gün\n\n${"Sabah erkenden demir alıp koy koy dolaşıyoruz, öğlen yüzüyor, akşam limana dönüyoruz. ".repeat(6)}`;

const make = (over: Partial<Row> & Pick<Row, "id" | "slug">): Row => ({
  title: `Yazı ${over.slug}`,
  excerpt: "Koylar, rotalar ve teknede geçen günler üzerine kısa bir özet.",
  body: LONG_BODY,
  category: "rota-onerileri",
  coverImageUrl: `https://storage.example/boat-photos/blog/${over.id}/cover.jpg`,
  coverImagePath: `blog/${over.id}/cover.jpg`,
  coverImageAlt: null,
  authorName: "Ahoy Boat",
  seoTitle: null,
  seoDescription: null,
  featured: false,
  status: "DRAFT",
  readingMinutes: 1,
  publishedAt: null,
  createdAt: new Date(2026, 10, 1, 0, 0, ++seq),
  updatedAt: new Date(2026, 10, 1, 0, 0, seq),
  updatedById: null,
  ...over,
});

/** Prisma-like where: equality, { not }, { in }, and OR of case-insensitive `contains`. */
function matches(r: Row, where: Record<string, unknown> = {}): boolean {
  for (const [k, v] of Object.entries(where)) {
    if (k === "OR") {
      const any = (v as Array<Record<string, { contains: string }>>).some((cond) =>
        Object.entries(cond).every(([field, c]) =>
          String((r as unknown as Record<string, unknown>)[field] ?? "").toLowerCase().includes(c.contains.toLowerCase())
        )
      );
      if (!any) return false;
      continue;
    }
    const value = (r as unknown as Record<string, unknown>)[k];
    if (v && typeof v === "object" && !(v instanceof Date)) {
      const o = v as { not?: unknown; in?: unknown[] };
      if ("not" in o && value === o.not) return false;
      if (o.in && !o.in.includes(value)) return false;
    } else if (value !== v) return false;
  }
  return true;
}
function pick(r: Row, select?: Record<string, unknown>) {
  if (!select) return { ...r };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) if (v) out[k] = (r as unknown as Record<string, unknown>)[k];
  return out;
}
function ordered(list: Row[], orderBy: Array<Record<string, "asc" | "desc">> = []) {
  const key = (v: unknown) => (v instanceof Date ? v.getTime() : (v as string | number | null) ?? "");
  return [...list].sort((a, b) => {
    for (const o of orderBy) {
      const [field, dir] = Object.entries(o)[0]!;
      const x = key((a as unknown as Record<string, unknown>)[field]);
      const y = key((b as unknown as Record<string, unknown>)[field]);
      if (x !== y) return (x < y ? -1 : 1) * (dir === "desc" ? -1 : 1);
    }
    return 0;
  });
}
const bySlug = (slug: string) => [...rows.values()].find((r) => r.slug === slug);

let app: FastifyInstance;

before(async () => {
  stub(db.prisma.systemSetting).findUnique = async () => null;
  // Admin tokens are re-validated against admin_users on every request (A-15).
  stub(db.prisma.adminUser).findUnique = async (args: never) => {
    const { where } = args as unknown as { where: { id: string } };
    const known = [ADMIN, SUPER, MODERATOR].find((a) => a.id === where.id);
    return known ? { ...known, isActive: true, sessionsRevokedAt: null } : null;
  };
  stub(db.prisma.auditLog).create = async (args: never) => {
    const { data } = args as { data: { action: string; targetId: string; targetType?: string } };
    audits.push({ action: data.action, targetId: data.targetId, targetType: data.targetType });
    return {};
  };

  const p = stub(db.prisma.blogPost);
  const table = () => {
    if (missingTable) throw missing();
  };
  p.findMany = async (args: never) => {
    table();
    const { where, select, orderBy, take, skip } = (args ?? {}) as {
      where?: Record<string, unknown>;
      select?: Record<string, unknown>;
      orderBy?: Array<Record<string, "asc" | "desc">>;
      take?: number;
      skip?: number;
    };
    const list = ordered([...rows.values()].filter((r) => matches(r, where)), orderBy);
    return list.slice(skip ?? 0, (skip ?? 0) + (take ?? list.length)).map((r) => pick(r, select));
  };
  p.count = async (args: never) => {
    table();
    return [...rows.values()].filter((r) => matches(r, (args as { where?: Record<string, unknown> })?.where)).length;
  };
  p.findUnique = async (args: never) => {
    table();
    const { where, select } = args as { where: { id?: string; slug?: string }; select?: Record<string, unknown> };
    const r = where.id ? rows.get(where.id) : bySlug(where.slug!);
    return r ? pick(r, select) : null;
  };
  p.create = async (args: never) => {
    table();
    const { data } = args as { data: Partial<Row> & { slug: string } };
    if (bySlug(data.slug)) throw prismaError("P2002", "Unique constraint failed on the fields: (`slug`)");
    const id = `post_${++seq}`;
    const row = make({ coverImageUrl: null, coverImagePath: null, body: "", ...data, id, createdAt: new Date(), updatedAt: new Date() });
    rows.set(id, row);
    return { ...row };
  };
  p.update = async (args: never) => {
    table();
    const { where, data } = args as { where: { id: string }; data: Partial<Row> };
    const row = rows.get(where.id);
    if (!row) throw prismaError("P2025", "Record to update not found.");
    const other = data.slug ? bySlug(data.slug) : undefined;
    if (other && other.id !== row.id) throw prismaError("P2002", "Unique constraint failed on the fields: (`slug`)");
    Object.assign(row, data, { updatedAt: new Date() });
    return { ...row };
  };
  p.delete = async (args: never) => {
    table();
    const { where } = args as { where: { id: string } };
    const row = rows.get(where.id);
    if (!row) throw prismaError("P2025", "Record to delete does not exist.");
    rows.delete(where.id);
    return { ...row };
  };

  // Storage is never configured in tests: a stand-in bucket.
  blog.blogStorage.publicUrl = (path: string) => `https://storage.example/boat-photos/${path}`;
  blog.blogStorage.signUpload = async (path: string) => ({
    bucket: "boat-photos",
    path,
    token: "slot-1",
    signedUrl: `https://storage.example/upload/boat-photos/${path}`,
  });
  blog.blogStorage.list = async (folder: string, limit: number) =>
    [...objects].filter((o) => o.startsWith(folder) && !o.slice(folder.length).includes("/")).slice(0, limit);
  blog.blogStorage.remove = async (paths: string[]) => {
    for (const path of paths) objects.delete(path);
  };

  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
});

after(async () => {
  globalThis.fetch = realFetch;
  await app?.close();
  await new Promise<void>((resolve) => site.close(() => resolve()));
});

const day = (d: number) => new Date(Date.UTC(2026, 10, d, 9));

beforeEach(async () => {
  await settle();
  rows = new Map();
  audits = [];
  objects = new Set();
  missingTable = false;
  refreshes.length = 0;
  for (const r of [
    make({ id: "post_gocek", slug: "gocek-rotasi", title: "Göcek'te üç gün", status: "PUBLISHED", publishedAt: day(10), featured: true }),
    make({
      id: "post_kas",
      slug: "kas-dalis-noktalari",
      title: "Kaş'ta dalış",
      category: "su-sporlari",
      excerpt: "Kaş'ın berrak suyunda en güzel dalış noktaları ve şnorkel koyları.",
      status: "PUBLISHED",
      publishedAt: day(12),
    }),
    make({ id: "post_gulet", slug: "gulet-mi-katamaran-mi", title: "Gulet mi, katamaran mı?", category: "tekne-tipleri", status: "PUBLISHED", publishedAt: day(5) }),
    make({ id: "post_taslak", slug: "taslak-yazi", title: "Henüz taslak", status: "DRAFT" }),
  ])
    rows.set(r.id, r);
  objects = new Set(["blog/post_gocek/cover.jpg", "blog/post_gocek/a1-koy.jpg", "blog/post_kas/cover.jpg", "blog/post_taslak/cover.jpg"]);
});

let ip = 0;
const call = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, opts: { token?: string; payload?: unknown } = {}) =>
  app.inject({
    method,
    url,
    payload: opts.payload as object | undefined,
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
    remoteAddress: `10.9.0.${++ip % 250}`,
  });

const valid = {
  slug: "bodrum-koylari",
  title: "Bodrum'un en güzel koyları",
  excerpt: "Tekneyle gidilen Bodrum koyları ve demirleme önerileri.",
  body: "Kısa bir giriş.",
  category: "koylar-ve-limanlar",
  featured: false,
};

const fields = (res: { json: () => unknown }) => (res.json() as { fields: Array<{ field: string }> }).fields.map((f) => f.field);

/* ------------------------------ admin ------------------------------ */

test("only Admin and Süper Admin manage the blog", async () => {
  assert.equal((await call("GET", "/api/v1/admin/blog")).statusCode, 401);
  assert.equal((await call("POST", "/api/v1/admin/blog", { payload: valid })).statusCode, 401);
  const mod = await call("GET", "/api/v1/admin/blog", { token: moderatorToken });
  assert.equal(mod.statusCode, 403);
  assert.equal((mod.json() as { message: string }).message, "Blog yazılarını yönetmek için Admin veya Süper Admin yetkisi gerekiyor.");
  assert.equal((await call("POST", "/api/v1/admin/blog/post_taslak/publish", { token: moderatorToken })).statusCode, 403);
  assert.equal(rows.get("post_taslak")!.status, "DRAFT");
  assert.equal((await call("GET", "/api/v1/admin/blog", { token: superToken })).statusCode, 200);
});

test("admin list: newest change first, drafts included, filters and search", async () => {
  rows.get("post_taslak")!.updatedAt = new Date(2027, 0, 1);
  const all = (await call("GET", "/api/v1/admin/blog", { token: adminToken })).json() as {
    items: Array<{ slug: string; status: string; body?: string; createdAt: string }>;
  };
  assert.equal(all.items.length, 4);
  assert.equal(all.items[0]!.slug, "taslak-yazi");
  assert.equal(all.items[0]!.body, undefined, "list rows carry no body");
  assert.match(all.items[0]!.createdAt, /^\d{4}-\d{2}-\d{2}T/);

  const drafts = (await call("GET", "/api/v1/admin/blog?status=DRAFT", { token: adminToken })).json() as { items: Array<{ slug: string }> };
  assert.deepEqual(drafts.items.map((i) => i.slug), ["taslak-yazi"]);
  const sports = (await call("GET", "/api/v1/admin/blog?category=su-sporlari", { token: adminToken })).json() as { items: Array<{ slug: string }> };
  assert.deepEqual(sports.items.map((i) => i.slug), ["kas-dalis-noktalari"]);
  const bySlugText = (await call("GET", "/api/v1/admin/blog?q=%20KATAMARAN%20", { token: adminToken })).json() as { items: Array<{ slug: string }> };
  assert.deepEqual(bySlugText.items.map((i) => i.slug), ["gulet-mi-katamaran-mi"], "title/slug, trimmed, any case");

  assert.equal((await call("GET", "/api/v1/admin/blog?status=LIVE", { token: adminToken })).statusCode, 400);
  assert.equal((await call("GET", "/api/v1/admin/blog?category=yemek", { token: adminToken })).statusCode, 400);
});

test("one post for the editor, or 404", async () => {
  const res = await call("GET", "/api/v1/admin/blog/post_taslak", { token: adminToken });
  assert.equal(res.statusCode, 200);
  const post = res.json() as { body: string; coverImagePath: string; status: string };
  assert.equal(post.body, LONG_BODY);
  assert.equal(post.coverImagePath, "blog/post_taslak/cover.jpg");
  assert.equal(post.status, "DRAFT");
  const none = await call("GET", "/api/v1/admin/blog/post_nope", { token: adminToken });
  assert.equal(none.statusCode, 404);
  assert.equal((none.json() as { code: string }).code, "NOT_FOUND");
});

test("validation: reserved and malformed addresses, unknown categories", async () => {
  const reserved = await call("POST", "/api/v1/admin/blog", { token: adminToken, payload: { ...valid, slug: "kategori" } });
  assert.equal(reserved.statusCode, 400);
  assert.equal((reserved.json() as { code: string }).code, "VALIDATION_ERROR");
  assert.deepEqual(fields(reserved), ["slug"]);

  const malformed = await call("POST", "/api/v1/admin/blog", { token: adminToken, payload: { ...valid, slug: "Bodrum Koyları" } });
  assert.deepEqual(fields(malformed), ["slug"]);

  const category = await call("POST", "/api/v1/admin/blog", { token: adminToken, payload: { ...valid, category: "yemek-tarifleri" } });
  assert.equal(category.statusCode, 400);
  assert.deepEqual(fields(category), ["category"]);

  const put = await call("PUT", "/api/v1/admin/blog/post_taslak", { token: adminToken, payload: { ...valid, slug: "ara" } });
  assert.equal(put.statusCode, 400);
  assert.equal(rows.size, 4, "nothing was written");
});

test("creating: always a draft, reading time from the body, a taken address is a 409", async () => {
  const body = Array.from({ length: 600 }, (_, i) => `kelime${i}`).join(" ");
  const res = await call("POST", "/api/v1/admin/blog", {
    token: adminToken,
    payload: { ...valid, body, status: "PUBLISHED", publishedAt: "2020-01-01T00:00:00Z", readingMinutes: 99, authorName: "" },
  });
  assert.equal(res.statusCode, 201);
  const post = res.json() as { id: string; status: string; publishedAt: string | null; readingMinutes: number; authorName: string };
  assert.equal(post.status, "DRAFT");
  assert.equal(post.publishedAt, null);
  assert.equal(post.readingMinutes, 3);
  assert.equal(post.authorName, "Ahoy Boat");
  assert.equal(rows.get(post.id)!.updatedById, ADMIN.id);
  assert.deepEqual(audits.at(-1), { action: "BLOG_POST_CREATED", targetId: post.id, targetType: "BlogPost" });

  const taken = await call("POST", "/api/v1/admin/blog", { token: adminToken, payload: { ...valid, slug: "gocek-rotasi" } });
  assert.equal(taken.statusCode, 409);
  assert.equal((taken.json() as { code: string }).code, "CONFLICT");
  assert.equal((taken.json() as { message: string }).message, "Bu adres başka bir yazıda kullanılıyor");
});

test("updating: texts and reading time follow the body; status is untouched; 404 and 409", async () => {
  const body = Array.from({ length: 1000 }, () => "deniz").join(" ");
  const res = await call("PUT", "/api/v1/admin/blog/post_gocek", {
    token: adminToken,
    payload: { ...valid, slug: "gocek-rotasi", body, seoTitle: "  ", coverImageAlt: "Göcek koyu" },
  });
  assert.equal(res.statusCode, 200);
  const row = rows.get("post_gocek")!;
  assert.equal(row.readingMinutes, blogReadingMinutes(body));
  assert.equal(row.readingMinutes, 5);
  assert.equal(row.status, "PUBLISHED");
  assert.equal(row.seoTitle, null, "blank optional texts are cleared");
  assert.equal(row.coverImageAlt, "Göcek koyu");
  assert.equal(audits.at(-1)!.action, "BLOG_POST_UPDATED");

  assert.equal((await call("PUT", "/api/v1/admin/blog/post_nope", { token: adminToken, payload: valid })).statusCode, 404);
  const taken = await call("PUT", "/api/v1/admin/blog/post_taslak", { token: adminToken, payload: { ...valid, slug: "kas-dalis-noktalari" } });
  assert.equal(taken.statusCode, 409);
  assert.equal((taken.json() as { code: string }).code, "CONFLICT");
  assert.equal(rows.get("post_taslak")!.slug, "taslak-yazi");
});

test("publishing: refused with the problems while not ready; the first publish date is kept", async () => {
  const created = (await call("POST", "/api/v1/admin/blog", { token: adminToken, payload: valid })).json() as { id: string };
  const refused = await call("POST", `/api/v1/admin/blog/${created.id}/publish`, { token: adminToken });
  assert.equal(refused.statusCode, 400);
  const body = refused.json() as { code: string; message: string; problems: string[] };
  assert.equal(body.code, "NOT_READY");
  assert.deepEqual(body.problems, ["Yazı çok kısa (en az 300 karakter)", "Kapak fotoğrafı yok"]);
  assert.match(body.message, /Kapak fotoğrafı yok/);
  assert.equal(rows.get(created.id)!.status, "DRAFT");

  const pub = await call("POST", "/api/v1/admin/blog/post_taslak/publish", { token: adminToken });
  assert.equal(pub.statusCode, 200);
  const first = (pub.json() as { publishedAt: string; status: string }).publishedAt;
  assert.equal((pub.json() as { status: string }).status, "PUBLISHED");
  assert.ok(first);
  assert.ok(rows.get("post_taslak")!.publishedAt instanceof Date);

  const down = await call("POST", "/api/v1/admin/blog/post_taslak/unpublish", { token: adminToken });
  assert.equal(down.statusCode, 200);
  assert.equal((down.json() as { status: string }).status, "DRAFT");
  assert.equal((down.json() as { publishedAt: string }).publishedAt, first, "unpublishing keeps the date");

  await settle();
  const again = await call("POST", "/api/v1/admin/blog/post_taslak/publish", { token: adminToken });
  assert.equal((again.json() as { publishedAt: string }).publishedAt, first, "publishing again keeps the first date");
  assert.deepEqual(
    audits.filter((a) => a.targetId === "post_taslak").map((a) => a.action),
    ["BLOG_POST_PUBLISHED", "BLOG_POST_UNPUBLISHED", "BLOG_POST_PUBLISHED"]
  );
  assert.equal((await call("POST", "/api/v1/admin/blog/post_nope/publish", { token: adminToken })).statusCode, 404);
});

test("publish date chosen by hand: backdating drafts and published posts, never the future", async () => {
  type Post = { id: string; status: string; publishedAt: string | null };
  const save = async (id: string, extra: object) => call("PUT", `/api/v1/admin/blog/${id}`, { token: adminToken, payload: { ...valid, body: LONG_BODY, slug: rows.get(id)!.slug, ...extra } });

  const draft = (await save("post_taslak", { publishedOn: "2025-03-10" })).json() as Post;
  assert.equal(draft.status, "DRAFT");
  assert.equal(draft.publishedAt, "2025-03-10T09:00:00.000Z", "noon in Turkey");
  const pub = (await call("POST", "/api/v1/admin/blog/post_taslak/publish", { token: adminToken })).json() as Post;
  assert.equal(pub.publishedAt, draft.publishedAt, "publishing keeps the chosen date");

  assert.equal(((await save("post_taslak", { publishedOn: "2024-01-05" })).json() as Post).publishedAt, "2024-01-05T09:00:00.000Z");
  assert.equal(((await save("post_taslak", {})).json() as Post).publishedAt, "2024-01-05T09:00:00.000Z", "left out: unchanged");
  assert.equal(((await save("post_taslak", { publishedOn: null })).json() as Post).publishedAt, "2024-01-05T09:00:00.000Z", "a published post keeps a date");

  const exact = new Date("2026-04-01T05:43:21Z");
  rows.get("post_gocek")!.publishedAt = exact;
  assert.equal(((await save("post_gocek", { publishedOn: "2026-04-01" })).json() as Post).publishedAt, exact.toISOString(), "same day keeps the moment");

  assert.equal((await save("post_taslak", { publishedOn: "2999-01-01" })).statusCode, 400);
  const list = (await call("GET", "/api/v1/public/blog")).json() as { items: Post[] };
  assert.equal(list.items.at(-1)!.id, "post_taslak", "a backdated post moves down the list");

  await call("POST", "/api/v1/admin/blog/post_taslak/unpublish", { token: adminToken });
  assert.equal(((await save("post_taslak", { publishedOn: null })).json() as Post).publishedAt, null, "a draft may be cleared");
});

test("deleting removes the post and everything in its storage folder, nothing else", async () => {
  const res = await call("DELETE", "/api/v1/admin/blog/post_gocek", { token: adminToken });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { deleted: "post_gocek", slug: "gocek-rotasi" });
  assert.equal(rows.has("post_gocek"), false);
  assert.deepEqual([...objects].sort(), ["blog/post_kas/cover.jpg", "blog/post_taslak/cover.jpg"]);
  assert.deepEqual(audits.at(-1), { action: "BLOG_POST_DELETED", targetId: "post_gocek", targetType: "BlogPost" });
  assert.equal((await call("DELETE", "/api/v1/admin/blog/post_gocek", { token: adminToken })).statusCode, 404);
});

test("a failing Storage never fails the delete", async () => {
  const list = blog.blogStorage.list;
  blog.blogStorage.list = async () => {
    throw new Error("storage down");
  };
  try {
    const res = await call("DELETE", "/api/v1/admin/blog/post_kas", { token: adminToken });
    assert.equal(res.statusCode, 200);
    assert.equal(rows.has("post_kas"), false);
  } finally {
    blog.blogStorage.list = list;
  }
});

/* ------------------------------ covers and images ------------------------------ */

test("upload slots are always inside the post's own folder", async () => {
  for (const kind of ["cover", "images"]) {
    const res = await call("POST", `/api/v1/admin/blog/post_taslak/${kind}/upload-url`, { token: adminToken, payload: { fileName: "Koy Manzarası.JPG" } });
    assert.equal(res.statusCode, 200, kind);
    const slot = res.json() as { bucket: string; path: string; token: string; signedUrl: string };
    assert.match(slot.path, /^blog\/post_taslak\/[0-9a-f-]{36}-koy-manzaras/);
    assert.ok(slot.path.endsWith(".jpg"));
    assert.equal(slot.bucket, "boat-photos");
  }
  const pdf = await call("POST", "/api/v1/admin/blog/post_taslak/cover/upload-url", { token: adminToken, payload: { fileName: "rota.pdf" } });
  assert.equal(pdf.statusCode, 400);
  assert.equal((pdf.json() as { code: string }).code, "UNSUPPORTED_FILE_TYPE");
  assert.equal((await call("POST", "/api/v1/admin/blog/post_nope/cover/upload-url", { token: adminToken, payload: { fileName: "a.jpg" } })).statusCode, 404);
});

test("covers and images can only come from the post's own folder", async () => {
  const outside = [
    "blog/post_kas/x.jpg", // another post
    "destinations/post_taslak/x.jpg", // another kind of content
    "post_taslak/x.jpg",
    "blog/post_taslak/",
    "blog/post_taslak/../post_kas/x.jpg",
    "blog/post_taslak//x.jpg",
    "blog/post_taslak\\x.jpg",
    "/blog/post_taslak/x.jpg",
  ];
  for (const storagePath of outside) {
    for (const kind of ["cover", "images"]) {
      const res = await call("POST", `/api/v1/admin/blog/post_taslak/${kind}`, { token: adminToken, payload: { storagePath } });
      assert.equal(res.statusCode, 400, `${kind}: ${storagePath}`);
    }
  }
  assert.equal(rows.get("post_taslak")!.coverImagePath, "blog/post_taslak/cover.jpg", "unchanged");
  assert.equal(audits.length, 0);
});

test("a new cover replaces the old one and deletes its object; removing clears it", async () => {
  objects.add("blog/post_taslak/b2-yeni.jpg");
  const res = await call("POST", "/api/v1/admin/blog/post_taslak/cover", { token: adminToken, payload: { storagePath: "blog/post_taslak/b2-yeni.jpg" } });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { coverImageUrl: "https://storage.example/boat-photos/blog/post_taslak/b2-yeni.jpg" });
  const row = rows.get("post_taslak")!;
  assert.equal(row.coverImagePath, "blog/post_taslak/b2-yeni.jpg");
  assert.equal(objects.has("blog/post_taslak/cover.jpg"), false, "the old cover object is gone");
  assert.equal(objects.has("blog/post_taslak/b2-yeni.jpg"), true);
  assert.equal(audits.at(-1)!.action, "BLOG_POST_COVER_UPDATED");

  const removed = await call("DELETE", "/api/v1/admin/blog/post_taslak/cover", { token: adminToken });
  assert.equal(removed.statusCode, 200);
  assert.deepEqual(removed.json(), { coverImageUrl: null });
  assert.equal(row.coverImageUrl, null);
  assert.equal(row.coverImagePath, null);
  assert.equal(objects.has("blog/post_taslak/b2-yeni.jpg"), false);
  assert.equal(audits.at(-1)!.action, "BLOG_POST_COVER_REMOVED");
});

test("an old cover that the text also shows is kept", async () => {
  const row = rows.get("post_taslak")!;
  row.body = `${LONG_BODY}\n\n![Koy](${row.coverImageUrl})`;
  await call("POST", "/api/v1/admin/blog/post_taslak/cover", { token: adminToken, payload: { storagePath: "blog/post_taslak/c3.jpg" } });
  assert.equal(objects.has("blog/post_taslak/cover.jpg"), true);
});

test("an image for the text gets its public URL", async () => {
  const res = await call("POST", "/api/v1/admin/blog/post_taslak/images", { token: adminToken, payload: { storagePath: "blog/post_taslak/d4-koy.webp" } });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { url: "https://storage.example/boat-photos/blog/post_taslak/d4-koy.webp" });
  assert.equal(
    (await call("POST", "/api/v1/admin/blog/post_nope/images", { token: adminToken, payload: { storagePath: "blog/post_nope/a.jpg" } })).statusCode,
    404
  );
});

/* ------------------------------ public ------------------------------ */

type ListBody = { items: Array<{ slug: string; publishedAt: string; body?: string; status?: string }>; total: number };
const list = async (query = "") => {
  const res = await call("GET", `/api/v1/public/blog${query}`);
  assert.equal(res.statusCode, 200, `${query}: ${res.body}`);
  return res.json() as ListBody;
};

test("public list: published only, newest first, without bodies", async () => {
  const all = await list();
  assert.deepEqual(all.items.map((i) => i.slug), ["kas-dalis-noktalari", "gocek-rotasi", "gulet-mi-katamaran-mi"]);
  assert.equal(all.total, 3);
  assert.equal(all.items[0]!.publishedAt, day(12).toISOString());
  assert.equal(all.items[0]!.body, undefined);
  assert.equal(all.items[0]!.status, undefined);
});

test("public list: category, search, featured, exclude", async () => {
  assert.deepEqual((await list("?category=su-sporlari")).items.map((i) => i.slug), ["kas-dalis-noktalari"]);
  assert.deepEqual((await list("?category=denizcilik")).items, []);
  assert.deepEqual((await list("?q=%C5%9FNORKEL")).items.map((i) => i.slug), ["kas-dalis-noktalari"], "excerpt, any case");
  assert.deepEqual((await list("?q=demir%20al%C4%B1p")).total, 3, "the body is searched too");
  assert.deepEqual((await list("?q=taslak")).items, [], "drafts never show up in a search");
  assert.deepEqual((await list("?q=%20%20")).total, 3, "a blank search is no search");
  assert.deepEqual((await list("?featured=true")).items.map((i) => i.slug), ["gocek-rotasi"]);
  assert.deepEqual((await list("?exclude=gocek-rotasi&category=rota-onerileri")).items, []);
  assert.deepEqual((await list("?exclude=kas-dalis-noktalari")).items.map((i) => i.slug), ["gocek-rotasi", "gulet-mi-katamaran-mi"]);
});

test("public list: pages with limit and offset; total counts every match", async () => {
  const page1 = await list("?limit=2");
  assert.deepEqual(page1.items.map((i) => i.slug), ["kas-dalis-noktalari", "gocek-rotasi"]);
  assert.equal(page1.total, 3);
  const page2 = await list("?limit=2&offset=2");
  assert.deepEqual(page2.items.map((i) => i.slug), ["gulet-mi-katamaran-mi"]);
  assert.equal(page2.total, 3);
  assert.deepEqual((await list("?offset=10")).items, []);
  assert.equal((await list("?limit=50")).items.length, 3);
});

test("public list: unknown categories and bad numbers are 400s in the usual format", async () => {
  for (const query of ["?category=yemek", "?limit=0", "?limit=51", "?limit=abc", "?limit=2.5", "?offset=-1", "?offset=x", "?featured=maybe"]) {
    const res = await call("GET", `/api/v1/public/blog${query}`);
    assert.equal(res.statusCode, 400, query);
    const body = res.json() as { code: string; fields: Array<{ field: string }> };
    assert.equal(body.code, "VALIDATION_ERROR", query);
    assert.ok(body.fields.length > 0, query);
  }
});

test("public post: published ones, never drafts or unknown addresses", async () => {
  const res = await call("GET", "/api/v1/public/blog/gocek-rotasi");
  assert.equal(res.statusCode, 200);
  const post = res.json() as Record<string, unknown>;
  assert.equal(post.preview, false);
  assert.equal(post.body, LONG_BODY);
  assert.equal(post.publishedAt, day(10).toISOString());
  for (const hidden of ["status", "coverImagePath", "updatedById", "createdAt"]) assert.equal(post[hidden], undefined, hidden);

  // 95 characters: longer than any slug, shorter than Fastify's own 100-character parameter limit.
  for (const slug of ["taslak-yazi", "yok-boyle-bir-yazi", "Gocek-Rotasi", "x".repeat(95)]) {
    const none = await call("GET", `/api/v1/public/blog/${slug}`);
    assert.equal(none.statusCode, 404, slug);
    assert.equal((none.json() as { code: string }).code, "NOT_FOUND");
  }
});

/* ------------------------------ previews ------------------------------ */

const previewOf = async (id: string) => {
  const res = await call("POST", `/api/v1/admin/blog/${id}/preview-link`, { token: adminToken });
  assert.equal(res.statusCode, 200);
  const { url, expiresAt } = res.json() as { url: string; expiresAt: string };
  return { url, expiresAt, token: decodeURIComponent(url.split("onizleme=")[1]!) };
};

test("preview link: the website's post address with an hour-long token", async () => {
  const before = Date.now();
  const { url, expiresAt, token } = await previewOf("post_taslak");
  assert.ok(url.startsWith(`${process.env.WEB_APP_URL}/blog/taslak-yazi?onizleme=`), url);
  const ms = Date.parse(expiresAt) - before;
  assert.ok(ms > 59 * 60 * 1000 && ms <= 61 * 60 * 1000, String(ms));

  const draft = await call("GET", `/api/v1/public/blog/taslak-yazi?preview=${encodeURIComponent(token)}`);
  assert.equal(draft.statusCode, 200);
  assert.equal((draft.json() as { preview: boolean }).preview, true);
  assert.equal((await call("POST", "/api/v1/admin/blog/post_nope/preview-link", { token: adminToken })).statusCode, 404);
});

test("preview tokens: worthless when forged, expired, for another post, or from a destination", async () => {
  const now = Date.now();
  const { token } = blog.issueBlogPreviewToken("post_taslak", now);
  assert.equal(blog.readBlogPreviewToken(token, now), "post_taslak");
  assert.equal(blog.readBlogPreviewToken(token, now + 61 * 60 * 1000), null, "expired");

  const [payload, sig] = token.split(".");
  const forgedPayload = Buffer.from(JSON.stringify({ p: "post_other", exp: now + 1000 })).toString("base64url");
  assert.equal(blog.readBlogPreviewToken(`${forgedPayload}.${sig}`, now), null, "payload swapped");
  assert.equal(blog.readBlogPreviewToken(`${payload}.AAAA`, now), null, "signature made up");
  assert.equal(blog.readBlogPreviewToken(`${payload}`, now), null);
  assert.equal(blog.readBlogPreviewToken(undefined, now), null);
  assert.equal(blog.readBlogPreviewToken("x".repeat(600), now), null);

  // A destination preview token for the very same id is signed for another purpose.
  const destination = issuePreviewToken("post_taslak", now).token;
  assert.equal(blog.readBlogPreviewToken(destination, now), null);

  const view = (token: string) => call("GET", `/api/v1/public/blog/taslak-yazi?preview=${encodeURIComponent(token)}`);
  assert.equal((await view(destination)).statusCode, 404, "destination token");
  assert.equal((await view(blog.issueBlogPreviewToken("post_taslak", now - 2 * 60 * 60 * 1000).token)).statusCode, 404, "expired token");
  assert.equal((await view(blog.issueBlogPreviewToken("post_gocek").token)).statusCode, 404, "another post's token");
  assert.equal((await view(`${forgedPayload}.${sig}`)).statusCode, 404, "forged token");
  assert.equal((await view("")).statusCode, 404, "empty token");

  // A valid token on a published post only marks it as a preview.
  const published = await call("GET", `/api/v1/public/blog/gocek-rotasi?preview=${encodeURIComponent(token)}`);
  assert.equal((published.json() as { preview: boolean }).preview, false, "a token works for its own post only");
});

/* ------------------------------ missing table ------------------------------ */

test("before the migration has run: an empty public list, 404 posts, 503 in the admin", async () => {
  missingTable = true;
  assert.deepEqual(await list("?category=denizcilik&limit=5"), { items: [], total: 0 });
  const post = await call("GET", "/api/v1/public/blog/gocek-rotasi");
  assert.equal(post.statusCode, 404);
  assert.equal((post.json() as { code: string }).code, "NOT_FOUND");

  const expected = { code: "BLOG_NOT_READY", message: "Blog tablosu henüz oluşturulmadı (veritabanı migration'ı çalıştırılmalı)." };
  for (const [method, url, payload] of [
    ["GET", "/api/v1/admin/blog", undefined],
    ["GET", "/api/v1/admin/blog/post_gocek", undefined],
    ["POST", "/api/v1/admin/blog", valid],
    ["PUT", "/api/v1/admin/blog/post_gocek", valid],
    ["POST", "/api/v1/admin/blog/post_gocek/publish", undefined],
    ["DELETE", "/api/v1/admin/blog/post_gocek", undefined],
    ["POST", "/api/v1/admin/blog/post_gocek/cover/upload-url", { fileName: "a.jpg" }],
    ["POST", "/api/v1/admin/blog/post_gocek/preview-link", undefined],
  ] as const) {
    const res = await call(method, url, { token: adminToken, payload });
    assert.equal(res.statusCode, 503, `${method} ${url}`);
    const body = res.json() as { code: string; message: string };
    assert.deepEqual({ code: body.code, message: body.message }, expected, `${method} ${url}`);
  }
  await settle();
  assert.equal(refreshes.length, 0, "nothing changed, nothing to refresh");
  assert.equal(audits.length, 0);
});

/* ------------------------------ website refresh ------------------------------ */

test("every change asks the website to refresh the blog tag, with the shared value; reads do not", async () => {
  await call("POST", "/api/v1/admin/blog/post_taslak/publish", { token: adminToken });
  await settle();
  assert.equal(refreshes.length, 1);
  assert.equal(refreshes[0]!.auth, `Bearer ${SHARED_VALUE}`);
  assert.deepEqual(JSON.parse(refreshes[0]!.body), { tags: ["blog"] });

  await call("POST", "/api/v1/admin/blog", { token: adminToken, payload: valid });
  await call("PUT", "/api/v1/admin/blog/post_gocek", { token: adminToken, payload: { ...valid, slug: "gocek-rotasi" } });
  await call("POST", "/api/v1/admin/blog/post_gocek/unpublish", { token: adminToken });
  await call("POST", "/api/v1/admin/blog/post_kas/cover", { token: adminToken, payload: { storagePath: "blog/post_kas/e5.jpg" } });
  await call("DELETE", "/api/v1/admin/blog/post_kas/cover", { token: adminToken });
  await call("DELETE", "/api/v1/admin/blog/post_gulet", { token: adminToken });
  await settle();
  assert.equal(refreshes.length, 7);
  assert.ok(refreshes.every((r) => JSON.parse(r.body).tags[0] === "blog" && JSON.parse(r.body).tags.length === 1));

  refreshes.length = 0;
  await call("GET", "/api/v1/admin/blog", { token: adminToken });
  await call("GET", "/api/v1/admin/blog/post_taslak", { token: adminToken });
  await call("GET", "/api/v1/public/blog");
  await call("POST", "/api/v1/admin/blog/post_taslak/preview-link", { token: adminToken });
  await call("POST", "/api/v1/admin/blog/post_taslak/images", { token: adminToken, payload: { storagePath: "blog/post_taslak/f6.jpg" } });
  await call("POST", "/api/v1/admin/blog/post_new/publish", { token: adminToken });
  await settle();
  assert.equal(refreshes.length, 0, "reads, links, images and failed changes refresh nothing");
});
