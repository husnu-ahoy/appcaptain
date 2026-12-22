import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Prisma, prisma, type BlogPost } from "@ahoy/database";
import {
  BLOG_CACHE_TAG,
  BLOG_LIMITS,
  BLOG_SLUG_RE,
  blogDay,
  blogPublishProblems,
  blogReadingMinutes,
  blogStorageFolder,
  type BlogCategorySlug,
  type BlogListResponse,
  type BlogPostAdmin,
  type BlogPostAdminListItem,
  type BlogPostCard,
  type BlogPostInput,
  type BlogPostPublic,
  type BlogPostStatus,
  type BlogUploadSlot,
} from "@ahoy/shared";
import { env } from "../../config/env.js";
import { badRequest, HttpError, notFound } from "../../lib/errors.js";
import { webUrl } from "../../lib/mail/links.js";
import type { MailLogger } from "../../lib/mail/send.js";
import { storageFileName } from "../../lib/sanitize.js";
import { getSupabaseAdmin, PHOTOS_BUCKET, publicUrl } from "../../lib/supabase.js";
import { refreshWebsite } from "../../lib/website-refresh.js";
import { assertOwnedStoragePath } from "../boat-onboarding/storage-paths.js";

/**
 * Blog posts ("Deniz Rehberi"): written in the admin panel, shown on the website
 * at /blog/{slug}. Input checks, categories, DTOs and the publish rules live in
 * @ahoy/shared's blog.ts; the table in migration 20261219150000_blog_posts.
 */

const PREVIEW_TTL_MS = 60 * 60 * 1000;
const ADMIN_LIST_MAX = 500;
const SEARCH_MAX = 100;

const postNotFound = () => notFound("Yazı bulunamadı");
const slugTaken = () => new HttpError(409, "Bu adres başka bir yazıda kullanılıyor", "CONFLICT");
const tableMissing = () =>
  new HttpError(503, "Blog tablosu henüz oluşturulmadı (veritabanı migration'ı çalıştırılmalı).", "BLOG_NOT_READY");

const prismaCode = (err: unknown) => (err instanceof Prisma.PrismaClientKnownRequestError ? err.code : undefined);

/** P2021: the blog_posts table does not exist (the production migration has not run yet). */
const isMissingTable = (err: unknown) => prismaCode(err) === "P2021";

/** Admin calls: a missing table, a taken slug and a row deleted meanwhile become clear answers. */
async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const code = prismaCode(err);
    if (code === "P2021") throw tableMissing();
    if (code === "P2002") throw slugTaken();
    if (code === "P2025") throw postNotFound();
    throw err;
  }
}

/** Search text: trimmed and cut to 100 characters; empty means no search. */
export function searchText(raw: string | undefined): string | undefined {
  const q = raw?.trim().slice(0, SEARCH_MAX).trim();
  return q ? q : undefined;
}

const contains = (q: string) => ({ contains: q, mode: "insensitive" as const });

/* ------------------------------ mapping ------------------------------ */

const CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  category: true,
  coverImageUrl: true,
  coverImageAlt: true,
  authorName: true,
  featured: true,
  readingMinutes: true,
  publishedAt: true,
} satisfies Prisma.BlogPostSelect;

const ADMIN_LIST_SELECT = { ...CARD_SELECT, status: true, createdAt: true, updatedAt: true } satisfies Prisma.BlogPostSelect;

type CardRow = Prisma.BlogPostGetPayload<{ select: typeof CARD_SELECT }>;
type AdminListRow = Prisma.BlogPostGetPayload<{ select: typeof ADMIN_LIST_SELECT }>;
type FullRow = BlogPost;

function toCard(row: CardRow): BlogPostCard {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    // The input schema only lets known categories in.
    category: row.category as BlogCategorySlug,
    coverImageUrl: row.coverImageUrl,
    coverImageAlt: row.coverImageAlt,
    authorName: row.authorName,
    featured: row.featured,
    readingMinutes: row.readingMinutes,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
  };
}

function toAdminListItem(row: AdminListRow): BlogPostAdminListItem {
  return {
    ...toCard(row),
    status: row.status as BlogPostStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toAdmin(row: FullRow): BlogPostAdmin {
  return {
    ...toAdminListItem(row),
    body: row.body,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    coverImagePath: row.coverImagePath,
  };
}

function toPublic(row: FullRow, preview: boolean): BlogPostPublic {
  return {
    ...toCard(row),
    body: row.body,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    updatedAt: row.updatedAt.toISOString(),
    preview,
  };
}

function toData(input: BlogPostInput) {
  return {
    slug: input.slug,
    title: input.title,
    excerpt: input.excerpt,
    body: input.body,
    category: input.category,
    coverImageAlt: input.coverImageAlt ?? null,
    authorName: input.authorName,
    seoTitle: input.seoTitle ?? null,
    seoDescription: input.seoDescription ?? null,
    featured: input.featured,
    // Kept in step with the body on every save.
    readingMinutes: blogReadingMinutes(input.body),
  };
}

/**
 * The date the editor chose, as a change to publishedAt. The same day keeps the exact
 * moment (order within a day), today means now, another day is noon in Turkey.
 */
function chosenDate(day: BlogPostInput["publishedOn"], current: FullRow | null): { publishedAt?: Date | null } {
  if (day === undefined) return {};
  // A published post always has a date; clearing it only makes sense on a draft.
  if (day === null) return current?.status === "PUBLISHED" ? {} : { publishedAt: null };
  if (current?.publishedAt && blogDay(current.publishedAt) === day) return {};
  const now = new Date();
  return { publishedAt: day === blogDay(now) ? now : new Date(`${day}T12:00:00+03:00`) };
}

/* ------------------------------ admin ------------------------------ */

export interface AdminListQuery {
  status?: BlogPostStatus;
  category?: string;
  q?: string;
}

export async function listForAdmin(query: AdminListQuery): Promise<{ items: BlogPostAdminListItem[] }> {
  const q = searchText(query.q);
  const where: Prisma.BlogPostWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(q ? { OR: [{ title: contains(q) }, { excerpt: contains(q) }, { slug: contains(q) }] } : {}),
  };
  const rows = await guard(() =>
    prisma.blogPost.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: ADMIN_LIST_MAX,
      select: ADMIN_LIST_SELECT,
    })
  );
  return { items: rows.map(toAdminListItem) };
}

async function findOrThrow(id: string): Promise<FullRow> {
  const row = await guard(() => prisma.blogPost.findUnique({ where: { id } }));
  if (!row) throw postNotFound();
  return row;
}

export async function getForAdmin(id: string): Promise<BlogPostAdmin> {
  return toAdmin(await findOrThrow(id));
}

/** New posts always start as drafts; publishing is its own step with its own checks. */
export async function create(input: BlogPostInput, adminId: string): Promise<BlogPostAdmin> {
  const row = await guard(() =>
    prisma.blogPost.create({ data: { ...toData(input), ...chosenDate(input.publishedOn, null), status: "DRAFT", updatedById: adminId } })
  );
  return toAdmin(row);
}

export async function update(id: string, input: BlogPostInput, adminId: string): Promise<BlogPostAdmin> {
  const existing = await findOrThrow(id);
  const row = await guard(() =>
    prisma.blogPost.update({
      where: { id },
      data: { ...toData(input), ...chosenDate(input.publishedOn, existing), updatedById: adminId },
    })
  );
  return toAdmin(row);
}

export type PublishResult = { ok: true; post: BlogPostAdmin } | { ok: false; problems: string[] };

/** Publishes when blogPublishProblems finds nothing; a date chosen by hand or from the first publishing is kept. */
export async function publish(id: string, adminId: string): Promise<PublishResult> {
  const existing = await findOrThrow(id);
  const problems = blogPublishProblems(existing);
  if (problems.length) return { ok: false, problems };
  const row = await guard(() =>
    prisma.blogPost.update({
      where: { id },
      data: { status: "PUBLISHED", updatedById: adminId, ...(existing.publishedAt ? {} : { publishedAt: new Date() }) },
    })
  );
  return { ok: true, post: toAdmin(row) };
}

/** Back to draft; publishedAt stays, so publishing again keeps the original date. */
export async function unpublish(id: string, adminId: string): Promise<BlogPostAdmin> {
  await findOrThrow(id);
  const row = await guard(() => prisma.blogPost.update({ where: { id }, data: { status: "DRAFT", updatedById: adminId } }));
  return toAdmin(row);
}

export async function remove(id: string): Promise<{ deleted: string; slug: string }> {
  const row = await findOrThrow(id);
  await guard(() => prisma.blogPost.delete({ where: { id } }));
  await removeFolder(blogStorageFolder(id));
  return { deleted: id, slug: row.slug };
}

/* ------------------------------ images ------------------------------ */

/**
 * Supabase Storage calls in one place (boat-photos bucket), so tests can stand
 * in for Storage, which is never configured there.
 */
export const blogStorage = {
  publicUrl(path: string): string {
    return publicUrl(PHOTOS_BUCKET, path);
  },
  async signUpload(path: string): Promise<BlogUploadSlot> {
    const { data, error } = await getSupabaseAdmin().storage.from(PHOTOS_BUCKET).createSignedUploadUrl(path);
    if (error) throw badRequest(error.message);
    return { bucket: PHOTOS_BUCKET, path, token: data.token, signedUrl: data.signedUrl };
  },
  /** Up to `limit` object paths directly inside the folder. */
  async list(folder: string, limit: number): Promise<string[]> {
    const { data, error } = await getSupabaseAdmin()
      .storage.from(PHOTOS_BUCKET)
      .list(folder.replace(/\/$/, ""), { limit });
    if (error) throw error;
    return (data ?? []).filter((o) => o.id !== null).map((o) => `${folder}${o.name}`);
  },
  async remove(paths: string[]): Promise<void> {
    const { error } = await getSupabaseAdmin().storage.from(PHOTOS_BUCKET).remove(paths);
    if (error) throw error;
  },
};

const LIST_PAGE = 1000;

/** An orphaned image costs a few kilobytes; never fail the admin action for it. */
async function removeObject(path: string) {
  try {
    await blogStorage.remove([path]);
  } catch {
    // best effort
  }
}

/** Everything a deleted post uploaded (cover and inline images), best effort. */
async function removeFolder(folder: string) {
  try {
    for (let round = 0; round < 20; round++) {
      const paths = await blogStorage.list(folder, LIST_PAGE);
      if (paths.length) await blogStorage.remove(paths);
      if (paths.length < LIST_PAGE) return;
    }
  } catch {
    // best effort, as above
  }
}

async function assertExists(id: string) {
  const count = await guard(() => prisma.blogPost.count({ where: { id } }));
  if (!count) throw postNotFound();
}

/** A signed upload slot inside the post's own folder, for the cover or an image in the text. */
export async function createUploadSlot(id: string, fileName: string): Promise<BlogUploadSlot> {
  await assertExists(id);
  const path = `${blogStorageFolder(id)}${randomUUID()}-${storageFileName(fileName, "photo")}`;
  return blogStorage.signUpload(path);
}

export async function registerCover(id: string, storagePath: string, adminId: string): Promise<{ coverImageUrl: string }> {
  assertOwnedStoragePath(storagePath, blogStorageFolder(id));
  const row = await findOrThrow(id);
  const url = blogStorage.publicUrl(storagePath);
  await guard(() =>
    prisma.blogPost.update({ where: { id }, data: { coverImageUrl: url, coverImagePath: storagePath, updatedById: adminId } })
  );
  await dropOldCover(row, storagePath);
  return { coverImageUrl: url };
}

export async function removeCover(id: string, adminId: string): Promise<{ coverImageUrl: null }> {
  const row = await findOrThrow(id);
  await guard(() =>
    prisma.blogPost.update({ where: { id }, data: { coverImageUrl: null, coverImagePath: null, updatedById: adminId } })
  );
  await dropOldCover(row, null);
  return { coverImageUrl: null };
}

/** Deletes the replaced cover object, unless the text also shows that image. */
async function dropOldCover(row: FullRow, next: string | null) {
  if (!row.coverImagePath || row.coverImagePath === next) return;
  if (row.coverImageUrl && row.body.includes(row.coverImageUrl)) return;
  await removeObject(row.coverImagePath);
}

/** An image for the text: the public URL the editor writes into ![alt](url). */
export async function registerImage(id: string, storagePath: string): Promise<{ url: string }> {
  assertOwnedStoragePath(storagePath, blogStorageFolder(id));
  await assertExists(id);
  return { url: blogStorage.publicUrl(storagePath) };
}

/* -------------------------- draft previews -------------------------- */

// Its own context string, so a destination preview token never opens a post.
const previewKey = () => createHmac("sha256", env.ADMIN_JWT_SECRET).update("ahoy-blog-preview/v1").digest();

/** A token that shows one draft post on the website for an hour, without signing in there. */
export function issueBlogPreviewToken(postId: string, now = Date.now()): { token: string; expiresAt: string } {
  const exp = now + PREVIEW_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ p: postId, exp })).toString("base64url");
  const sig = createHmac("sha256", previewKey()).update(payload).digest("base64url");
  return { token: `${payload}.${sig}`, expiresAt: new Date(exp).toISOString() };
}

/** The post id a preview token was issued for, or null when it is forged or expired. */
export function readBlogPreviewToken(token: string | undefined, now = Date.now()): string | null {
  if (!token || token.length > 500) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", previewKey()).update(payload).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { p?: unknown; exp?: unknown };
    if (typeof data.p !== "string" || typeof data.exp !== "number" || data.exp < now) return null;
    return data.p;
  } catch {
    return null;
  }
}

export async function previewLink(id: string): Promise<{ url: string; expiresAt: string }> {
  const row = await findOrThrow(id);
  const { token, expiresAt } = issueBlogPreviewToken(id);
  return { url: webUrl(`/blog/${row.slug}?onizleme=${encodeURIComponent(token)}`), expiresAt };
}

/* ------------------------------ public ------------------------------ */

export interface PublicListQuery {
  category?: string;
  q?: string;
  featured?: boolean;
  exclude?: string;
  limit: number;
  offset: number;
}

/** Published posts, newest first. Before the migration has run there are simply none. */
export async function listPublished(query: PublicListQuery): Promise<BlogListResponse> {
  const q = searchText(query.q);
  const where: Prisma.BlogPostWhereInput = {
    status: "PUBLISHED",
    ...(query.category ? { category: query.category } : {}),
    ...(query.featured ? { featured: true } : {}),
    ...(query.exclude ? { slug: { not: query.exclude } } : {}),
    ...(q ? { OR: [{ title: contains(q) }, { excerpt: contains(q) }, { body: contains(q) }] } : {}),
  };
  try {
    const [rows, total] = await Promise.all([
      prisma.blogPost.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        take: query.limit,
        skip: query.offset,
        select: CARD_SELECT,
      }),
      prisma.blogPost.count({ where }),
    ]);
    return { items: rows.map(toCard), total };
  } catch (err) {
    if (isMissingTable(err)) return { items: [], total: 0 };
    throw err;
  }
}

/** One post. A draft is shown only with a valid preview token for that very post. */
export async function getPublic(slug: string, previewToken?: string): Promise<BlogPostPublic> {
  // Not a possible slug: no need to ask the database.
  if (slug.length > BLOG_LIMITS.slug || !BLOG_SLUG_RE.test(slug)) throw postNotFound();
  let row: FullRow | null;
  try {
    row = await prisma.blogPost.findUnique({ where: { slug } });
  } catch (err) {
    if (isMissingTable(err)) throw postNotFound();
    throw err;
  }
  if (!row) throw postNotFound();
  const preview = !!previewToken && readBlogPreviewToken(previewToken) === row.id;
  if (row.status !== "PUBLISHED" && !preview) throw postNotFound();
  return toPublic(row, preview);
}

/* ---------------------------- website cache ---------------------------- */

/** Asks the website to refresh its blog pages now (best effort, never awaited by the admin action). */
export function notifyWebsite(log?: MailLogger) {
  refreshWebsite([BLOG_CACHE_TAG], log);
}
