import { blogHeadingId, blogInlineText, parseBlogMarkdown, safeBlogHref, type BlogBlock, type BlogInline } from "./blog";
import { readCmsImage, type CmsImageValue } from "./cms";

/**
 * Sanity's rich text (Portable Text) ↔ the blocks the blog pages draw (BlogBlock).
 *
 * portableTextToBlog: posts written in the Studio look exactly like the ones from the old
 * editor, because both end in the same blocks and the same components.
 * markdownToPortableText: moves the existing Markdown posts into Sanity.
 *
 * The names below are the ones in apps/studio/schemas/objects/richText.ts.
 */

export interface PtSpan {
  _type: "span";
  _key: string;
  text: string;
  marks: string[];
}
export interface PtLink {
  _type: "link";
  _key: string;
  href: string;
}
export interface PtTextBlock {
  _type: "block";
  _key: string;
  style: string;
  listItem?: "bullet" | "number";
  level?: number;
  markDefs: PtLink[];
  children: PtSpan[];
}
export interface PtQuote {
  _type: "quote";
  _key: string;
  text: PtTextBlock[];
  cite?: string;
}
export interface PtNote {
  _type: "note";
  _key: string;
  title?: string;
  text: PtTextBlock[];
}
export interface PtDivider {
  _type: "divider";
  _key: string;
}
/** An image that still has to be uploaded: the import script swaps `url` for the asset. */
export interface PtImportImage {
  _type: "contentImage";
  _key: string;
  url: string;
  alt: string;
  caption?: string;
}
export type PtNode = PtTextBlock | PtQuote | PtNote | PtDivider | PtImportImage;

/* --------------------------- Sanity → the website -------------------------- */

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): Loose[] => (Array.isArray(v) ? v.filter(isObject) : []);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

function inlineOf(block: Loose): BlogInline[] {
  const links = new Map(list(block.markDefs).map((d) => [str(d._key), d]));
  const out: BlogInline[] = [];
  for (const span of list(block.children)) {
    const text = str(span.text);
    if (!text) continue;
    // Shift+Enter in the editor is a line break.
    let nodes: BlogInline[] = text
      .split("\n")
      .flatMap((v, i): BlogInline[] => [...(i > 0 ? [{ t: "br" as const }] : []), ...(v ? [{ t: "text" as const, v }] : [])]);
    const marks = Array.isArray(span.marks) ? span.marks.map(str) : [];
    if (marks.includes("em")) nodes = [{ t: "em", c: nodes }];
    if (marks.includes("strong")) nodes = [{ t: "strong", c: nodes }];
    const def = marks.map((m) => links.get(m)).find((d) => d?._type === "link");
    const safe = def ? safeBlogHref(str(def.href)) : null;
    if (safe) {
      const last = out[out.length - 1];
      // A link with bold words inside is several spans but one link.
      if (last?.t === "link" && last.href === safe.href) last.c.push(...nodes);
      else out.push({ t: "link", ...safe, c: nodes });
    } else out.push(...nodes);
  }
  return out;
}

const paragraphsOf = (value: unknown): BlogInline[][] =>
  list(value)
    .filter((b) => b._type === "block")
    .map(inlineOf)
    .filter((p) => blogInlineText(p).trim());

export function portableTextToBlog(value: unknown): BlogBlock[] {
  const blocks: BlogBlock[] = [];
  const usedIds = new Map<string, number>();
  let openList: Extract<BlogBlock, { type: "list" }> | null = null;

  for (const node of list(value)) {
    if (node._type === "block") {
      const inline = inlineOf(node);
      const text = blogInlineText(inline).trim();
      if (node.listItem === "bullet" || node.listItem === "number") {
        if (!text) continue;
        const ordered = node.listItem === "number";
        if (!openList || openList.ordered !== ordered) {
          openList = { type: "list", ordered, items: [] };
          blocks.push(openList);
        }
        openList.items.push(inline);
        continue;
      }
      openList = null;
      // An empty line in the editor is not a paragraph.
      if (!text) continue;
      if (node.style === "h2" || node.style === "h3") {
        const base = blogHeadingId(text);
        const seen = usedIds.get(base) ?? 0;
        usedIds.set(base, seen + 1);
        blocks.push({ type: "heading", level: node.style === "h3" ? 3 : 2, id: seen ? `${base}-${seen + 1}` : base, text, inline });
      } else blocks.push({ type: "paragraph", inline });
      continue;
    }
    openList = null;
    if (node._type === "contentImage") {
      const image = readCmsImage(node as CmsImageValue);
      if (image)
        blocks.push({
          type: "image",
          src: image.src,
          alt: image.alt,
          width: image.width,
          height: image.height,
          ...(image.caption ? { caption: image.caption } : {}),
        });
    } else if (node._type === "quote") {
      const paragraphs = paragraphsOf(node.text);
      const cite = str(node.cite).trim();
      if (paragraphs.length) blocks.push({ type: "quote", paragraphs, ...(cite ? { cite } : {}) });
    } else if (node._type === "note") {
      const paragraphs = paragraphsOf(node.text);
      const title = str(node.title).trim();
      if (paragraphs.length) blocks.push({ type: "note", ...(title ? { title } : {}), paragraphs });
    } else if (node._type === "divider") blocks.push({ type: "hr" });
  }
  return blocks;
}

/* --------------------------- Markdown → Sanity --------------------------- */

export function markdownToPortableText(markdown: string): PtNode[] {
  let n = 0;
  // Counted, not random: importing the same post twice gives the same document.
  const key = () => `k${(n += 1).toString(36).padStart(4, "0")}`;

  const textBlock = (inline: BlogInline[], extra: Partial<PtTextBlock> = {}): PtTextBlock => {
    const markDefs: PtLink[] = [];
    const children: PtSpan[] = [];
    const walk = (nodes: BlogInline[], marks: string[]) => {
      for (const node of nodes) {
        if (node.t === "text") children.push({ _type: "span", _key: key(), text: node.v, marks });
        else if (node.t === "br") children.push({ _type: "span", _key: key(), text: "\n", marks });
        else if (node.t === "link") {
          const def: PtLink = { _type: "link", _key: key(), href: node.href };
          markDefs.push(def);
          walk(node.c, [...marks, def._key]);
        } else walk(node.c, marks.includes(node.t) ? marks : [...marks, node.t]);
      }
    };
    walk(inline, []);
    if (children.length === 0) children.push({ _type: "span", _key: key(), text: "", marks: [] });
    return { _type: "block", _key: key(), style: "normal", markDefs, children, ...extra };
  };

  return parseBlogMarkdown(markdown).flatMap((block): PtNode[] => {
    switch (block.type) {
      case "heading":
        return [textBlock(block.inline, { style: block.level === 3 ? "h3" : "h2" })];
      case "paragraph":
        return [textBlock(block.inline)];
      case "list":
        return block.items.map((item) => textBlock(item, { listItem: block.ordered ? "number" : "bullet", level: 1 }));
      case "quote":
        return [{ _type: "quote", _key: key(), text: block.paragraphs.map((p) => textBlock(p)), ...(block.cite ? { cite: block.cite } : {}) }];
      case "note":
        return [{ _type: "note", _key: key(), text: block.paragraphs.map((p) => textBlock(p)), ...(block.title ? { title: block.title } : {}) }];
      case "image":
        return [{ _type: "contentImage", _key: key(), url: block.src, alt: block.alt, ...(block.caption ? { caption: block.caption } : {}) }];
      case "hr":
        return [{ _type: "divider", _key: key() }];
    }
  });
}
