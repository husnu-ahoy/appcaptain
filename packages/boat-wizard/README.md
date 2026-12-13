# @ahoy/boat-wizard

The boat listing wizard ("tekne ekleme akışı"), shared by two apps:

| App | Who uses it | API it calls |
| --- | --- | --- |
| `apps/captain` | a captain lists their own boat | `/api/v1/boats/:id/...` with the captain session |
| `apps/admin` | the Ahoy team lists a boat for a captain | `/api/v1/admin/onboarding/boats/:id/...` with the admin session |

The screens, steps and validation are the same in both. On the API side the
step and media routes are also written once (`apps/api/src/modules/boat-onboarding/controllers/boat-steps.routes.ts`)
and mounted for each audience with its own access check.

## Using it in an app

1. Hand the wizard your API implementation once, before it renders:

   ```ts
   import { configureBoatWizardApi } from "@ahoy/boat-wizard";
   configureBoatWizardApi({ ...myApi, uploadToStorage });
   ```

   `BoatWizardApi` (in `src/api.ts`) lists every call the wizard makes. Throw
   `ApiError` from `@ahoy/boat-wizard/api` so the wizard can show field-level
   validation errors.

2. Render it: `<Wizard boatId={id} />`. Optional props adapt it to the app:
   `exitHref`, `exitLabel`, `homeHref`, `homeLabel`, `notice` (a banner above the
   steps), `statusMessages` and `renderFinish` (replaces the "İncelemeye gönder"
   box at the end).

3. Add the package to the app's `transpilePackages` (next.config) and its
   sources to the Tailwind `content` globs.

## Entry points

- `@ahoy/boat-wizard`: the wizard, hooks, labels and types.
- `@ahoy/boat-wizard/api`: `ApiError`, `BoatWizardApi`, `uploadWithSignedUrl` (no React).
- `@ahoy/boat-wizard/focus`: the full-screen "focus" layout kit, also used by the
  captain panel's experience wizard.
- `@ahoy/boat-wizard/onboarding`: step order and status labels (no React).
