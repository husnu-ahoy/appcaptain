import { defineField, defineType, type SlugIsUniqueValidator } from "sanity";
import { BLOG_SLUG_RE, CMS_DEFAULT_LANGUAGE, CMS_LANGUAGES, slugifyBlog } from "@ahoy/shared";
import { API_VERSION } from "../../env";

/** One short text per language, for small documents such as categories. The site's main language is required. */
export const localizedString = defineType({
  name: "localizedString",
  title: "Metin",
  type: "object",
  fields: CMS_LANGUAGES.map(({ id, title }) =>
    defineField({
      name: id,
      title,
      type: "string",
      validation: (rule) => (id === CMS_DEFAULT_LANGUAGE ? rule.required().max(80) : rule.max(80)),
    })
  ),
});

export const localizedText = defineType({
  name: "localizedText",
  title: "Metin",
  type: "object",
  fields: CMS_LANGUAGES.map(({ id, title }) => defineField({ name: id, title, type: "text", rows: 2, validation: (rule) => rule.max(300) })),
});

/** No other document of the same type may use this address in this language. */
const uniqueIn =
  (language: string): SlugIsUniqueValidator =>
  async (slug, { document, getClient }) => {
    const id = document?._id.replace(/^drafts\./, "");
    const taken = await getClient({ apiVersion: API_VERSION })
      .withConfig({ perspective: "raw" })
      .fetch<number>(`count(*[_type == $type && slug.${language}.current == $slug && !(_id in [$id, "drafts." + $id])])`, {
        type: document?._type,
        slug,
        id,
      });
    return taken === 0;
  };

export const localizedSlug = defineType({
  name: "localizedSlug",
  title: "Adres",
  type: "object",
  fields: CMS_LANGUAGES.map(({ id, title }) =>
    defineField({
      name: id,
      title,
      type: "slug",
      options: {
        source: (doc) => (doc.name as Record<string, string> | undefined)?.[id] ?? "",
        slugify: (text) => slugifyBlog(text),
        isUnique: uniqueIn(id),
      },
      validation: (rule) => [
        rule.custom((value, { document }) => {
          const slug = value?.current;
          const named = Boolean((document?.name as Record<string, string> | undefined)?.[id]);
          if (!slug) return named || id === CMS_DEFAULT_LANGUAGE ? "Adres gerekli: “Oluştur”a bas" : true;
          return BLOG_SLUG_RE.test(slug) ? true : "Yalnızca küçük harf, rakam ve tek tire";
        }),
      ],
    })
  ),
});
