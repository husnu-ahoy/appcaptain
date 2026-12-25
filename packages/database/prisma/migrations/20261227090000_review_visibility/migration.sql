-- =====================================================================
-- Guest reviews become public on the boat's page: the team can take one down,
-- and guests may also rate single things (cleanliness, communication…).
--
-- Run this BEFORE deploying the API that uses it. Two nullable columns; the
-- API before it keeps working. Idempotent.
-- =====================================================================

alter table public.booking_reviews add column if not exists "hiddenAt" timestamp(3);
alter table public.booking_reviews add column if not exists "scores" jsonb;
