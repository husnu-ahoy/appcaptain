-- =====================================================================
-- Google Calendar invitations for approved bookings. Adds two tables;
-- nothing existing changes.
--
-- captain_calendar_settings: a captain without a row has the invitations
--   on, at the account's own address.
-- booking_calendar_events: one row per booking and recipient (CAPTAIN,
--   GUEST): what Google was told last, and when to try again.
--
-- Closed to the Supabase Data API like every table: RLS on, no policies,
-- no anon/authenticated privileges.
--
-- Bookings approved before this migration get no invitation: they are
-- written down as SKIPPED, only when the table is first created, so a
-- second run does not skip newer ones.
--
-- Idempotent: safe to re-run on a half-applied database.
-- =====================================================================

create table if not exists public.captain_calendar_settings (
  "captainId"       uuid not null,
  "enabled"         boolean not null default true,
  "email"           text,
  "emailVerifiedAt" timestamp(3),
  "createdAt"       timestamp(3) not null default current_timestamp,
  "updatedAt"       timestamp(3) not null,
  constraint "captain_calendar_settings_pkey" primary key ("captainId"),
  constraint "captain_calendar_settings_captainId_fkey"
    foreign key ("captainId") references public.profiles ("id") on delete cascade on update cascade,
  constraint "captain_calendar_settings_email_verified"
    check ("email" is null or "emailVerifiedAt" is not null)
);

do $$
begin
  if to_regclass('public.booking_calendar_events') is null then
    create table public.booking_calendar_events (
      "id"            text not null,
      "bookingId"     text not null,
      "role"          text not null,
      "status"        text not null default 'PENDING',
      "state"         text,
      "attempts"      integer not null default 0,
      "nextAttemptAt" timestamp(3),
      "startedAt"     timestamp(3),
      "syncedAt"      timestamp(3),
      "lastError"     text,
      "createdAt"     timestamp(3) not null default current_timestamp,
      "updatedAt"     timestamp(3) not null,
      constraint "booking_calendar_events_pkey" primary key ("id"),
      constraint "booking_calendar_events_bookingId_fkey"
        foreign key ("bookingId") references public.bookings ("id") on delete cascade on update cascade,
      constraint "booking_calendar_events_role_known" check ("role" in ('CAPTAIN', 'GUEST')),
      constraint "booking_calendar_events_status_known" check ("status" in ('PENDING', 'RUNNING', 'DONE', 'FAILED', 'SKIPPED')),
      constraint "booking_calendar_events_state_known" check ("state" in ('AWAITING_PAYMENT', 'CONFIRMED', 'CANCELLED'))
    );

    insert into public.booking_calendar_events ("id", "bookingId", "role", "status", "lastError", "updatedAt")
    select gen_random_uuid()::text, b."id", r.role, 'SKIPPED', 'BEFORE_LAUNCH', current_timestamp
    from public.bookings b cross join (values ('CAPTAIN'), ('GUEST')) as r(role)
    where b."status" in ('APPROVED', 'COMPLETED');
  end if;
end $$;

create unique index if not exists "booking_calendar_events_bookingId_role_key" on public.booking_calendar_events ("bookingId", "role");
create index if not exists "booking_calendar_events_status_nextAttemptAt_idx" on public.booking_calendar_events ("status", "nextAttemptAt");

alter table public.captain_calendar_settings enable row level security;
alter table public.booking_calendar_events enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.captain_calendar_settings, public.booking_calendar_events from anon, authenticated;
  end if;
end $$;
