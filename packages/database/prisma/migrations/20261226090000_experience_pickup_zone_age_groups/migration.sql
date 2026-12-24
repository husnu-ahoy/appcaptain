-- Experiences: hotel pickup inside a circle on the map, and optional prices by age.
--
-- Run this BEFORE deploying the API that uses it. The API before it keeps
-- working: both columns are nullable and nothing existing changes.
--
-- pickupZone: {"latitude","longitude","radiusKm","label"}; label null = around the meeting point.
-- ageGroups:  [{"minAge","maxAge","price"}]; maxAge null = and over.
--
-- Idempotent: safe to re-run.

alter table public.experiences
  add column if not exists "pickupZone" jsonb,
  add column if not exists "ageGroups"  jsonb;
