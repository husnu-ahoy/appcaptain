# AhoyBoat content (Sanity Studio)

Editorial content only. Today that is the blog and the homepage's pictures; boats, bookings, customers and payments stay in our own database.

| What | Where |
| --- | --- |
| Post, category, homepage pictures | `schemas/documents` |
| The homepage's places and their fallback files | `packages/shared/src/home-images.ts` |
| Reusable parts: photo, rich text, SEO, one-text-per-language | `schemas/objects` |
| Left column | `structure.ts` |
| "Önizle" button | `actions/previewAction.ts` → `apps/web/app/api/onizleme` |
| Reading on the website | `apps/web/lib/cms` (`client.ts` is for every type, `blogSource.ts` for the blog, `homeImages.ts` for the homepage) |
| Shared rules (languages, image addresses, rich text → page) | `packages/shared/src/cms.ts`, `blog-portable-text.ts` |

## Commands

- `pnpm --filter @ahoy/studio dev`: Studio on http://localhost:3334 (`SANITY_STUDIO_SITE_URL=http://localhost:3000` previews on a local site)
- `pnpm --filter @ahoy/studio run deploy`: publishes the Studio itself to https://ahoyboat.sanity.studio (ask the owner first)
- `pnpm --filter @ahoy/studio import:blog`: lists the posts of the old blog that are missing here; `-- --write` copies them
- `pnpm --filter @ahoy/studio import:home`: the same for the homepage's pictures (only when that document does not exist yet)

## Website settings

| Variable | |
| --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` | public ids; with them the homepage takes its pictures from here (the site's own files are the fallback) |
| `BLOG_SOURCE=sanity` | the switch; remove it and the blog reads our own API again |
| `SANITY_API_READ_TOKEN` | secret, viewer role; only for previews |
| `SANITY_WEBHOOK_SECRET` | secret, 24+ characters; the same value in Sanity's webhook |

Webhook in Sanity: `POST https://www.ahoyboat.com/api/revalidate/sanity`, on create, update and delete, no drafts,
filter `_type in ["blogPost", "blogCategory", "translation.metadata", "homePage"]`, projection `{_type}`.

The dataset is public (the free plan has no private ones): anyone can read what is published, nobody can read drafts
without a token. So never keep anything private in a published document.

## A new content type

1. Add the document in `schemas/documents` and `schemas/index.ts` (also `TRANSLATED_TYPES` for one document per language), then a group in `structure.ts`.
2. Add a file beside `blogSource.ts` that reads it with `cmsFetch` under its own cache tag.
3. Add the type and tag to `apps/web/app/api/revalidate/sanity/route.ts` and to the webhook's filter; for previews also its path in `apps/web/app/api/onizleme/route.ts`.
