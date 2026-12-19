-- Security audit 2026-12-19: A-05 (captain suspension), A-15 (admin session revocation),
-- A-14 (rate-limit counters shared by all API instances).

-- A-05: explicit suspension marker. Until now "Askıya al" only flipped isVerified,
-- which nothing enforced. Backfill: isVerified defaults to true and only the
-- suspend action set it to false.
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "suspendedAt" TIMESTAMP(3);
UPDATE "profiles" SET "suspendedAt" = CURRENT_TIMESTAMP WHERE "isVerified" = false AND "suspendedAt" IS NULL;

-- A-15: tokens issued before this instant are rejected.
ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "sessionsRevokedAt" TIMESTAMP(3);

-- A-14: fixed-window counters (one row per limiter, window and subject).
CREATE TABLE IF NOT EXISTS "rate_limit_counters" (
    "key" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL,
    CONSTRAINT "rate_limit_counters_pkey" PRIMARY KEY ("key")
);
CREATE INDEX IF NOT EXISTS "rate_limit_counters_windowStart_idx" ON "rate_limit_counters"("windowStart");
-- The Data API lock-down (20261219120000) only covers tables that existed then.
ALTER TABLE "rate_limit_counters" ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "rate_limit_counters" FROM anon, authenticated;
  END IF;
END $$;
