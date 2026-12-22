import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { HomeIcon } from "@sanity/icons/Home";
import { TagIcon } from "@sanity/icons/Tag";
import type { StructureResolver } from "sanity/structure";
import { CMS_LANGUAGES, HOME_PAGE_TYPE } from "@ahoy/shared";
import { API_VERSION } from "./env";

/** The left column. A new area (campaigns, help centre…) becomes a new group beside "Blog". */
export const structure: StructureResolver = (S) =>
  S.list()
    .title("İçerik")
    .items([
      S.listItem().singleton(HOME_PAGE_TYPE).title("Ana sayfa görselleri").icon(HomeIcon),
      S.listItem()
        .title("Blog")
        .icon(DocumentTextIcon)
        .child(
          S.list()
            .title("Blog")
            .items([
              ...CMS_LANGUAGES.map(({ id, title }) =>
                S.listItem()
                  .id(`posts-${id}`)
                  .title(`Yazılar (${title})`)
                  .icon(DocumentTextIcon)
                  .child(
                    S.documentList()
                      .id(`posts-${id}`)
                      .title(`Yazılar (${title})`)
                      .schemaType("blogPost")
                      .apiVersion(API_VERSION)
                      .filter(`_type == "blogPost" && language == $language`)
                      .params({ language: id })
                      .defaultOrdering([{ field: "publishedAt", direction: "desc" }])
                      .initialValueTemplates([S.initialValueTemplateItem(`blogPost-${id}`)])
                  )
              ),
              S.divider(),
              S.documentTypeListItem("blogCategory").title("Kategoriler").icon(TagIcon),
            ])
        ),
    ]);
