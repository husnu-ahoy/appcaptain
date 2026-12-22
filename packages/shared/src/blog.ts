import { z } from "zod";

/**
 * Blog ("Deniz Rehberi"): posts written in the admin panel, shown on the website at
 * /blog, /blog/kategori/{category} and /blog/{slug}. Shared by the API (validation),
 * the admin panel (editor, preview) and the website (pages).
 *
 * The body is a small Markdown subset, parsed here into blocks that each app renders
 * with its own components. Nothing in a post is ever inserted as HTML.
 */

/* ------------------------------ categories ------------------------------ */

export const BLOG_CATEGORIES = [
  {
    slug: "rota-onerileri",
    name: "Rota önerileri",
    description: "Birkaç saatlik turlardan daha uzun seyirlere, durak durak rotalar.",
  },
  {
    slug: "teknede-yasam",
    name: "Teknede yaşam",
    description: "Kabinde, güvertede ve mutfakta: teknede geçen günlere dair her şey.",
  },
  {
    slug: "denizcilik",
    name: "Denizcilik",
    description: "Rüzgâr, hava, düğümler, seyir kuralları ve deniz güvenliği.",
  },
  {
    slug: "koylar-ve-limanlar",
    name: "Koylar ve limanlar",
    description: "Demirlemelik koylar, marinalar ve kıyı kasabaları.",
  },
  {
    slug: "kiralama-rehberi",
    name: "Kiralama rehberi",
    description: "Tekne seçmekten sözleşmeye, kiralamadan önce bilmen gerekenler.",
  },
  {
    slug: "tekne-tipleri",
    name: "Tekne tipleri",
    description: "Gulet, katamaran, yelkenli, motoryat: hangi tekne kime göre?",
  },
  {
    slug: "su-sporlari",
    name: "Su sporları",
    description: "Dalış noktaları, şnorkel, SUP, kano ve yelken okulları.",
  },
] as const;

export type BlogCategorySlug = (typeof BLOG_CATEGORIES)[number]["slug"];
export type BlogCategoryInfo = (typeof BLOG_CATEGORIES)[number];

export const BLOG_CATEGORY_SLUGS = BLOG_CATEGORIES.map((c) => c.slug) as unknown as readonly [
  BlogCategorySlug,
  ...BlogCategorySlug[],
];

export function isBlogCategory(value: unknown): value is BlogCategorySlug {
  return typeof value === "string" && BLOG_CATEGORIES.some((c) => c.slug === value);
}

export function blogCategory(slug: string): BlogCategoryInfo | undefined {
  return BLOG_CATEGORIES.find((c) => c.slug === slug);
}

/* ------------------------------- constants ------------------------------- */

export const BLOG_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type BlogPostStatus = (typeof BLOG_STATUSES)[number];

/** The website's cache tag for blog data; the API asks the website to refresh it after a change. */
export const BLOG_CACHE_TAG = "blog";

export const BLOG_DEFAULT_AUTHOR = "Ahoy Boat";

/** Storage folder (in the boat-photos bucket) for one post's cover and inline images. */
export const blogStorageFolder = (postId: string) => `blog/${postId}/`;

export const BLOG_LIMITS = {
  slug: 90,
  title: 140,
  excerpt: 300,
  body: 60000,
  coverAlt: 200,
  authorName: 80,
  /** Search engines show about this many characters. */
  seoTitle: 70,
  seoDescription: 170,
  /** Public list page size. */
  pageSize: 50,
  /** A post must have at least this much text before it can be published. */
  minBodyToPublish: 300,
} as const;

/** a-z, 0-9 and single hyphens, as in the database check. */
export const BLOG_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Website paths under /blog that a post's slug must not take (/blog/kategori/…, /blog/ara). */
export const BLOG_RESERVED_SLUGS = ["kategori", "ara", "sayfa", "rss", "feed"] as const;

const TR_ASCII: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** "Göcek'te 3 gün: koy koy rota" → "gocekte-3-gun-koy-koy-rota" */
export function slugifyBlog(text: string, max: number = BLOG_LIMITS.slug): string {
  return text
    .toLocaleLowerCase("tr")
    .replace(/['’]/g, "")
    .replace(/[çğıöşüâîû]/g, (ch) => TR_ASCII[ch] ?? ch)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

/* --------------------------------- input --------------------------------- */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : undefined));

/** The calendar day of a moment in Turkey, "2026-12-22" (the day blog dates are shown in). */
export const blogDay = (at: Date | string): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));

const isRealDay = (v: string) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/** What the admin editor sends when it creates or saves a post (status changes have their own routes). */
export const blogPostInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3, "Adres en az 3 karakter olmalı")
    .max(BLOG_LIMITS.slug)
    .regex(BLOG_SLUG_RE, "Adres yalnızca küçük harf, rakam ve tek tire içerebilir")
    .refine((v) => !(BLOG_RESERVED_SLUGS as readonly string[]).includes(v), "Bu adres sitede başka bir sayfaya ayrılmış"),
  title: z.string().trim().min(5, "Başlık en az 5 karakter olmalı").max(BLOG_LIMITS.title),
  excerpt: z.string().trim().min(20, "Özet en az 20 karakter olmalı").max(BLOG_LIMITS.excerpt),
  body: z.string().max(BLOG_LIMITS.body, "Yazı çok uzun").default(""),
  category: z.enum(BLOG_CATEGORY_SLUGS as unknown as [string, ...string[]], {
    errorMap: () => ({ message: "Bir kategori seçin" }),
  }),
  coverImageAlt: optionalText(BLOG_LIMITS.coverAlt),
  authorName: z
    .string()
    .trim()
    .max(BLOG_LIMITS.authorName)
    .optional()
    .nullable()
    .transform((v) => (v ? v : BLOG_DEFAULT_AUTHOR)),
  seoTitle: optionalText(BLOG_LIMITS.seoTitle),
  seoDescription: optionalText(BLOG_LIMITS.seoDescription),
  featured: z.boolean().default(false),
  /**
   * Publish date chosen by hand, today or earlier (there is no scheduled publishing).
   * Empty on a draft: the day it is published. Left out: the stored date stays.
   */
  publishedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Geçerli bir tarih seçin")
    .refine((v) => isRealDay(v) && v >= "2000-01-01", "Geçerli bir tarih seçin")
    .refine((v) => v <= blogDay(new Date()), "Yayın tarihi ileri bir gün olamaz")
    .nullish(),
});
export type BlogPostInputValues = z.input<typeof blogPostInputSchema>;
export type BlogPostInput = z.output<typeof blogPostInputSchema>;

/** Why a post cannot be published yet (empty = it can). Checked by the API on publish and shown in the editor. */
export function blogPublishProblems(post: {
  title?: string | null;
  excerpt?: string | null;
  body?: string | null;
  coverImageUrl?: string | null;
}): string[] {
  const problems: string[] = [];
  if (!post.title || post.title.trim().length < 5) problems.push("Başlık eksik");
  if (!post.excerpt || post.excerpt.trim().length < 20) problems.push("Özet eksik");
  if (blogPlainText(post.body ?? "").length < BLOG_LIMITS.minBodyToPublish)
    problems.push(`Yazı çok kısa (en az ${BLOG_LIMITS.minBodyToPublish} karakter)`);
  if (!post.coverImageUrl) problems.push("Kapak fotoğrafı yok");
  return problems;
}

/* ---------------------------------- DTOs --------------------------------- */

/** A post in lists (website, homepage, related posts). Dates are ISO strings. */
export interface BlogPostCard {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: BlogCategorySlug;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  authorName: string;
  featured: boolean;
  readingMinutes: number;
  publishedAt: string | null;
}

/** One post on the website. `preview` is true when a draft is shown through an admin preview link. */
export interface BlogPostPublic extends BlogPostCard {
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
  preview: boolean;
}

export interface BlogListResponse {
  items: BlogPostCard[];
  total: number;
}

/** A row in the admin list. */
export interface BlogPostAdminListItem extends BlogPostCard {
  status: BlogPostStatus;
  createdAt: string;
  updatedAt: string;
}

/** The admin editor's full view of a post. */
export interface BlogPostAdmin extends BlogPostAdminListItem {
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
  coverImagePath: string | null;
}

/** A signed upload slot (cover or inline image), same shape as the destination cover upload. */
export interface BlogUploadSlot {
  bucket: string;
  path: string;
  token: string;
  signedUrl: string;
}

/* ------------------------------ reading time ----------------------------- */

/** The body without Markdown marks, for counting and search snippets. */
export function blogPlainText(body: string): string {
  return body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, "")
    .replace(/\[!\w+\]/g, "")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** About 200 words a minute, never less than one. */
export function blogReadingMinutes(body: string): number {
  const words = blogPlainText(body).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/* ------------------------------- Markdown -------------------------------- */

export type BlogInline =
  | { t: "text"; v: string }
  /** A line break inside a paragraph (only posts from Sanity have it). */
  | { t: "br" }
  | { t: "strong"; c: BlogInline[] }
  | { t: "em"; c: BlogInline[] }
  | { t: "link"; href: string; external: boolean; c: BlogInline[] };

export type BlogBlock =
  | { type: "heading"; level: 2 | 3; id: string; text: string; inline: BlogInline[] }
  | { type: "paragraph"; inline: BlogInline[] }
  | { type: "list"; ordered: boolean; items: BlogInline[][] }
  /** "> text" lines; a last line starting with "— " is the attribution. */
  | { type: "quote"; paragraphs: BlogInline[][]; cite?: string }
  /** "> [!not] Title" then "> text" lines: a boxed tip. */
  | { type: "note"; title?: string; paragraphs: BlogInline[][] }
  /** A line that is only ![alt](https://… "caption"). */
  | { type: "image"; src: string; alt: string; caption?: string; width?: number; height?: number }
  | { type: "hr" };

/** http(s) URL with a dotted host name; no spaces, quotes or angle brackets. */
const HTTP_URL_RE = /^(https?):\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?::\d{1,5})?(?:[/?#][^\s<>"]*)?$/i;

/** Links a post may contain: site paths, #anchors, http(s), mailto: and tel:. Anything else is dropped. */
export function safeBlogHref(raw: string): { href: string; external: boolean } | null {
  const href = raw.trim();
  if (!href || href.length > 2000) return null;
  if (/^\/(?![/\\])/.test(href)) return { href, external: false };
  if (/^#[\w-]+$/.test(href)) return { href, external: false };
  if (/^mailto:[^\s<>"]+@[^\s<>"]+$/i.test(href)) return { href, external: true };
  if (/^tel:\+?[\d\s-]{3,20}$/i.test(href)) return { href: href.replace(/\s/g, ""), external: true };
  const url = HTTP_URL_RE.exec(href);
  if (!url) return null;
  const host = url[2]!.toLowerCase();
  return { href, external: host !== "ahoyboat.com" && host !== "www.ahoyboat.com" };
}

/** Images: https URLs or site paths only. */
export function safeBlogImageSrc(raw: string): string | null {
  const src = raw.trim();
  if (/^\/(?![/\\])/.test(src)) return src;
  const url = HTTP_URL_RE.exec(src);
  return url && url[1]!.toLowerCase() === "https" ? src : null;
}

/** Heading anchor ids for the table of contents: "1. Grup büyüklüğü" → "1-grup-buyuklugu". */
export function blogHeadingId(text: string): string {
  return slugifyBlog(text, 60) || "bolum";
}

const MAX_INLINE_DEPTH = 4;

function isWordChar(ch: string | undefined): boolean {
  return !!ch && /[\p{L}\p{N}]/u.test(ch);
}

/** **bold**, *italic*, _italic_, [text](href) and \-escapes; everything else is text. */
export function parseBlogInline(src: string, depth = 0): BlogInline[] {
  const out: BlogInline[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ t: "text", v: buf });
    buf = "";
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    const next = src[i + 1];

    if (ch === "\\" && next && /[\\*_[\]()!#>`~-]/.test(next)) {
      buf += next;
      i += 2;
      continue;
    }

    if (depth < MAX_INLINE_DEPTH && ch === "*" && next === "*") {
      const end = src.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ t: "strong", c: parseBlogInline(src.slice(i + 2, end), depth + 1) });
        i = end + 2;
        continue;
      }
    }

    if (depth < MAX_INLINE_DEPTH && (ch === "*" || ch === "_") && next && next !== " " && next !== ch) {
      // "_" only at word edges, so snake_case and file_names stay as they are.
      if (ch === "*" || !isWordChar(src[i - 1])) {
        let end = i + 1;
        while ((end = src.indexOf(ch, end)) !== -1) {
          const closesHere = src[end - 1] !== " " && src[end + 1] !== ch && (ch === "*" || !isWordChar(src[end + 1]));
          if (closesHere) break;
          end += 1;
        }
        if (end > i + 1) {
          flush();
          out.push({ t: "em", c: parseBlogInline(src.slice(i + 1, end), depth + 1) });
          i = end + 1;
          continue;
        }
      }
    }

    if (depth < MAX_INLINE_DEPTH && ch === "[") {
      const close = findClosingBracket(src, i);
      if (close > i && src[close + 1] === "(") {
        const paren = src.indexOf(")", close + 2);
        if (paren > close) {
          const children = parseBlogInline(src.slice(i + 1, close), depth + 1);
          const safe = safeBlogHref(src.slice(close + 2, paren).replace(/\s+"[^"]*"$/, ""));
          flush();
          if (safe) out.push({ t: "link", href: safe.href, external: safe.external, c: children });
          else out.push(...children);
          i = paren + 1;
          continue;
        }
      }
    }

    buf += ch;
    i += 1;
  }
  flush();
  return out;
}

function findClosingBracket(src: string, open: number): number {
  let level = 0;
  for (let j = open; j < src.length; j++) {
    if (src[j] === "\\") {
      j += 1;
      continue;
    }
    if (src[j] === "[") level += 1;
    else if (src[j] === "]") {
      level -= 1;
      if (level === 0) return j;
    }
  }
  return -1;
}

/** The plain text of inline nodes (headings' text, alt texts). */
export function blogInlineText(nodes: BlogInline[]): string {
  return nodes.map((n) => (n.t === "text" ? n.v : n.t === "br" ? " " : blogInlineText(n.c))).join("");
}

const HEADING_RE = /^(#{1,3})\s+(.+?)\s*#*\s*$/;
const HR_RE = /^(?:-{3,}|\*{3,}|_{3,})$/;
const IMAGE_RE = /^!\[([^\]]*)\]\(\s*(\S+?)(?:\s+"([^"]*)")?\s*\)$/;
const BULLET_RE = /^[-*+]\s+(.*)$/;
const ORDERED_RE = /^\d{1,3}[.)]\s+(.*)$/;
const NOTE_RE = /^\[!(?:not|ipucu|bilgi|uyari|uyarı|note|tip)\]\s*(.*)$/i;
const CITE_RE = /^(?:—|--|–)\s*(.+)$/;

function startsBlock(trimmed: string): boolean {
  return (
    HEADING_RE.test(trimmed) ||
    HR_RE.test(trimmed) ||
    IMAGE_RE.test(trimmed) ||
    trimmed.startsWith(">") ||
    BULLET_RE.test(trimmed) ||
    ORDERED_RE.test(trimmed)
  );
}

/** Splits quote lines into paragraphs at blank lines. */
function quoteParagraphs(lines: string[]): BlogInline[][] {
  const paragraphs: BlogInline[][] = [];
  let current: string[] = [];
  const push = () => {
    if (current.length) paragraphs.push(parseBlogInline(current.join(" ")));
    current = [];
  };
  for (const line of lines) {
    if (line.trim()) current.push(line.trim());
    else push();
  }
  push();
  return paragraphs;
}

/**
 * The supported Markdown subset:
 *   ## Heading, ### Subheading (a single # is read as ##; the page title is the only h1)
 *   paragraphs, **bold**, *italic*, [links](https://…)
 *   - bullet lists, 1. numbered lists
 *   > quotes (last line "— Name" is the attribution)
 *   > [!not] Title / > text   → a tip box
 *   ![alt text](https://… "caption") on its own line
 *   --- (a divider)
 */
export function parseBlogMarkdown(src: string): BlogBlock[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: BlogBlock[] = [];
  const usedIds = new Map<string, number>();
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i]!.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    const heading = HEADING_RE.exec(trimmed);
    if (heading) {
      const inline = parseBlogInline(heading[2]!);
      const text = blogInlineText(inline);
      const base = blogHeadingId(text);
      const seen = usedIds.get(base) ?? 0;
      usedIds.set(base, seen + 1);
      blocks.push({ type: "heading", level: heading[1]!.length === 3 ? 3 : 2, id: seen ? `${base}-${seen + 1}` : base, text, inline });
      i += 1;
      continue;
    }

    if (HR_RE.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    const image = IMAGE_RE.exec(trimmed);
    if (image) {
      const imgSrc = safeBlogImageSrc(image[2]!);
      if (imgSrc) {
        const caption = image[3]?.trim();
        blocks.push({ type: "image", src: imgSrc, alt: image[1]!.trim(), ...(caption ? { caption } : {}) });
      }
      i += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoted: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith(">")) {
        quoted.push(lines[i]!.trim().replace(/^>\s?/, ""));
        i += 1;
      }
      const first = quoted[0]?.trim() ?? "";
      const note = NOTE_RE.exec(first);
      if (note) {
        const title = note[1]?.trim();
        blocks.push({ type: "note", ...(title ? { title } : {}), paragraphs: quoteParagraphs(quoted.slice(1)) });
        continue;
      }
      let cite: string | undefined;
      let lastIndex = quoted.length - 1;
      while (lastIndex >= 0 && !quoted[lastIndex]!.trim()) lastIndex -= 1;
      const citeMatch = lastIndex > 0 ? CITE_RE.exec(quoted[lastIndex]!.trim()) : null;
      if (citeMatch) {
        cite = citeMatch[1]!.trim();
        quoted.splice(lastIndex, 1);
      }
      const paragraphs = quoteParagraphs(quoted);
      if (paragraphs.length) blocks.push({ type: "quote", paragraphs, ...(cite ? { cite } : {}) });
      continue;
    }

    const bullet = BULLET_RE.exec(trimmed);
    const ordered = bullet ? null : ORDERED_RE.exec(trimmed);
    if (bullet || ordered) {
      const isOrdered = !!ordered;
      const itemRe = isOrdered ? ORDERED_RE : BULLET_RE;
      const items: string[] = [];
      while (i < lines.length) {
        const raw = lines[i]!;
        const t = raw.trim();
        if (!t) break;
        const m = itemRe.exec(t);
        if (m) items.push(m[1]!);
        else if (/^\s+/.test(raw) && items.length && !startsBlock(t)) items[items.length - 1] += ` ${t}`;
        else break;
        i += 1;
      }
      blocks.push({ type: "list", ordered: isOrdered, items: items.map((item) => parseBlogInline(item.trim())) });
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length) {
      const t = lines[i]!.trim();
      if (!t || (paragraph.length && startsBlock(t))) break;
      paragraph.push(t);
      i += 1;
    }
    blocks.push({ type: "paragraph", inline: parseBlogInline(paragraph.join(" ")) });
  }

  return blocks;
}

/** The headings of a post, for a table of contents. */
export function blogOutline(blocks: BlogBlock[]): { id: string; text: string; level: 2 | 3 }[] {
  return blocks.flatMap((b) => (b.type === "heading" ? [{ id: b.id, text: b.text, level: b.level }] : []));
}
