import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asRole, createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

/**
 * The blog_posts migration against a Supabase-like Postgres: it creates the
 * table Prisma expects, can run again, keeps the Data API out and enforces
 * its two checks. The API side is tested in apps/api/test/blog.test.ts.
 */

const BLOG = "migrations/20261219150000_blog_posts/migration.sql";

type Column = { column_name: string; udt_name: string; is_nullable: string; column_default: string | null };

let db: PGlite;
let fromSchema: Column[];
let fromSchemaIndexes: string[];

const columns = async () =>
  (
    await db.query<Column>(`
      select column_name, udt_name, is_nullable, column_default
      from information_schema.columns
      where table_schema = 'public' and table_name = 'blog_posts'
      order by ordinal_position`)
  ).rows;

const indexes = async () =>
  (await db.query<{ indexname: string }>(`select indexname from pg_indexes where schemaname = 'public' and tablename = 'blog_posts' order by 1`)).rows.map(
    (r) => r.indexname
  );

/** An insert with the required columns; `more` adds column → SQL value pairs. */
const insert = (id: string, slug: string, more: Record<string, string> = {}) => {
  const cols = ["id", "slug", "title", "excerpt", "category", '"updatedAt"', ...Object.keys(more).map((c) => `"${c}"`)];
  const values = [`'${id}'`, `'${slug}'`, "'Başlık'", "'Bir özet'", "'denizcilik'", "now()", ...Object.values(more)];
  return `insert into public.blog_posts (${cols.join(", ")}) values (${values.join(", ")})`;
};

before(async () => {
  db = await createSupabaseLikeDb();
  // The sandbox builds its schema from schema.prisma, which already has blog_posts.
  // Keep that shape for comparison, then drop the table so the migration creates
  // it the way it will on the production database, where it does not exist yet.
  fromSchema = await columns();
  fromSchemaIndexes = await indexes();
  await db.exec(`drop table public.blog_posts; drop type public."BlogPostStatus";`);
  await db.exec(sqlFile(BLOG));
});

test("the migration creates exactly the table and indexes schema.prisma describes", async () => {
  assert.ok(fromSchema.length >= 19, `expected the Prisma model's columns, got ${fromSchema.length}`);
  assert.deepEqual(await columns(), fromSchema);
  assert.deepEqual(await indexes(), fromSchemaIndexes);
  assert.deepEqual(fromSchemaIndexes, [
    "blog_posts_category_status_publishedAt_idx",
    "blog_posts_pkey",
    "blog_posts_slug_key",
    "blog_posts_status_publishedAt_idx",
  ]);
});

test("the migration can run again, keeping rows and adding nothing twice", async () => {
  await db.exec(insert("post_keep", "kalici-yazi"));
  await db.exec(sqlFile(BLOG));
  await db.exec(sqlFile(BLOG));
  const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from public.blog_posts where id = 'post_keep'`);
  assert.equal(rows[0]!.n, 1);
  const checks = await db.query<{ conname: string }>(
    `select conname from pg_constraint where conrelid = 'public.blog_posts'::regclass and contype = 'c' order by 1`
  );
  assert.deepEqual(
    checks.rows.map((r) => r.conname),
    ["blog_posts_published_has_date", "blog_posts_slug_format"]
  );
  assert.deepEqual(await columns(), fromSchema);
});

test("the Data API roles get nothing: RLS on, no privileges", async () => {
  const { rows } = await db.query<{ rls: boolean }>(`select relrowsecurity as rls from pg_class where oid = 'public.blog_posts'::regclass`);
  assert.equal(rows[0]!.rls, true);
  for (const role of ["anon", "authenticated"] as const) {
    const results = await asRole(
      db,
      role,
      async () => ({
        select: await outcome(db, `select * from public.blog_posts limit 1`),
        insert: await outcome(db, insert("post_anon", "sizma-denemesi")),
        update: await outcome(db, `update public.blog_posts set title = 'x' where true`),
        delete: await outcome(db, `delete from public.blog_posts where true`),
      }),
      "6f0c9b2e-2a7e-4a59-9a8e-1f6d3c2b1a00"
    );
    assert.deepEqual(results, { select: "42501", insert: "42501", update: "42501", delete: "42501" }, role);
  }
  const grants = await db.query<{ n: number }>(
    `select count(*)::int as n from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'blog_posts' and grantee in ('anon', 'authenticated')`
  );
  assert.equal(grants.rows[0]!.n, 0);
});

test("the slug check refuses anything but a-z, 0-9 and single hyphens, up to 90 characters", async () => {
  const bad = ["Bodrum", "gocek--koylari", "-gocek", "gocek-", "gocek koylari", "göcek", "gocek_koylari", "a".repeat(91), ""];
  for (const [i, slug] of bad.entries()) {
    assert.equal(await outcome(db, insert(`post_bad_${i}`, slug)), "23514", JSON.stringify(slug));
  }
  assert.equal(await outcome(db, insert("post_ok", "gocek-te-3-gun")), "ok");
  assert.equal(await outcome(db, insert("post_long", "a".repeat(90))), "ok");
  assert.equal(await outcome(db, insert("post_dup", "gocek-te-3-gun")), "23505", "slugs are unique");
});

test("a published post needs a publish date; a draft keeps one when taken down", async () => {
  assert.equal(await outcome(db, insert("post_pub_nodate", "yayinda-tarihsiz", { status: "'PUBLISHED'" })), "23514");
  assert.equal(await outcome(db, insert("post_draft", "taslak")), "ok");
  assert.equal(await outcome(db, `update public.blog_posts set status = 'PUBLISHED' where id = 'post_draft'`), "23514");
  assert.equal(await outcome(db, `update public.blog_posts set status = 'PUBLISHED', "publishedAt" = now() where id = 'post_draft'`), "ok");
  assert.equal(await outcome(db, `update public.blog_posts set status = 'DRAFT' where id = 'post_draft'`), "ok");
  assert.equal(await outcome(db, `update public.blog_posts set "publishedAt" = null where id = 'post_draft'`), "ok", "a draft may have no date");
  assert.equal(await outcome(db, insert("post_pub", "yayinda", { status: "'PUBLISHED'", publishedAt: "now()" })), "ok");
});
