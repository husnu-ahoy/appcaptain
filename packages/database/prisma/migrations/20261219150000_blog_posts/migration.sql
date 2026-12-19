-- =====================================================================
-- Blog posts ("Deniz Rehberi"), written in the admin panel and shown at
-- /blog/{slug}. Adds one table and one enum; nothing existing changes.
--
-- Like every table, it is closed to the Supabase Data API: RLS on, no
-- policies, no anon/authenticated privileges. The API reads and writes it
-- through Prisma as the table owner.
--
-- Idempotent: safe to re-run on a half-applied database.
-- =====================================================================

do $$ begin
  create type public."BlogPostStatus" as enum ('DRAFT', 'PUBLISHED');
exception when duplicate_object then null; end $$;

create table if not exists public.blog_posts (
  "id"             text not null,
  "slug"           text not null,
  "title"          text not null,
  "excerpt"        text not null,
  "body"           text not null default '',
  "category"       text not null,
  "coverImageUrl"  text,
  "coverImagePath" text,
  "coverImageAlt"  text,
  "authorName"     text not null default 'Ahoy Boat',
  "seoTitle"       text,
  "seoDescription" text,
  "featured"       boolean not null default false,
  "status"         public."BlogPostStatus" not null default 'DRAFT',
  "readingMinutes" integer not null default 1,
  "publishedAt"    timestamp(3),
  "createdAt"      timestamp(3) not null default current_timestamp,
  "updatedAt"      timestamp(3) not null,
  "updatedById"    text,
  constraint "blog_posts_pkey" primary key ("id")
);

create unique index if not exists "blog_posts_slug_key" on public.blog_posts ("slug");
create index if not exists "blog_posts_status_publishedAt_idx" on public.blog_posts ("status", "publishedAt" desc);
create index if not exists "blog_posts_category_status_publishedAt_idx" on public.blog_posts ("category", "status", "publishedAt" desc);

do $$ begin
  alter table public.blog_posts add constraint "blog_posts_slug_format"
    check ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length("slug") <= 90);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.blog_posts add constraint "blog_posts_published_has_date"
    check ("status" <> 'PUBLISHED' or "publishedAt" is not null);
exception when duplicate_object then null; end $$;

alter table public.blog_posts enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.blog_posts from anon, authenticated;
  end if;
end $$;
