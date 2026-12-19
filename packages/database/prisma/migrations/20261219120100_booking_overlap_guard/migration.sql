-- =====================================================================
-- Database-enforced protection against double bookings.
-- Formerly prisma/security/002_booking_overlap_guard.sql, now a migration.
--
-- The API already serialises booking creation and approval per boat with a
-- row lock (booking.repository.prisma.ts). This constraint is the second
-- layer: Postgres itself refuses a second APPROVED booking that overlaps an
-- existing one for the same boat, whatever code path writes it. Dates are
-- inclusive ('[]'), matching the API's overlap check.
--
-- If APPROVED bookings already overlap, the constraint cannot be created. This
-- migration then only warns (so `migrate deploy` does not stop) and lists how
-- many pairs collide; resolve them with the captains and re-run the ALTER below:
--
--   select a.id, b.id, a."boatId", a."startDate", a."endDate", b."startDate", b."endDate"
--   from public.bookings a join public.bookings b
--     on a."boatId" = b."boatId" and a.id < b.id
--    and a.status = 'APPROVED' and b.status = 'APPROVED'
--    and tsrange(a."startDate", a."endDate", '[]') && tsrange(b."startDate", b."endDate", '[]');
--
-- Rollback: alter table public.bookings drop constraint if exists bookings_no_overlapping_approved;
-- =====================================================================
create extension if not exists btree_gist;

do $$
declare n_overlaps int;
begin
  if exists (
    select 1 from pg_constraint where conname = 'bookings_no_overlapping_approved'
      and conrelid = 'public.bookings'::regclass
  ) then
    return;
  end if;

  select count(*) into n_overlaps
  from public.bookings a join public.bookings b
    on a."boatId" = b."boatId" and a.id < b.id
   and a.status = 'APPROVED' and b.status = 'APPROVED'
   and tsrange(a."startDate", a."endDate", '[]') && tsrange(b."startDate", b."endDate", '[]');

  if n_overlaps > 0 then
    raise warning 'bookings_no_overlapping_approved NOT created: % overlapping APPROVED booking pair(s) exist. Resolve them, then add the constraint manually.', n_overlaps;
    return;
  end if;

  alter table public.bookings
    add constraint bookings_no_overlapping_approved
    exclude using gist (
      "boatId" with =,
      tsrange("startDate", "endDate", '[]') with &&
    )
    where (status = 'APPROVED');
end $$;
