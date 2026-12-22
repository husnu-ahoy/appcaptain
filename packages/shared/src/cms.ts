/**
 * What the Sanity Studio (apps/studio) and the website (apps/web) have to agree on:
 * languages, and how an image stored in Sanity becomes a URL. Nothing here is about the
 * blog, so the next content types (landing pages, campaigns, help centre) can use it too.
 */

/* ------------------------------- languages ------------------------------- */

export const CMS_LANGUAGES = [
  { id: "tr", title: "Türkçe" },
  { id: "en", title: "English" },
] as const;

export type CmsLanguage = (typeof CMS_LANGUAGES)[number]["id"];
export const CMS_DEFAULT_LANGUAGE: CmsLanguage = "tr";

export const isCmsLanguage = (value: unknown): value is CmsLanguage => CMS_LANGUAGES.some((l) => l.id === value);

/** A text kept in one document for every language: { tr: "…", en: "…" }. */
export type CmsLocalized<T = string> = Partial<Record<CmsLanguage, T | null>>;

/* --------------------------------- images -------------------------------- */

/** The original file, optionally with the crop readCmsImage adds. */
const CMS_IMAGE_RE = /^https:\/\/cdn\.sanity\.io\/images\/[a-z0-9]+\/[a-z0-9_-]+\/[A-Za-z0-9_-]+\.[a-z0-9]+(?:\?rect=\d+,\d+,\d+,\d+)?$/;

export interface CmsImageValue {
  alt?: string | null;
  caption?: string | null;
  crop?: { top?: number; bottom?: number; left?: number; right?: number } | null;
  hotspot?: { x?: number; y?: number } | null;
  asset?: { url?: string | null; width?: number | null; height?: number | null } | null;
}

export interface CmsImage {
  /** The original with the editor's crop applied; sizes are added by cmsImageUrl. */
  src: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
  /** The editor's focus point inside the crop, 0–1. */
  focus?: { x: number; y: number };
}

/** Whether this URL is an image on Sanity's CDN (and so can be resized there). */
export const isCmsImageUrl = (src: string): boolean => CMS_IMAGE_RE.test(src);

const withParams = (src: string, params: Record<string, string | number>): string =>
  `${src}${src.includes("?") ? "&" : "?"}${Object.entries(params)
    .map(([name, value]) => `${name}=${value}`)
    .join("&")}`;

const part = (n: number | undefined) => (typeof n === "number" && n > 0 && n < 1 ? n : 0);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** An image field with its asset looked up → what the pages need; null when it has no usable file. */
export function readCmsImage(value: CmsImageValue | null | undefined): CmsImage | null {
  const url = value?.asset?.url;
  const fullWidth = value?.asset?.width;
  const fullHeight = value?.asset?.height;
  if (!value || !url || !fullWidth || !fullHeight || !isCmsImageUrl(url)) return null;

  const left = part(value.crop?.left);
  const top = part(value.crop?.top);
  const keepX = 1 - left - part(value.crop?.right);
  const keepY = 1 - top - part(value.crop?.bottom);
  const cropped = keepX > 0 && keepY > 0 && (keepX < 1 || keepY < 1);
  const width = cropped ? Math.max(1, Math.round(fullWidth * keepX)) : fullWidth;
  const height = cropped ? Math.max(1, Math.round(fullHeight * keepY)) : fullHeight;
  const rect = cropped ? `?rect=${Math.round(fullWidth * left)},${Math.round(fullHeight * top)},${width},${height}` : "";

  const { x, y } = value.hotspot ?? {};
  const focus =
    typeof x === "number" && typeof y === "number"
      ? { x: clamp01(cropped ? (x - left) / keepX : x), y: clamp01(cropped ? (y - top) / keepY : y) }
      : undefined;
  const caption = value.caption?.trim();
  return {
    src: `${url}${rect}`,
    width,
    height,
    alt: value.alt?.trim() ?? "",
    ...(caption ? { caption } : {}),
    ...(focus ? { focus } : {}),
  };
}

/** The image `width` pixels wide (never enlarged), in the best format the browser takes. */
export const cmsImageUrl = (src: string, width: number, quality = 75): string =>
  withParams(src, { w: Math.round(width), q: quality, fit: "max", auto: "format" });

/** A 1200×630 JPEG around the focus point, for link previews in social apps. */
export const cmsShareImageUrl = (image: Pick<CmsImage, "src" | "focus">): string =>
  withParams(image.src, {
    w: 1200,
    h: 630,
    fit: "crop",
    ...(image.focus ? { crop: "focalpoint", "fp-x": image.focus.x.toFixed(3), "fp-y": image.focus.y.toFixed(3) } : {}),
    fm: "jpg",
    q: 80,
  });

/** CSS object-position that keeps the focus point in view when a frame cuts the image. */
export const cmsObjectPosition = (focus: CmsImage["focus"]): string | undefined =>
  focus ? `${Math.round(focus.x * 100)}% ${Math.round(focus.y * 100)}%` : undefined;
