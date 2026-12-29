-- =====================================================================
-- Repeated attempts to leave the platform in a chat (phone, account, IBAN)
-- open a report by themselves: filed by "SYSTEM", against the guest or the
-- captain. The two check constraints of conversation_reports are replaced
-- by wider ones; existing rows stay valid, no row is changed.
--
-- Idempotent: safe to re-run.
-- =====================================================================

alter table public.conversation_reports drop constraint if exists "conversation_reports_reportedBy_known";
alter table public.conversation_reports
  add constraint "conversation_reports_reportedBy_known" check ("reportedBy" in ('CAPTAIN', 'GUEST', 'SYSTEM'));
alter table public.conversation_reports drop constraint if exists "conversation_reports_reason_known";
alter table public.conversation_reports
  add constraint "conversation_reports_reason_known"
  check ("reason" in ('SPAM', 'HARASSMENT', 'OFFENSIVE', 'FRAUD', 'OTHER', 'OFF_PLATFORM_GUEST', 'OFF_PLATFORM_CAPTAIN'));
