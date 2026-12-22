import { TagIcon } from "@sanity/icons/Tag";
import { defineField, defineType } from "sanity";

/** A blog category: one document for all languages. Without an English name and address it does not show on the English blog. */
export const blogCategory = defineType({
  name: "blogCategory",
  title: "Blog kategorisi",
  type: "document",
  icon: TagIcon,
  fields: [
    defineField({ name: "name", title: "Ad", type: "localizedString", validation: (rule) => rule.required() }),
    defineField({
      name: "slug",
      title: "Adres",
      description: "ahoyboat.com/blog/kategori/… Yayındaki bir kategorinin adresini değiştirirsen eski bağlantılar çalışmaz.",
      type: "localizedSlug",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "description", title: "Kısa açıklama", description: "Kategori sayfasının başında ve arama sonuçlarında görünür.", type: "localizedText" }),
    defineField({ name: "order", title: "Sıra", description: "Menüde küçük sayı önce gelir.", type: "number", initialValue: 100, validation: (rule) => rule.integer() }),
  ],
  orderings: [{ title: "Menü sırası", name: "order", by: [{ field: "order", direction: "asc" }] }],
  preview: { select: { title: "name.tr", subtitle: "slug.tr.current" } },
});
