-- =====================================================================
-- E-mail lists left on the website.
--
-- WHY
--   The "Çok yakında" app page (/uygulama) asks visitors for an e-mail so we
--   can tell them when the app is out, and the homepage Deniz Bülteni form used
--   to drop the address it collected. Both now POST /public/subscribe.
--
-- WHAT
--   One table, one row per address and list ("app" or "newsletter"). Nothing is
--   sent automatically; export with:
--     select email, created_at from email_subscribers where source = 'app' order by created_at;
--
-- Safe to run more than once.
-- =====================================================================

CREATE TABLE IF NOT EXISTS "email_subscribers" (
  "id"        TEXT NOT NULL,
  "email"     TEXT NOT NULL,
  "source"    TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "email_subscribers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "email_subscribers_email_source_key" ON "email_subscribers"("email", "source");
