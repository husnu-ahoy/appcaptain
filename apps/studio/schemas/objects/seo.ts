import { SearchIcon } from "@sanity/icons/Search";
import { defineField, defineType } from "sanity";
import { BLOG_LIMITS } from "@ahoy/shared";

/** Search engines and link previews. Everything is optional: empty fields fall back to the page's own title, summary and photo. */
export const seo = defineType({
  name: "seo",
  title: "Arama motoru ve paylaşım",
  type: "object",
  icon: SearchIcon,
  options: { collapsible: true, collapsed: false },
  fields: [
    defineField({
      name: "title",
      title: "Arama sonucundaki başlık",
      description: "Boş bırakırsan yazının başlığı kullanılır.",
      type: "string",
      validation: (rule) => rule.max(BLOG_LIMITS.seoTitle).warning(`${BLOG_LIMITS.seoTitle} karakterden uzun başlıklar arama sonuçlarında kesilir`),
    }),
    defineField({
      name: "description",
      title: "Arama sonucundaki açıklama",
      description: "Boş bırakırsan özet kullanılır.",
      type: "text",
      rows: 3,
      validation: (rule) => rule.max(BLOG_LIMITS.seoDescription).warning(`${BLOG_LIMITS.seoDescription} karakterden uzun açıklamalar kesilir`),
    }),
    defineField({
      name: "image",
      title: "Paylaşım fotoğrafı",
      description: "WhatsApp, X ve Facebook’ta görünür. Boş bırakırsan kapak fotoğrafı kullanılır.",
      type: "contentImage",
    }),
    defineField({
      name: "noIndex",
      title: "Arama motorlarında gösterme",
      description: "Yazı sitede açık kalır ama Google’da çıkmaz.",
      type: "boolean",
      initialValue: false,
    }),
  ],
});
