import { test } from "node:test";
import assert from "node:assert/strict";
import { asRole, createSupabaseLikeDb, outcome, sqlFile } from "./supabase-sandbox.ts";

/** The migration of the Google Calendar invitations. */
const UP = sqlFile("migrations/20261224210000_calendar_invites/migration.sql");
const CAPTAIN = "6f0c9b2e-2a7e-4a59-9a8e-1f6d3c2b1a01";

test("two closed tables; bookings approved earlier are skipped once, later ones are not", async () => {
  const db = await createSupabaseLikeDb();
  // The sandbox may already hold the tables of schema.prisma; the migration has to make its own.
  await db.exec(`drop table if exists public.booking_calendar_events, public.captain_calendar_settings;
    insert into public.profiles (id, email, "updatedAt") values ('${CAPTAIN}', 'kaptan@example.com', now());
    insert into public.boats (id, "ownerId", "updatedAt") values ('boat', '${CAPTAIN}', now());`);
  const booking = (id: string, status: string, day: string) =>
    `insert into public.bookings (id, "boatId", "captainId", "guestName", "guestEmail", "guestCount", "rentalType", "startDate", "endDate", status, "updatedAt")
     values ('${id}', 'boat', '${CAPTAIN}', 'Misafir', 'misafir@example.com', 4, 'DAILY', '${day}', '${day}', '${status}', now());`;
  await db.exec(booking("old", "APPROVED", "2030-06-01") + booking("waiting", "PENDING", "2030-06-02"));
  await db.exec(UP);
  await db.exec(booking("new", "APPROVED", "2030-06-03"));
  await db.exec(UP);
  const { rows } = await db.query(`select "bookingId", role, status from public.booking_calendar_events order by role`);
  assert.deepEqual(rows, [
    { bookingId: "old", role: "CAPTAIN", status: "SKIPPED" },
    { bookingId: "old", role: "GUEST", status: "SKIPPED" },
  ]);

  for (const table of ["booking_calendar_events", "captain_calendar_settings"]) {
    for (const role of ["anon", "authenticated"] as const) {
      assert.equal(await asRole(db, role, () => outcome(db, `select 1 from public.${table}`), CAPTAIN), "42501", `${role} reads ${table}`);
    }
    const rls = await db.query<{ relrowsecurity: boolean }>(`select relrowsecurity from pg_class where oid = 'public.${table}'::regclass`);
    assert.equal(rls.rows[0]!.relrowsecurity, true);
  }
  const twice = `insert into public.booking_calendar_events (id, "bookingId", role, "updatedAt") values ('x', 'old', 'GUEST', now())`;
  assert.equal(await outcome(db, twice), "23505");
  const unproven = `insert into public.captain_calendar_settings ("captainId", email, "updatedAt") values ('${CAPTAIN}', 'a@example.com', now())`;
  assert.equal(await outcome(db, unproven), "23514");
  await db.exec(`delete from public.bookings where id = 'old'`);
  assert.equal((await db.query("select 1 from public.booking_calendar_events")).rows.length, 0);
});
