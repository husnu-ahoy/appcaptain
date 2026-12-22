/**
 * Puts the pictures the homepage uses today (files in apps/web/public) into their places in
 * Sanity, with the focus points the site had.
 *
 *   pnpm --filter @ahoy/studio import:home            shows what would be created
 *   pnpm --filter @ahoy/studio import:home -- --write creates it (needs SANITY_IMPORT_TOKEN)
 *
 * When the document already exists it is left alone, so nobody's choice is overwritten.
 */
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { createClient } from "@sanity/client";
import { HOME_IMAGE_FILES, HOME_IMAGE_KEYS, HOME_PAGE_TYPE, type HomeImageKey } from "@ahoy/shared";
import { API_VERSION, DATASET, PROJECT_ID } from "../env";

const WRITE = process.argv.includes("--write");
const token = process.env.SANITY_IMPORT_TOKEN?.trim();
if (WRITE && !token) throw new Error("SANITY_IMPORT_TOKEN is missing");
const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, useCdn: false, perspective: "raw", ...(token ? { token } : {}) });

/** The part of the photo that stays in view when a screen cuts it; the others use the middle. */
const FOCUS: Partial<Record<HomeImageKey, [x: number, y: number]>> = {
  hero1Desktop: [0.5, 0.6],
  hero1Mobile: [0.5, 0.4],
  hero2Desktop: [0.5, 0.55],
  hero3Desktop: [0.5, 0.6],
  hero3Mobile: [0.5, 0],
};
const ALT: Partial<Record<HomeImageKey, string>> = { cashback: "Denizde seyreden flybridge motoryat" };

const known = await client.fetch<number>(`count(*[_id in [$id, "drafts." + $id]])`, { id: HOME_PAGE_TYPE });
if (known > 0) {
  console.log("Ana sayfa belgesi zaten var, dokunulmadı.");
} else {
  const images: Record<string, unknown> = {};
  for (const key of HOME_IMAGE_KEYS) {
    const file = HOME_IMAGE_FILES[key];
    const data = await readFile(new URL(`../../web/public${file}`, import.meta.url));
    console.log(`${key.padEnd(20)} ${file} (${Math.round(data.length / 1024)} KB)`);
    if (!WRITE) continue;
    const asset = await client.assets.upload("image", data, { filename: basename(file), contentType: "image/webp" });
    const focus = FOCUS[key];
    images[key] = {
      _type: "image",
      asset: { _type: "reference", _ref: asset._id },
      ...(focus ? { hotspot: { _type: "sanity.imageHotspot", x: focus[0], y: focus[1], width: 0.3, height: 0.3 } } : {}),
      ...(ALT[key] ? { alt: ALT[key] } : {}),
    };
  }
  if (WRITE) await client.createIfNotExists({ _id: HOME_PAGE_TYPE, _type: HOME_PAGE_TYPE, ...images });
  console.log(WRITE ? "Ana sayfa belgesi eklendi." : "Deneme: hiçbir şey yazılmadı. Yazmak için --write ekle.");
}
