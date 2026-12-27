-- =====================================================================
-- What the captain phone app needs. Adds one column and six tables;
-- nothing existing changes.
--
-- profiles.deletedAt: the captain closed the account in the app. It cannot be
--   signed in to any more; the row itself stays, because bookings and payments
--   hang on it and have to be kept.
-- account_deletions: when a closed account is anonymised, and whether Apple has
--   been told to forget the sign-in.
-- captain_identities: which Google/Apple sign-in belongs to which captain.
-- push_devices, push_settings: phones that get notifications, and which kinds.
--   A captain without a settings row gets all of them.
-- conversation_blocks, conversation_reports: blocking and reporting in the chat
--   between a guest and a captain. A block covers the pair, not one chat.
--
-- Closed to the Supabase Data API like every table: RLS on, no policies,
-- no anon/authenticated privileges.
--
-- Run it before the API that reads "deletedAt" is deployed: signing in reads
-- whole profile rows.
--
-- Idempotent: safe to re-run on a half-applied database.
-- =====================================================================

alter table public.profiles add column if not exists "deletedAt" timestamp(3);

create table if not exists public.account_deletions (
  "profileId"         uuid not null,
  "requestedAt"       timestamp(3) not null default current_timestamp,
  "purgeAt"           timestamp(3) not null,
  "purgedAt"          timestamp(3),
  "appleStatus"       text not null default 'NONE',
  "appleRefreshToken" text,
  "appleAttempts"     integer not null default 0,
  constraint "account_deletions_pkey" primary key ("profileId"),
  constraint "account_deletions_profileId_fkey"
    foreign key ("profileId") references public.profiles ("id") on delete cascade on update cascade,
  constraint "account_deletions_appleStatus_known" check ("appleStatus" in ('NONE', 'PENDING', 'DONE', 'FAILED'))
);

create table if not exists public.captain_identities (
  "profileId"   uuid not null,
  "provider"    text not null,
  "authUserId"  uuid not null,
  "createdHere" boolean not null default false,
  "createdAt"   timestamp(3) not null default current_timestamp,
  constraint "captain_identities_pkey" primary key ("profileId", "provider"),
  constraint "captain_identities_profileId_fkey"
    foreign key ("profileId") references public.profiles ("id") on delete cascade on update cascade,
  constraint "captain_identities_provider_known" check ("provider" in ('GOOGLE', 'APPLE'))
);

create table if not exists public.push_devices (
  "token"      text not null,
  "captainId"  uuid not null,
  "platform"   text not null,
  "lastSeenAt" timestamp(3) not null default current_timestamp,
  "createdAt"  timestamp(3) not null default current_timestamp,
  constraint "push_devices_pkey" primary key ("token"),
  constraint "push_devices_captainId_fkey"
    foreign key ("captainId") references public.profiles ("id") on delete cascade on update cascade,
  constraint "push_devices_platform_known" check ("platform" in ('ios', 'android'))
);

create table if not exists public.push_settings (
  "captainId" uuid not null,
  "bookings"  boolean not null default true,
  "messages"  boolean not null default true,
  "listings"  boolean not null default true,
  "updatedAt" timestamp(3) not null,
  constraint "push_settings_pkey" primary key ("captainId"),
  constraint "push_settings_captainId_fkey"
    foreign key ("captainId") references public.profiles ("id") on delete cascade on update cascade
);

create table if not exists public.conversation_blocks (
  "captainId"  uuid not null,
  "guestEmail" text not null,
  "blockedBy"  text not null,
  "createdAt"  timestamp(3) not null default current_timestamp,
  constraint "conversation_blocks_pkey" primary key ("captainId", "guestEmail", "blockedBy"),
  constraint "conversation_blocks_captainId_fkey"
    foreign key ("captainId") references public.profiles ("id") on delete cascade on update cascade,
  constraint "conversation_blocks_guestEmail_lower" check ("guestEmail" = lower("guestEmail")),
  constraint "conversation_blocks_blockedBy_known" check ("blockedBy" in ('CAPTAIN', 'GUEST'))
);

create table if not exists public.conversation_reports (
  "id"             text not null,
  "conversationId" text,
  "captainId"      uuid not null,
  "guestEmail"     text not null,
  "guestName"      text not null,
  "reportedBy"     text not null,
  "reason"         text not null,
  "messages"       jsonb not null,
  "status"         text not null default 'NEW',
  "reviewedById"   text,
  "reviewedAt"     timestamp(3),
  "createdAt"      timestamp(3) not null default current_timestamp,
  constraint "conversation_reports_pkey" primary key ("id"),
  constraint "conversation_reports_conversationId_fkey"
    foreign key ("conversationId") references public.guest_conversations ("id") on delete set null on update cascade,
  constraint "conversation_reports_captainId_fkey"
    foreign key ("captainId") references public.profiles ("id") on delete cascade on update cascade,
  constraint "conversation_reports_reportedBy_known" check ("reportedBy" in ('CAPTAIN', 'GUEST')),
  constraint "conversation_reports_reason_known" check ("reason" in ('SPAM', 'HARASSMENT', 'OFFENSIVE', 'FRAUD', 'OTHER')),
  constraint "conversation_reports_status_known" check ("status" in ('NEW', 'REVIEWED'))
);

create index if not exists "account_deletions_purgedAt_purgeAt_idx" on public.account_deletions ("purgedAt", "purgeAt");
create index if not exists "push_devices_captainId_idx" on public.push_devices ("captainId");
create index if not exists "conversation_reports_status_createdAt_idx" on public.conversation_reports ("status", "createdAt");
create index if not exists "conversation_reports_conversationId_idx" on public.conversation_reports ("conversationId");
create index if not exists "conversation_reports_captainId_idx" on public.conversation_reports ("captainId");

alter table public.account_deletions enable row level security;
alter table public.captain_identities enable row level security;
alter table public.push_devices enable row level security;
alter table public.push_settings enable row level security;
alter table public.conversation_blocks enable row level security;
alter table public.conversation_reports enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.account_deletions, public.captain_identities, public.push_devices, public.push_settings,
      public.conversation_blocks, public.conversation_reports from anon, authenticated;
  end if;
end $$;
