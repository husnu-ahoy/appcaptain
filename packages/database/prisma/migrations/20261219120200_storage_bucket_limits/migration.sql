-- =====================================================================
-- Size and type limits on the Supabase Storage buckets.
-- Formerly prisma/security/003_storage_bucket_limits.sql, now a migration
-- (security audit 2026-12-19, A-10).
--
-- The browser chooses the Content-Type of a signed upload, so without these
-- limits an HTML or SVG body could be stored in the public photo buckets and
-- served from the project's supabase.co host. The API refuses unexpected file
-- extensions before minting an upload URL (apps/api/src/lib/sanitize.ts,
-- storageFileName); the bucket limits are the layer that checks the body.
-- Keep the two lists in step.
--
-- Existing files are not touched. Skipped on databases without Supabase
-- Storage (local Postgres, PGlite). Rollback: set file_size_limit and
-- allowed_mime_types back to null.
-- =====================================================================
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage.buckets not present: bucket limits skipped';
    return;
  end if;

  -- boat-photos also holds the boat plan, which the wizard accepts as an image or PDF,
  -- captain avatars and destination covers.
  update storage.buckets
  set file_size_limit = 15 * 1024 * 1024,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif',
                                 'image/heic', 'image/heif', 'application/pdf']
  where id = 'boat-photos';

  update storage.buckets
  set file_size_limit = 15 * 1024 * 1024,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif',
                                 'image/heic', 'image/heif']
  where id = 'experience-photo';

  update storage.buckets
  set file_size_limit = 20 * 1024 * 1024,
      allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif']
  where id = 'boat-documents';
end $$;
