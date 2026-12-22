import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blogDay,
  BLOG_CATEGORIES,
  blogOutline,
  blogPostInputSchema,
  blogPublishProblems,
  blogReadingMinutes,
  isBlogCategory,
  parseBlogInline,
  parseBlogMarkdown,
  safeBlogHref,
  slugifyBlog,
} from "../src/blog.ts";

test("categories have unique, URL-safe slugs", () => {
  const slugs = BLOG_CATEGORIES.map((c) => c.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const s of slugs) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(isBlogCategory("denizcilik"));
  assert.ok(!isBlogCategory("rota"));
});

test("slugs are Turkish-aware and drop apostrophes", () => {
  assert.equal(slugifyBlog("Göcek'te 3 gün: koy koy rota"), "gocekte-3-gun-koy-koy-rota");
  assert.equal(slugifyBlog("  İLK KEZ Yelkenli  "), "ilk-kez-yelkenli");
  assert.equal(slugifyBlog("x".repeat(200)).length, 90);
});

test("input: defaults, trimming and category check", () => {
  const ok = blogPostInputSchema.parse({
    slug: "ege-koylari",
    title: "  Ege'nin koyları  ",
    excerpt: "Kısa ama yeterince uzun bir özet metni.",
    category: "rota-onerileri",
    authorName: "",
    seoTitle: "",
  });
  assert.equal(ok.title, "Ege'nin koyları");
  assert.equal(ok.authorName, "Ahoy Boat");
  assert.equal(ok.seoTitle, undefined);
  assert.equal(ok.body, "");
  assert.equal(ok.featured, false);
  assert.ok(!blogPostInputSchema.safeParse({ ...ok, category: "yok" }).success);
  assert.ok(!blogPostInputSchema.safeParse({ ...ok, slug: "Büyük Harf" }).success);
  assert.ok(!blogPostInputSchema.safeParse({ ...ok, slug: "kategori" }).success);
});

test("publish date: today or earlier, a real day, optional", () => {
  const base = { slug: "ege-koylari", title: "Ege'nin koyları", excerpt: "Kısa ama yeterince uzun bir özet metni.", category: "rota-onerileri" };
  const on = (publishedOn: unknown) => blogPostInputSchema.safeParse({ ...base, publishedOn }).success;
  assert.ok(on("2024-02-29") && on(blogDay(new Date())) && on(null) && on(undefined));
  assert.ok(!on("2023-02-29") && !on("2024-13-01") && !on("1999-12-31") && !on("01.05.2024") && !on(""));
  assert.ok(!on(blogDay(new Date(Date.now() + 36 * 3600_000))), "no future dates");
  assert.equal(blogDay("2026-05-01T21:30:00Z"), "2026-05-02", "the day in Turkey");
});

test("publish problems list what is missing", () => {
  const problems = blogPublishProblems({ title: "Başlık burada", excerpt: "kısa", body: "az", coverImageUrl: null });
  assert.equal(problems.length, 3);
  assert.deepEqual(
    blogPublishProblems({ title: "Başlık burada", excerpt: "Yeterince uzun bir özet.", body: "kelime ".repeat(80), coverImageUrl: "https://x/y.jpg" }),
    [],
  );
});

test("reading time is about 200 words a minute", () => {
  assert.equal(blogReadingMinutes(""), 1);
  assert.equal(blogReadingMinutes("kelime ".repeat(1000)), 5);
});

test("links: only safe schemes survive", () => {
  assert.deepEqual(safeBlogHref("/tekne-kiralama"), { href: "/tekne-kiralama", external: false });
  assert.equal(safeBlogHref("//evil.com"), null);
  assert.equal(safeBlogHref("javascript:alert(1)"), null);
  assert.equal(safeBlogHref("data:text/html,x"), null);
  assert.equal(safeBlogHref("https://www.ahoyboat.com/blog")?.external, false);
  assert.equal(safeBlogHref("https://example.com")?.external, true);
  const nodes = parseBlogInline("bak [buraya](javascript:alert(1)) lütfen");
  assert.ok(nodes.every((n) => n.t !== "link"));
});

test("inline marks", () => {
  assert.deepEqual(parseBlogInline("**kalın** ve *eğik* ve snake_case_ad"), [
    { t: "strong", c: [{ t: "text", v: "kalın" }] },
    { t: "text", v: " ve " },
    { t: "em", c: [{ t: "text", v: "eğik" }] },
    { t: "text", v: " ve snake_case_ad" },
  ]);
  assert.deepEqual(parseBlogInline("2 * 3 = 6"), [{ t: "text", v: "2 * 3 = 6" }]);
  assert.deepEqual(parseBlogInline("\\*yıldız\\*"), [{ t: "text", v: "*yıldız*" }]);
  const [link] = parseBlogInline("[Göcek](/tekne-kiralama/gocek)");
  assert.equal(link?.t, "link");
});

test("blocks: headings, lists, quotes, notes, images, dividers", () => {
  const md = [
    "# Büyük başlık",
    "",
    "Bir paragraf",
    "iki satır.",
    "## Hazırlık",
    "- güneş kremi",
    "- şapka",
    "  uzun satır",
    "",
    "1. bir",
    "2. iki",
    "",
    "> Deniz her şeyin üstündedir.",
    "> — Kaptan Ali",
    "",
    "> [!not] Bilmeden önce",
    "> Lisans gerekmez.",
    "",
    '![Gulet](https://cdn.example.com/a.jpg "Göcek koyları")',
    "![kötü](http://insecure.example.com/a.jpg)",
    "---",
    "## Hazırlık",
  ].join("\n");
  const blocks = parseBlogMarkdown(md);
  assert.deepEqual(
    blocks.map((b) => b.type),
    ["heading", "paragraph", "heading", "list", "list", "quote", "note", "image", "hr", "heading"],
  );
  assert.equal(blocks[0]!.type === "heading" && blocks[0]!.level, 2);
  assert.deepEqual(blocks[1], { type: "paragraph", inline: [{ t: "text", v: "Bir paragraf iki satır." }] });
  const list = blocks[3]!;
  assert.ok(list.type === "list" && !list.ordered && list.items.length === 2);
  assert.deepEqual(list.type === "list" && list.items[1], [{ t: "text", v: "şapka uzun satır" }]);
  const quote = blocks[5]!;
  assert.ok(quote.type === "quote" && quote.cite === "Kaptan Ali" && quote.paragraphs.length === 1);
  const note = blocks[6]!;
  assert.ok(note.type === "note" && note.title === "Bilmeden önce");
  const image = blocks[7]!;
  assert.ok(image.type === "image" && image.caption === "Göcek koyları");
  assert.deepEqual(
    blogOutline(blocks).map((h) => h.id),
    ["buyuk-baslik", "hazirlik", "hazirlik-2"],
  );
});

test("raw HTML stays text", () => {
  const blocks = parseBlogMarkdown("<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>");
  assert.deepEqual(blocks, [
    { type: "paragraph", inline: [{ t: "text", v: "<script>alert(1)</script>" }] },
    { type: "paragraph", inline: [{ t: "text", v: "<img src=x onerror=alert(1)>" }] },
  ]);
});
