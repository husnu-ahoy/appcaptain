import { blogCategory } from "./documents/blogCategory";
import { blogPost } from "./documents/blogPost";
import { homePage } from "./documents/homePage";
import { contentImage } from "./objects/contentImage";
import { localizedSlug, localizedString, localizedText } from "./objects/localized";
import { note, quote, divider, richText } from "./objects/richText";
import { seo } from "./objects/seo";

/** Reusable parts for any content type. */
const objects = [contentImage, localizedString, localizedText, localizedSlug, richText, quote, note, divider, seo];

export const schemaTypes = [homePage, blogPost, blogCategory, ...objects];

/** Types with one document per language, linked to each other as translations. */
export const TRANSLATED_TYPES = ["blogPost"];
