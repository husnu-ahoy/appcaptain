import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { defineField, defineType } from "sanity";
import { BLOG_DEFAULT_AUTHOR, BLOG_LIMITS, BLOG_RESERVED_SLUGS, BLOG_SLUG_RE, CMS_LANGUAGES, slugifyBlog } from "@ahoy/shared";
import { API_VERSION } from "../../env";
import { plain } from "../objects/richText";

/** Site paths under /blog and /en/blog that are not posts. */
const RESERVED: readonly string[] = [...BLOG_RESERVED_SLUGS, "category", "search"];

/** A blog post in one language. Its translations are separate posts, linked with the "Translations" menu. */
export const blogPost = defineType({
  name: "blogPost",
  title: "Blog yazısı",
  type: "document",
  icon: DocumentTextIcon,
  groups: [
    { name: "content", title: "Yazı", default: true },
    { name: "settings", title: "Ayarlar" },
    { name: "seo", title: "Arama ve paylaşım" },
  ],
  fields: [
    defineField({ name: "language", type: "string", readOnly: true, hidden: true, validation: (rule) => rule.required() }),
    defineField({
      name: "title",
      title: "Başlık",
      type: "string",
      group: "content",
      validation: (rule) => rule.required().min(5).max(BLOG_LIMITS.title),
    }),
    defineField({
      name: "slug",
      title: "Adres",
      description: "Başlıktan oluşturmak için “Oluştur”a bas. Yayındaki bir yazının adresini değiştirirsen eski bağlantılar çalışmaz.",
      type: "slug",
      group: "content",
      options: {
        source: "title",
        maxLength: BLOG_LIMITS.slug,
        slugify: (text) => slugifyBlog(text),
        // The Turkish and the English post may share an address; two posts of one language may not.
        isUnique: async (slug, { document, getClient }) => {
          const id = document?._id.replace(/^drafts\./, "");
          const taken = await getClient({ apiVersion: API_VERSION })
            .withConfig({ perspective: "raw" })
            .fetch<number>(`count(*[_type == "blogPost" && language == $language && slug.current == $slug && !(_id in [$id, "drafts." + $id])])`, {
              language: document?.language ?? null,
              slug,
              id,
            });
          return taken === 0;
        },
      },
      validation: (rule) =>
        rule.required().custom((value) => {
          const slug = value?.current ?? "";
          if (!BLOG_SLUG_RE.test(slug) || slug.length < 3) return "En az 3 karakter; yalnızca küçük harf, rakam ve tek tire";
          return RESERVED.includes(slug) ? "Bu adres sitede başka bir sayfaya ayrılmış" : true;
        }),
    }),
    defineField({
      name: "excerpt",
      title: "Özet",
      description: "Listelerde ve yazının başında görünür.",
      type: "text",
      rows: 3,
      group: "content",
      validation: (rule) => rule.required().min(20).max(BLOG_LIMITS.excerpt),
    }),
    defineField({
      name: "coverImage",
      title: "Kapak fotoğrafı",
      description: "Yükledikten sonra “Kırp” ile kadrajı ve odak noktasını seç; telefon ve bilgisayarda o nokta görünür kalır.",
      type: "contentImage",
      group: "content",
      validation: (rule) => rule.required().assetRequired(),
    }),
    defineField({
      name: "body",
      title: "Yazı",
      type: "richText",
      group: "content",
      validation: (rule) => [
        rule.required(),
        rule.custom((value) =>
          plain(value).length >= BLOG_LIMITS.minBodyToPublish ? true : `Yazı çok kısa (en az ${BLOG_LIMITS.minBodyToPublish} karakter)`
        ),
      ],
    }),
    defineField({
      name: "category",
      title: "Kategori",
      type: "reference",
      to: [{ type: "blogCategory" }],
      options: { disableNew: true },
      group: "settings",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "publishedAt",
      title: "Yayın tarihi",
      description: "Yazıda görünen tarih; sıralama da buna göre. Geçmiş bir tarih seçebilirsin.",
      type: "datetime",
      options: { dateFormat: "DD.MM.YYYY", timeFormat: "HH:mm" },
      initialValue: () => new Date().toISOString(),
      group: "settings",
      validation: (rule) => [
        rule.required(),
        rule.custom((value) => (value && Date.parse(value) > Date.now() + 60_000 ? "Yayın tarihi ileri bir zaman olamaz" : true)),
      ],
    }),
    defineField({
      name: "authorName",
      title: "Yazar",
      type: "string",
      initialValue: BLOG_DEFAULT_AUTHOR,
      group: "settings",
      validation: (rule) => rule.required().max(BLOG_LIMITS.authorName),
    }),
    defineField({
      name: "featured",
      title: "Blogun en üstünde göster",
      description: "Birden fazla yazıda açıksa en yenisi büyük gösterilir.",
      type: "boolean",
      initialValue: false,
      group: "settings",
    }),
    defineField({ name: "seo", title: "Arama motoru ve paylaşım", type: "seo", group: "seo" }),
  ],
  orderings: [{ title: "Yayın tarihi, yeni önce", name: "publishedDesc", by: [{ field: "publishedAt", direction: "desc" }] }],
  preview: {
    select: { title: "title", category: "category.name.tr", language: "language", media: "coverImage" },
    prepare: ({ title, category, language, media }) => ({
      title: title || "Başlıksız yazı",
      subtitle: [CMS_LANGUAGES.find((l) => l.id === language)?.title, category].filter(Boolean).join(" · "),
      media,
    }),
  },
});
