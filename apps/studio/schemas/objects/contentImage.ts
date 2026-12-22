import { ImageIcon } from "@sanity/icons/Image";
import { defineField, defineType } from "sanity";

/** A photo with its description, caption, crop and focus point. */
export const contentImage = defineType({
  name: "contentImage",
  title: "Fotoğraf",
  type: "image",
  icon: ImageIcon,
  options: { hotspot: true, accept: "image/jpeg,image/png,image/webp,image/avif" },
  fields: [
    defineField({
      name: "alt",
      title: "Fotoğrafta ne var?",
      description: "Görme engelli okurlar ve arama motorları için kısa bir tarif. Örnek: “Göcek’te demirlemiş ahşap gulet”.",
      type: "string",
      validation: (rule) => [
        rule.max(200).error("En fazla 200 karakter"),
        rule.custom((alt, { parent }) => {
          const hasFile = Boolean((parent as { asset?: unknown } | undefined)?.asset);
          return !hasFile || (typeof alt === "string" && alt.trim()) ? true : "Fotoğrafı kısaca tarif et";
        }),
      ],
    }),
    defineField({
      name: "caption",
      title: "Fotoğraf altı yazısı",
      description: "İsteğe bağlı. Fotoğrafın altında görünür; fotoğrafçının adını da buraya yazabilirsin.",
      type: "string",
      validation: (rule) => rule.max(250),
    }),
  ],
});
