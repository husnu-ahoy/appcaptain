import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asRole, createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

/** The migration of the booking flow, on top of the old day-by-day overlap guard. */
const GUARD = sqlFile("migrations/20261219120100_booking_overlap_guard/migration.sql");
const UP = sqlFile("migrations/20261225090000_booking_flow/migration.sql");
const CAPTAIN = "00000000-0000-0000-0000-000000000001";
let db: PGlite;
let n = 0;

const book = (type: string, day: string, last: string, from: string | null, to: string | null, status = "APPROVED") => {
  const text = (v: string | null) => (v === null ? "null" : `'${v}'`);
  return outcome(
    db,
    `insert into public.bookings (id, "boatId", "captainId", "guestName", "guestEmail", "guestCount", "rentalType", "startDate", "endDate", "startTime", "endTime", status, "updatedAt")
     values ('bk_${++n}', 'boat', '${CAPTAIN}', 'G', 'g@example.com', 2, '${type}', '${day}', '${last}', ${text(from)}, ${text(to)}, '${status}', now())`
  );
};
const tour = (day: string, from: string, to: string, status?: string) => book("HOURLY", day, day, from, to, status);

before(async () => {
  db = await createSupabaseLikeDb();
  // The sandbox starts from today's schema.prisma: put back what the live database looks like before the migration.
  await db.exec(`
    drop table public.booking_reviews;
    alter table public.bookings drop column "estimatedPrice", drop column "estimateLines", drop column "respondBy", drop column "closedBy", drop column "completedAt";
    insert into public.profiles (id, email, "updatedAt") values ('${CAPTAIN}', 'cap@example.com', now());
    insert into public.boats (id, "ownerId", "updatedAt") values ('boat', '${CAPTAIN}', now());`);
  await db.exec(GUARD);
  assert.equal(await tour("2030-06-01", "10:00", "12:00"), "ok");
  assert.equal(await tour("2030-06-01", "18:00", "20:00"), "23P01", "the old rule closes the whole day");
  assert.equal(await tour("2030-06-02", "10:00", "12:00", "PENDING"), "ok");
  await db.exec(UP);
  await db.exec(UP);
});

test("two tours on one day, but never at the same hour", async () => {
  assert.equal(await tour("2030-06-01", "18:00", "20:00"), "ok");
  assert.equal(await tour("2030-06-01", "12:00", "14:00"), "ok", "touching");
  assert.equal(await tour("2030-06-01", "19:00", "21:00"), "23P01");
  assert.equal(await tour("2030-06-01", "22:00", "02:00"), "ok");
  assert.equal(await tour("2030-06-01", "23:00", "03:00"), "23P01", "past midnight");
  assert.equal(await tour("2030-06-02", "00:30", "04:00"), "23P01", "last night's tour is still out");
});

test("rentals by the day, and hourly ones without hours, still take whole days", async () => {
  assert.equal(await book("DAILY", "2030-06-01", "2030-06-01", null, null), "23P01");
  assert.equal(await book("DAILY", "2030-07-01", "2030-07-03", null, null), "ok");
  assert.equal(await book("DAILY", "2030-07-03", "2030-07-05", null, null), "23P01", "changeover day");
  assert.equal(await tour("2030-07-02", "10:00", "12:00"), "23P01");
  assert.equal(await tour("2030-07-04", "10:00", "12:00"), "ok");
  assert.equal(await book("DAILY", "2030-07-04", "2030-07-04", "20:00", "22:00"), "23P01", "hours count only for hourly rentals");
  assert.equal(await book("HOURLY", "2030-08-01", "2030-08-01", "bozuk", "12:00"), "ok");
  assert.equal(await tour("2030-08-01", "20:00", "22:00"), "23P01", "unreadable hours take the day");
});

test("waiting requests get a day to be answered; ratings are closed to the Data API", async () => {
  const { rows } = await db.query<{ id: string; left: number }>(
    `select id, extract(epoch from "respondBy" - (now() at time zone 'utc'))::float8 / 3600 as left from public.bookings where "respondBy" is not null`
  );
  assert.deepEqual(rows.map((r) => r.id), ["bk_3"], "only the request that was waiting");
  assert.ok(rows[0]!.left > 23.9 && rows[0]!.left <= 24);
  for (const role of ["anon", "authenticated"] as const) {
    assert.equal(await asRole(db, role, () => outcome(db, "select 1 from public.booking_reviews"), CAPTAIN), "42501");
  }
  const rate = (author: string, rating: number) =>
    outcome(db, `insert into public.booking_reviews (id, "bookingId", author, rating) values (gen_random_uuid()::text, 'bk_1', '${author}', ${rating})`);
  assert.equal(await rate("GUEST", 5), "ok");
  assert.equal(await rate("GUEST", 4), "23505", "once each");
  assert.equal(await rate("CAPTAIN", 6), "23514");
  assert.equal(await rate("ADMIN", 3), "23514");
});
