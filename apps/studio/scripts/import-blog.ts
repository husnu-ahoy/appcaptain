/**
 * Copies the published blog posts from our own database (read through the public API) into
 * Sanity, with their addresses, dates, SEO texts and photos. Only reads the old blog.
 *
 *   pnpm --filter @ahoy/studio import:blog            shows what would be created
 *   pnpm --filter @ahoy/studio import:blog -- --write creates it
 *
 * Needs SANITY_IMPORT_TOKEN (an editor token) for --write. Safe to run again: a document
 * that is already in Sanity is left as it is, also when an editor has changed it since.
 * Photos: Sanity stores a file once however often it is uploaded.
 */
import { createClient } from "@sanity/client";
import { BLOG_CATEGORIES, markdownToPortableText, type BlogListResponse, type BlogPostPublic, type PtNode } from "@ahoy/shared";
import { LEGACY_BLOG_POSTS } from "../../web/lib/content/legacyBlog";
import { API_VERSION, DATASET, PROJECT_ID } from "../env";

const API = (process.env.BLOG_API_URL || "https://ahoy-boat.vercel.app/api/v1").replace(/\/$/, "");
const WRITE = process.argv.includes("--write");
const token = process.env.SANITY_IMPORT_TOKEN?.trim();
if (WRITE && !token) throw new Error("SANITY_IMPORT_TOKEN is missing");

const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, useCdn: false, perspective: "raw", ...(token ? { token } : {}) });

const CATEGORY_EN: Record<string, { name: string; slug: string; description: string }> = {
  "rota-onerileri": { name: "Route ideas", slug: "route-ideas", description: "Stop-by-stop routes, from short trips to longer passages." },
  "teknede-yasam": { name: "Life on board", slug: "life-on-board", description: "In the cabin, on deck and in the galley: everything about days on a boat." },
  denizcilik: { name: "Seamanship", slug: "seamanship", description: "Wind, weather, knots, the rules of the sea and safety on the water." },
  "koylar-ve-limanlar": { name: "Bays and harbours", slug: "bays-and-harbours", description: "Bays to anchor in, marinas and coastal towns." },
  "kiralama-rehberi": { name: "Charter guide", slug: "charter-guide", description: "From choosing a boat to the contract: what to know before you rent." },
  "tekne-tipleri": { name: "Boat types", slug: "boat-types", description: "Gulet, catamaran, sailing boat, motor yacht: which boat suits whom?" },
  "su-sporlari": { name: "Water sports", slug: "water-sports", description: "Dive spots, snorkelling, SUP, canoeing and sailing schools." },
};

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`GET ${path}: ${res.status}`);
  return (await res.json()) as T;
}

async function readPosts(): Promise<BlogPostPublic[]> {
  const posts: BlogPostPublic[] = [];
  for (let offset = 0; ; offset += 50) {
    const page = await getJson<BlogListResponse>(`/public/blog?limit=50&offset=${offset}`);
    for (const { slug } of page.items) posts.push(await getJson<BlogPostPublic>(`/public/blog/${encodeURIComponent(slug)}`));
    if (page.items.length === 0 || offset + page.items.length >= page.total) break;
  }
  const known = new Set(posts.map((p) => p.slug));
  return [...posts, ...LEGACY_BLOG_POSTS.filter((p) => !known.has(p.slug))];
}

const uploaded = new Map<string, string>();
async function upload(url: string): Promise<string> {
  const known = uploaded.get(url);
  if (known) return known;
  // Site paths live on the website; for Unsplash ask for the large file, not the resized one.
  const source = new URL(url, "https://www.ahoyboat.com");
  if (source.hostname === "images.unsplash.com") {
    source.searchParams.set("w", "2400");
    source.searchParams.set("fm", "jpg");
  }
  const res = await fetch(source, { signal: AbortSignal.timeout(60_000) });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) throw new Error(`Photo ${source.pathname}: ${res.status} ${type}`);
  const filename = decodeURIComponent(source.pathname.split("/").pop() || "foto");
  const asset = await client.assets.upload("image", Buffer.from(await res.arrayBuffer()), { filename, contentType: type });
  uploaded.set(url, asset._id);
  return asset._id;
}

const imageOf = async (url: string) => ({ asset: { _type: "reference" as const, _ref: await upload(url) } });

async function bodyOf(nodes: PtNode[]) {
  const out: Record<string, unknown>[] = [];
  for (const node of nodes) {
    if (node._type !== "contentImage") out.push({ ...node });
    else {
      const { url, ...rest } = node;
      out.push({ ...rest, ...(await imageOf(url)) });
    }
  }
  return out;
}

const posts = await readPosts();
const existing = new Set(await client.fetch<string[]>(`*[_type in ["blogPost", "blogCategory"]]._id`));
let created = 0;

for (const [i, c] of BLOG_CATEGORIES.entries()) {
  const _id = `blogCategory-${c.slug}`;
  const state = existing.has(_id) ? "zaten var" : WRITE ? "eklendi" : "eklenecek";
  console.log(`kategori  ${state.padEnd(9)} ${c.name}`);
  if (!WRITE || existing.has(_id)) continue;
  const en = CATEGORY_EN[c.slug]!;
  await client.createIfNotExists({
    _id,
    _type: "blogCategory",
    name: { _type: "localizedString", tr: c.name, en: en.name },
    slug: { _type: "localizedSlug", tr: { _type: "slug", current: c.slug }, en: { _type: "slug", current: en.slug } },
    description: { _type: "localizedText", tr: c.description, en: en.description },
    order: (i + 1) * 10,
  });
  created += 1;
}

for (const post of posts) {
  const _id = `blogPost-tr-${post.slug}`;
  const nodes = markdownToPortableText(post.body);
  const photos = nodes.filter((n) => n._type === "contentImage").length + (post.coverImageUrl ? 1 : 0);
  const isKnown = existing.has(_id) || existing.has(`drafts.${_id}`);
  const missingAlt = post.coverImageUrl && !post.coverImageAlt ? ", kapak tarifi yok" : "";
  console.log(`yazı      ${(isKnown ? "zaten var" : WRITE ? "eklendi" : "eklenecek").padEnd(9)} /blog/${post.slug} (${nodes.length} blok, ${photos} fotoğraf${missingAlt})`);
  if (!WRITE || isKnown) continue;
  await client.createIfNotExists({
    _id,
    _type: "blogPost",
    language: "tr",
    title: post.title,
    slug: { _type: "slug", current: post.slug },
    excerpt: post.excerpt,
    ...(post.coverImageUrl
      ? { coverImage: { _type: "contentImage", ...(await imageOf(post.coverImageUrl)), ...(post.coverImageAlt ? { alt: post.coverImageAlt } : {}) } }
      : {}),
    body: await bodyOf(nodes),
    category: { _type: "reference", _ref: `blogCategory-${post.category}` },
    publishedAt: post.publishedAt ?? post.updatedAt,
    authorName: post.authorName,
    featured: post.featured,
    seo: { _type: "seo", noIndex: false, ...(post.seoTitle ? { title: post.seoTitle } : {}), ...(post.seoDescription ? { description: post.seoDescription } : {}) },
  });
  created += 1;
}
console.log(WRITE ? `${created} belge eklendi.` : "Deneme: hiçbir şey yazılmadı. Yazmak için --write ekle.");
