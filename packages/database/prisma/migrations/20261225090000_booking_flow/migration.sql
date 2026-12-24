-- =====================================================================
-- Booking flow: answer deadlines, the guest's yes to a new price, the
-- estimate the guest saw, finished tours and mutual ratings.
--
-- Run this BEFORE deploying the API that uses it. The API before it keeps
-- working: every new column is nullable and it never sees the new states.
--
-- bookings: two states (OFFERED, EXPIRED) and five columns are added.
--   Requests still waiting get 24 hours from now to be answered, instead
--   of being closed the moment the new API starts.
-- bookings_no_overlapping_approved: was day by day, so one two-hour tour
--   closed the whole day. Now an hourly tour takes only its own hours; a
--   rental by the day still takes whole days (03:00 to 03:00, as in
--   packages/shared/src/booking-time.ts).
-- booking_reviews: new, closed to the Supabase Data API like every table.
--
-- Idempotent: safe to re-run on a half-applied database.
-- =====================================================================

alter type public."BookingStatus" add value if not exists 'OFFERED' after 'PENDING';
alter type public."BookingStatus" add value if not exists 'EXPIRED' after 'COMPLETED';

alter table public.bookings
  add column if not exists "estimatedPrice" double precision,
  add column if not exists "estimateLines"  jsonb,
  add column if not exists "respondBy"      timestamp(3),
  add column if not exists "closedBy"       text,
  add column if not exists "completedAt"    timestamp(3);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bookings_closed_by_known' and conrelid = 'public.bookings'::regclass) then
    alter table public.bookings add constraint bookings_closed_by_known check ("closedBy" in ('GUEST', 'CAPTAIN', 'ADMIN'));
  end if;
end $$;

update public.bookings
set "respondBy" = (now() at time zone 'utc') + interval '24 hours'
where status = 'PENDING' and "respondBy" is null;

create table if not exists public.booking_reviews (
  "id"        text not null,
  "bookingId" text not null,
  "author"    text not null,
  "rating"    integer not null,
  "comment"   text,
  "createdAt" timestamp(3) not null default current_timestamp,
  constraint "booking_reviews_pkey" primary key ("id"),
  constraint "booking_reviews_bookingId_fkey"
    foreign key ("bookingId") references public.bookings ("id") on delete cascade on update cascade,
  constraint "booking_reviews_author_known" check ("author" in ('GUEST', 'CAPTAIN')),
  constraint "booking_reviews_rating_range" check ("rating" between 1 and 5),
  constraint "booking_reviews_comment_length" check (char_length("comment") <= 1000)
);
create unique index if not exists "booking_reviews_bookingId_author_key" on public.booking_reviews ("bookingId", "author");

alter table public.booking_reviews enable row level security;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.booking_reviews from anon, authenticated;
  end if;
end $$;

-- The time a booking takes, on the Turkish clock. An end at or before the start is the next morning.
create or replace function public.booking_window(hourly boolean, first_day timestamp, last_day timestamp, start_time text, end_time text)
returns tsrange
language sql immutable parallel safe
set search_path = ''
as $$
  select case
    when hourly and first_day = last_day
     and start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    then tsrange(
      first_day + make_interval(hours => left(start_time, 2)::int, mins => right(start_time, 2)::int),
      first_day + make_interval(days => case when end_time <= start_time then 1 else 0 end,
                                hours => left(end_time, 2)::int, mins => right(end_time, 2)::int),
      '[)')
    else tsrange(first_day + interval '3 hours', last_day + interval '27 hours', '[)')
  end
$$;

do $$
declare n_overlaps int;
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'bookings_no_overlapping_approved' and conrelid = 'public.bookings'::regclass
      and pg_get_constraintdef(oid) like '%booking_window%'
  ) then
    return;
  end if;

  select count(*) into n_overlaps
  from public.bookings a join public.bookings b
    on a."boatId" = b."boatId" and a.id < b.id
   and a.status = 'APPROVED' and b.status = 'APPROVED'
   and public.booking_window(a."rentalType" = 'HOURLY', a."startDate", a."endDate", a."startTime", a."endTime")
    && public.booking_window(b."rentalType" = 'HOURLY', b."startDate", b."endDate", b."startTime", b."endTime");
  if n_overlaps > 0 then
    raise exception 'bookings_no_overlapping_approved: % overlapping APPROVED booking pair(s) exist; resolve them with the captains first', n_overlaps;
  end if;

  alter table public.bookings drop constraint if exists bookings_no_overlapping_approved;
  alter table public.bookings
    add constraint bookings_no_overlapping_approved
    exclude using gist (
      "boatId" with =,
      public.booking_window("rentalType" = 'HOURLY', "startDate", "endDate", "startTime", "endTime") with &&
    )
    where (status = 'APPROVED');
end $$;
