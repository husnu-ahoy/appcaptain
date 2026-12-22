import { BlockquoteIcon } from "@sanity/icons/Blockquote";
import { InfoOutlineIcon } from "@sanity/icons/InfoOutline";
import { RemoveIcon } from "@sanity/icons/Remove";
import { defineArrayMember, defineField, defineType } from "sanity";
import { safeBlogHref } from "@ahoy/shared";

/**
 * Rich text. The site draws exactly what is offered here, so nothing can be written that
 * would not show (packages/shared/src/blog-portable-text.ts turns it into page blocks).
 */

const link = {
  name: "link",
  title: "Bağlantı",
  type: "object",
  fields: [
    defineField({
      name: "href",
      title: "Adres",
      description: "https://… ya da site içi: /tekne-kiralama",
      type: "string",
      validation: (rule) =>
        rule
          .required()
          .custom((href) => (!href || safeBlogHref(href) ? true : "https://, /sayfa, mailto: ya da tel: ile başlayan geçerli bir adres yaz")),
    }),
  ],
};

const marks = {
  decorators: [
    { title: "Kalın", value: "strong" },
    { title: "İtalik", value: "em" },
  ],
  annotations: [link],
};

/** Plain paragraphs, inside quotes and tips. */
const paragraphs = defineArrayMember({ type: "block", styles: [{ title: "Metin", value: "normal" }], lists: [], marks });

export const quote = defineType({
  name: "quote",
  title: "Alıntı",
  type: "object",
  icon: BlockquoteIcon,
  fields: [
    defineField({ name: "text", title: "Söz", type: "array", of: [paragraphs], validation: (rule) => rule.required() }),
    defineField({ name: "cite", title: "Kimin sözü?", type: "string" }),
  ],
  preview: { select: { blocks: "text", subtitle: "cite" }, prepare: ({ blocks, subtitle }) => ({ title: plain(blocks) || "Alıntı", subtitle }) },
});

export const note = defineType({
  name: "note",
  title: "Not kutusu",
  type: "object",
  icon: InfoOutlineIcon,
  fields: [
    defineField({ name: "title", title: "Başlık", type: "string", placeholder: "İpucu", validation: (rule) => rule.max(80) }),
    defineField({ name: "text", title: "Metin", type: "array", of: [paragraphs], validation: (rule) => rule.required() }),
  ],
  preview: { select: { blocks: "text", title: "title" }, prepare: ({ blocks, title }) => ({ title: title || "Not", subtitle: plain(blocks) }) },
});

export const divider = defineType({
  name: "divider",
  title: "Ayırıcı çizgi",
  type: "object",
  icon: RemoveIcon,
  // Sanity needs a field; this one is never shown.
  fields: [defineField({ name: "style", type: "string", hidden: true, initialValue: "line" })],
  preview: { prepare: () => ({ title: "Ayırıcı çizgi" }) },
});

export const richText = defineType({
  name: "richText",
  title: "Zengin metin",
  type: "array",
  of: [
    defineArrayMember({
      type: "block",
      styles: [
        { title: "Metin", value: "normal" },
        { title: "Başlık", value: "h2" },
        { title: "Alt başlık", value: "h3" },
      ],
      lists: [
        { title: "Madde işaretli", value: "bullet" },
        { title: "Numaralı", value: "number" },
      ],
      marks,
    }),
    defineArrayMember({ type: "contentImage" }),
    defineArrayMember({ type: "quote" }),
    defineArrayMember({ type: "note" }),
    defineArrayMember({ type: "divider" }),
  ],
});

/** The text of rich text blocks, for list previews and length checks. */
export function plain(value: unknown): string {
  if (!Array.isArray(value)) return "";
  return value
    .flatMap((block: { children?: { text?: string }[] }) => (Array.isArray(block?.children) ? [block.children.map((c) => c.text ?? "").join("")] : []))
    .join(" ")
    .trim();
}
