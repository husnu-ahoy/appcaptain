import { documentInternationalization } from "@sanity/document-internationalization";
import { trTRLocale } from "@sanity/locale-tr-tr";
import { visionTool } from "@sanity/vision";
import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { CMS_LANGUAGES, HOME_PAGE_TYPE } from "@ahoy/shared";
import { previewAction } from "./actions/previewAction";
import { DATASET, PROJECT_ID } from "./env";
import { schemaTypes, TRANSLATED_TYPES } from "./schemas";
import { structure } from "./structure";

/**
 * AhoyBoat's editorial content. The blog and the homepage's pictures live here; boats, bookings,
 * customers and payments stay in our own database. How to add a content type: README.md.
 */
export default defineConfig({
  name: "ahoy",
  title: "AhoyBoat İçerik",
  projectId: PROJECT_ID,
  dataset: DATASET,
  plugins: [
    structureTool({ title: "İçerik", structure }),
    documentInternationalization({
      supportedLanguages: CMS_LANGUAGES.map(({ id, title }) => ({ id, title })),
      schemaTypes: TRANSLATED_TYPES,
    }),
    trTRLocale(),
    // A query console for developers.
    visionTool({ title: "Sorgu" }),
  ],
  schema: {
    types: schemaTypes,
    // "Yeni" offers one entry per language instead of a post without a language.
    templates: (prev) => prev.filter((t) => !TRANSLATED_TYPES.includes(t.id)),
  },
  document: {
    // One document with a fixed id: it cannot be created again, copied or deleted.
    singletons: [HOME_PAGE_TYPE],
    actions: (prev, { schemaType }) => (schemaType === "blogPost" || schemaType === HOME_PAGE_TYPE ? [...prev, previewAction] : prev),
  },
});
