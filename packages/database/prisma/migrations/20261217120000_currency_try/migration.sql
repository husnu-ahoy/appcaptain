-- =====================================================================
-- Turkish lira (TRY) everywhere.
--
-- WHY
--   Ahoy prices are in Turkish lira: the captain's boat form shows ₺ next to
--   every price. But the currency columns defaulted to EUR, and the form's
--   autosave sent no currency, so prices typed in lira were stored as EUR and
--   the website showed them with €. Bookings never set a currency either, so
--   every booking and its payment record was labelled EUR.
--
-- WHAT
--   1. New rows default to TRY instead of EUR.
--   2. Existing EUR rows become TRY with the SAME amounts (no exchange-rate
--      conversion): the amounts were entered in lira; only the label was wrong.
--
-- Safe to run more than once: the second run changes nothing.
-- =====================================================================

ALTER TABLE "boat_pricing"             ALTER COLUMN "currency" SET DEFAULT 'TRY';
ALTER TABLE "boat_seasonal_prices"     ALTER COLUMN "currency" SET DEFAULT 'TRY';
ALTER TABLE "boat_extras"              ALTER COLUMN "currency" SET DEFAULT 'TRY';
ALTER TABLE "calendar_price_overrides" ALTER COLUMN "currency" SET DEFAULT 'TRY';
ALTER TABLE "bookings"                 ALTER COLUMN "currency" SET DEFAULT 'TRY';
ALTER TABLE "booking_payments"         ALTER COLUMN "currency" SET DEFAULT 'TRY';
-- schema.prisma already says TRY here; the table was created with EUR.
ALTER TABLE "experiences"              ALTER COLUMN "currency" SET DEFAULT 'TRY';

UPDATE "boat_pricing"             SET "currency" = 'TRY' WHERE "currency" = 'EUR';
UPDATE "boat_seasonal_prices"     SET "currency" = 'TRY' WHERE "currency" = 'EUR';
UPDATE "boat_extras"              SET "currency" = 'TRY' WHERE "currency" = 'EUR';
UPDATE "boat_amenities"           SET "currency" = 'TRY' WHERE "currency" = 'EUR';
UPDATE "calendar_price_overrides" SET "currency" = 'TRY' WHERE "currency" = 'EUR';
UPDATE "bookings"                 SET "currency" = 'TRY' WHERE "currency" = 'EUR';
UPDATE "booking_payments"         SET "currency" = 'TRY' WHERE "currency" = 'EUR';
UPDATE "experiences"              SET "currency" = 'TRY' WHERE "currency" = 'EUR';
