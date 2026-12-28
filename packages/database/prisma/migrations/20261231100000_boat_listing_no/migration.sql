-- =====================================================================
-- Short listing numbers: five digits guests can read out on the phone
-- ("İlan no: 48213") instead of the last eight characters of the id.
--
-- Adds one nullable column to boats, gives every existing boat a number and
-- lets a trigger give one to every new boat. The number never changes.
-- Numbers are drawn at random, so they do not tell how many listings exist.
-- Website addresses keep the old reference; no link changes.
--
-- Idempotent: safe to re-run; boats that have a number keep it.
-- =====================================================================

alter table public.boats add column if not exists "listingNo" integer;

create unique index if not exists "boats_listingNo_key" on public.boats ("listingNo");

create or replace function public.assign_boat_listing_no()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  candidate integer;
begin
  if new."listingNo" is not null then
    return new;
  end if;
  -- One at a time: two boats added at the same moment cannot draw the same number.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('boats.listingNo'));
  for attempt in 1..200 loop
    -- 10000–99999; six digits should those ever run out.
    candidate := case when attempt <= 100
      then 10000 + pg_catalog.floor(pg_catalog.random() * 90000)::integer
      else 100000 + pg_catalog.floor(pg_catalog.random() * 900000)::integer
    end;
    if not exists (select 1 from public.boats b where b."listingNo" = candidate) then
      new."listingNo" := candidate;
      return new;
    end if;
  end loop;
  -- A listing without a number still works; the page then shows the old reference.
  return new;
end;
$$;

revoke all on function public.assign_boat_listing_no() from public;

drop trigger if exists boats_assign_listing_no on public.boats;
create trigger boats_assign_listing_no
  before insert on public.boats
  for each row execute function public.assign_boat_listing_no();

-- Boats that are already there, one by one so that each sees the numbers given before it.
do $$
declare
  boat record;
  candidate integer;
begin
  for boat in select "id" from public.boats where "listingNo" is null order by "createdAt" loop
    loop
      candidate := 10000 + floor(random() * 90000)::integer;
      exit when not exists (select 1 from public.boats b where b."listingNo" = candidate);
    end loop;
    update public.boats set "listingNo" = candidate where "id" = boat."id";
  end loop;
end $$;
