import { test } from "node:test";
import assert from "node:assert/strict";
import { blogInlineText, parseBlogMarkdown } from "../src/blog.ts";
import { markdownToPortableText, portableTextToBlog } from "../src/blog-portable-text.ts";
import { cmsImageUrl, cmsObjectPosition, cmsShareImageUrl, isCmsImageUrl, readCmsImage } from "../src/cms.ts";

const URL_ = "https://cdn.sanity.io/images/abc123/production/0f3a-1000x500.jpg";
const asset = { url: URL_, width: 1000, height: 500 };

test("Markdown posts survive the trip through Sanity's format unchanged", () => {
  const md = [
    "Giriş **kalın *iç içe*** ve [bağlantı](https://example.com/a) metni.",
    "## Başlık",
    "### Alt başlık",
    "## Başlık",
    "- bir\n- iki **kalın**",
    "1. ilk\n2. ikinci",
    "> Söz\n> — Kaptan",
    "> [!not] İpucu\n> Metin [site içi](/blog)",
    "---",
    "Son paragraf.",
  ].join("\n\n");
  assert.deepEqual(portableTextToBlog(markdownToPortableText(md)), parseBlogMarkdown(md));
});

test("importing the same post twice gives the same keys, and keys are unique", () => {
  const md = "## A\n\nmetin\n\n- x\n- y";
  assert.deepEqual(markdownToPortableText(md), markdownToPortableText(md));
  const keys = [...JSON.stringify(markdownToPortableText(md)).matchAll(/"_key":"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(keys).size, keys.length);
});

test("unsafe links lose the link, not the text; unknown and broken blocks are skipped", () => {
  const blocks = portableTextToBlog([
    { _type: "block", style: "normal", markDefs: [{ _type: "link", _key: "l", href: "javascript:alert(1)" }], children: [{ _type: "span", text: "tıkla", marks: ["l"] }] },
    { _type: "block", style: "normal", children: [{ _type: "span", text: "", marks: [] }] },
    { _type: "script", code: "x" },
    null,
    "metin",
  ]);
  assert.deepEqual(blocks, [{ type: "paragraph", inline: [{ t: "text", v: "tıkla" }] }]);
  assert.deepEqual(portableTextToBlog(undefined), []);
});

test("a link with a bold word is one link; Shift+Enter is a line break", () => {
  const [p] = portableTextToBlog([
    {
      _type: "block",
      markDefs: [{ _type: "link", _key: "l", href: "/blog" }],
      children: [
        { _type: "span", text: "bir ", marks: ["l"] },
        { _type: "span", text: "iki", marks: ["strong", "l"] },
        { _type: "span", text: "\nüç", marks: [] },
      ],
    },
  ]);
  assert.ok(p?.type === "paragraph");
  assert.deepEqual(p.inline.map((n) => n.t), ["link", "br", "text"]);
  assert.equal(blogInlineText(p.inline), "bir iki üç");
});

test("images keep size, caption and crop; a missing file drops the block", () => {
  const [image] = portableTextToBlog([{ _type: "contentImage", alt: "Koy", caption: "Not", asset, crop: { left: 0.1, right: 0.4, top: 0, bottom: 0 } }]);
  assert.deepEqual(image, { type: "image", src: `${URL_}?rect=100,0,500,500`, alt: "Koy", caption: "Not", width: 500, height: 500 });
  assert.deepEqual(portableTextToBlog([{ _type: "contentImage", alt: "x" }]), []);
});

test("only Sanity's own image addresses count", () => {
  assert.ok(isCmsImageUrl(URL_));
  for (const bad of ["https://cdn.sanity.io.evil.com/images/a/b/c.jpg", "http://cdn.sanity.io/images/a/b/c.jpg", "https://cdn.sanity.io/files/a/b/c.pdf", "/home/a.webp", ""])
    assert.ok(!isCmsImageUrl(bad), bad);
});

test("image addresses: size, crop and focus", () => {
  const image = readCmsImage({ alt: "a", asset, crop: { left: 0.5, right: 0, top: 0, bottom: 0 }, hotspot: { x: 0.75, y: 0.2 } })!;
  assert.deepEqual(image.focus, { x: 0.5, y: 0.2 });
  assert.equal(cmsObjectPosition(image.focus), "50% 20%");
  const sized = new URL(cmsImageUrl(image.src, 640));
  assert.equal(sized.searchParams.get("rect"), "500,0,500,500");
  assert.equal(sized.searchParams.get("w"), "640");
  assert.equal(sized.searchParams.get("fit"), "max");
  const share = new URL(cmsShareImageUrl(image));
  assert.equal(`${share.searchParams.get("w")}x${share.searchParams.get("h")}`, "1200x630");
  assert.equal(share.searchParams.get("fp-x"), "0.500");
});
