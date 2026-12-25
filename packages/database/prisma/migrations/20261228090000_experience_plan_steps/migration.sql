-- Experiences: the "what you'll do" steps a captain writes, each with an optional short
-- text and one of the experience's own photos.
--
-- Run this BEFORE deploying the API that uses it. The API before it keeps
-- working: the column is nullable and nothing existing changes.
--
-- planSteps: [{"title","text","photoUrl"}]; text and photoUrl may be null. The titles are
-- also kept in "highlights" (same order), which older code and the cards keep reading.
--
-- Idempotent: safe to re-run.

alter table public.experiences
  add column if not exists "planSteps" jsonb;
