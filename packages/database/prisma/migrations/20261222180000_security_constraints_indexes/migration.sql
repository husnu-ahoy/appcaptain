-- =====================================================================
-- Security remediation 2026-12-22: value rules the database enforces itself,
-- and indexes for foreign keys that had none.
--
-- The API validates all of this before writing. The CHECK constraints are the
-- second layer: a bug, a script or a hand-typed UPDATE cannot store a negative
-- payment, a commission above the amount or a booking that ends before it starts.
--
-- Read-only counts on production (2026-12-22) found no row that breaks a rule.
-- Should one appear before this runs, that constraint is skipped with a WARNING
-- instead of stopping `migrate deploy`; fix the rows and re-run this file.
--
-- Idempotent; no data is changed. Rollback: down.sql in this folder.
-- =====================================================================
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('bookings', 'bookings_guest_count_check', '"guestCount" between 1 and 500'),
      ('bookings', 'bookings_dates_check', '"endDate" >= "startDate"'),
      ('bookings', 'bookings_total_price_check', '"totalPrice" is null or ("totalPrice" > 0 and "totalPrice" < 1e9)'),
      ('booking_payments', 'booking_payments_amounts_check',
        'amount >= 0 and amount < 1e9 and commission >= 0 and commission <= amount and "netAmount" >= 0 and "netAmount" <= amount'),
      ('boat_pricing', 'boat_pricing_price_check', 'price >= 0'),
      ('boat_seasonal_prices', 'boat_seasonal_prices_check', 'price >= 0 and "endDate" >= "startDate"'),
      ('boat_extras', 'boat_extras_price_check', 'price >= 0'),
      ('calendar_blocks', 'calendar_blocks_dates_check', '"endDate" >= "startDate"'),
      ('discounts', 'discounts_value_check', 'value > 0 and (type <> ''PERCENTAGE'' or value <= 100)')
    ) as c(tbl, name, rule)
  loop
    if exists (
      select 1 from pg_constraint where conname = r.name and conrelid = format('public.%I', r.tbl)::regclass
    ) then
      continue;
    end if;
    begin
      execute format('alter table public.%I add constraint %I check (%s)', r.tbl, r.name, r.rule);
    exception when check_violation then
      raise warning '% NOT created: existing rows break the rule. Fix them and re-run this migration.', r.name;
    end;
  end loop;
end $$;

create index if not exists "onboarding_field_inclusions_packageKey_idx" on public."onboarding_field_inclusions" ("packageKey");
create index if not exists "boats_reviewedById_idx" on public."boats" ("reviewedById");
create index if not exists "discounts_createdBy_idx" on public."discounts" ("createdBy");
create index if not exists "guest_conversations_boatId_idx" on public."guest_conversations" ("boatId");
create index if not exists "boat_listing_models_listingModelKey_idx" on public."boat_listing_models" ("listingModelKey");
create index if not exists "boat_feature_values_featureKey_idx" on public."boat_feature_values" ("featureKey");
create index if not exists "boat_amenities_amenityId_idx" on public."boat_amenities" ("amenityId");
create index if not exists "boat_pricing_listingModelKey_idx" on public."boat_pricing" ("listingModelKey");
create index if not exists "boat_seasonal_prices_listingModelKey_idx" on public."boat_seasonal_prices" ("listingModelKey");
create index if not exists "boat_documents_documentTypeKey_idx" on public."boat_documents" ("documentTypeKey");
create index if not exists "boat_documents_reviewedById_idx" on public."boat_documents" ("reviewedById");
create index if not exists "Review_customerId_idx" on public."Review" ("customerId");
create index if not exists "support_tickets_userId_idx" on public."support_tickets" ("userId");
create index if not exists "support_tickets_assignedToId_idx" on public."support_tickets" ("assignedToId");
create index if not exists "ticket_messages_adminId_idx" on public."ticket_messages" ("adminId");
create index if not exists "ticket_notes_adminId_idx" on public."ticket_notes" ("adminId");
create index if not exists "broadcast_campaigns_sentBy_idx" on public."broadcast_campaigns" ("sentBy");
create index if not exists "kyc_documents_reviewedById_idx" on public."kyc_documents" ("reviewedById");
