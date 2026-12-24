-- =====================================================================
-- Translations of listings (boats and experiences), one row per listing
-- and language. Adds one table; nothing existing changes. The Turkish
-- text stays where it is, a listing without a row is simply untranslated.
--
-- Like every table, it is closed to the Supabase Data API: RLS on, no
-- policies, no anon/authenticated privileges. The API reads and writes it
-- through Prisma as the table owner.
--
-- Idempotent: safe to re-run on a half-applied database.
-- =====================================================================

create table if not exists public.listing_translations (
  "id"            text not null,
  "boatId"        text,
  "experienceId"  uuid,
  "locale"        text not null,
  "status"        text not null default 'PENDING',
  "title"         text,
  "fields"        jsonb not null default '{}',
  "attempts"      integer not null default 0,
  "nextAttemptAt" timestamp(3),
  "startedAt"     timestamp(3),
  "translatedAt"  timestamp(3),
  "lastError"     text,
  "inputTokens"   integer not null default 0,
  "outputTokens"  integer not null default 0,
  "createdAt"     timestamp(3) not null default current_timestamp,
  "updatedAt"     timestamp(3) not null,
  constraint "listing_translations_pkey" primary key ("id")
);

create unique index if not exists "listing_translations_boatId_locale_key" on public.listing_translations ("boatId", "locale");
create unique index if not exists "listing_translations_experienceId_locale_key" on public.listing_translations ("experienceId", "locale");
create index if not exists "listing_translations_status_nextAttemptAt_idx" on public.listing_translations ("status", "nextAttemptAt");

do $$ begin
  alter table public.listing_translations add constraint "listing_translations_boatId_fkey"
    foreign key ("boatId") references public.boats ("id") on delete cascade on update cascade;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.listing_translations add constraint "listing_translations_experienceId_fkey"
    foreign key ("experienceId") references public.experiences ("id") on delete cascade on update cascade;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.listing_translations add constraint "listing_translations_one_listing"
    check (num_nonnulls("boatId", "experienceId") = 1);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.listing_translations add constraint "listing_translations_locale_format"
    check ("locale" ~ '^[a-z]{2}$' and "locale" <> 'tr');
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.listing_translations add constraint "listing_translations_status_known"
    check ("status" in ('PENDING', 'RUNNING', 'READY', 'FAILED'));
exception when duplicate_object then null; end $$;

alter table public.listing_translations enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.listing_translations from anon, authenticated;
  end if;
end $$;
