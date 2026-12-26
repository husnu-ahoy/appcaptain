-- Captains: the short text and the answers guests read on the boat's page.
--
-- Run this BEFORE deploying the API that uses it. The API before it keeps
-- working: the column is nullable and nothing existing changes.
--
-- publicProfile: {"about": "...", "answers": {"home": "...", "languages": ["tr"], ...}}
--
-- Idempotent: safe to re-run.

alter table public.profiles
  add column if not exists "publicProfile" jsonb;
