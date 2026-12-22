"use client";

import { Fragment, useMemo } from "react";
import { BLOG_DEFAULT_AUTHOR, blogCategory, parseBlogMarkdown, type BlogBlock, type BlogInline } from "@ahoy/shared";

/**
 * The post as the website will show it, drawn from parseBlogMarkdown's blocks with
 * React elements only (nothing in a post is ever inserted as HTML). Links open in a
 * new tab so the editor is never left by accident; site paths point at the website.
 */

const SITE = "https://www.ahoyboat.com";

function hrefFor(href: string): { href: string; newTab: boolean } {
  if (href.startsWith("#")) return { href, newTab: false };
  if (href.startsWith("/")) return { href: `${SITE}${href}`, newTab: true };
  return { href, newTab: true };
}

function Inline({ nodes }: { nodes: BlogInline[] }) {
  return (
    <>
      {nodes.map((node, i) => {
        if (node.t === "text") return <Fragment key={i}>{node.v}</Fragment>;
        if (node.t === "br") return <br key={i} />;
        if (node.t === "strong")
          return (
            <strong key={i} className="font-bold text-ink">
              <Inline nodes={node.c} />
            </strong>
          );
        if (node.t === "em")
          return (
            <em key={i}>
              <Inline nodes={node.c} />
            </em>
          );
        const link = hrefFor(node.href);
        return (
          <a
            key={i}
            href={link.href}
            {...(link.newTab ? { target: "_blank", rel: node.external ? "noopener noreferrer nofollow" : "noopener noreferrer" } : {})}
            className="font-semibold text-brand-600 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-500"
          >
            <Inline nodes={node.c} />
          </a>
        );
      })}
    </>
  );
}

function Block({ block }: { block: BlogBlock }) {
  switch (block.type) {
    case "heading":
      return block.level === 2 ? (
        <h2 id={block.id} className="mt-9 scroll-mt-24 text-[23px] font-extrabold leading-tight text-ink">
          <Inline nodes={block.inline} />
        </h2>
      ) : (
        <h3 id={block.id} className="mt-7 scroll-mt-24 text-[18.5px] font-bold leading-snug text-ink">
          <Inline nodes={block.inline} />
        </h3>
      );
    case "paragraph":
      return (
        <p className="mt-4 text-[16.5px] leading-[1.75] text-gray-800">
          <Inline nodes={block.inline} />
        </p>
      );
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag className={`mt-4 space-y-1.5 pl-6 text-[16.5px] leading-[1.7] text-gray-800 ${block.ordered ? "list-decimal" : "list-disc"} marker:text-accent-500`}>
          {block.items.map((item, i) => (
            <li key={i} className="pl-1">
              <Inline nodes={item} />
            </li>
          ))}
        </Tag>
      );
    }
    case "quote":
      return (
        <blockquote className="my-7 border-l-4 border-accent-400 pl-5">
          {block.paragraphs.map((p, i) => (
            <p key={i} className="mt-2 text-[19px] font-medium leading-relaxed text-ink first:mt-0">
              <Inline nodes={p} />
            </p>
          ))}
          {block.cite ? <footer className="mt-3 text-sm font-semibold text-gray-500">— {block.cite}</footer> : null}
        </blockquote>
      );
    case "note":
      return (
        <aside className="my-6 rounded-2xl border border-accent-100 bg-accent-50 px-5 py-4">
          {block.title ? <p className="text-[15px] font-bold text-accent-700">{block.title}</p> : null}
          {block.paragraphs.map((p, i) => (
            <p key={i} className="mt-1.5 text-[15.5px] leading-relaxed text-gray-800">
              <Inline nodes={p} />
            </p>
          ))}
        </aside>
      );
    case "image":
      return (
        <figure className="my-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={block.src} alt={block.alt} loading="lazy" className="w-full rounded-2xl bg-gray-100 object-cover" />
          {block.caption ? <figcaption className="mt-2 text-center text-[13.5px] text-gray-500">{block.caption}</figcaption> : null}
        </figure>
      );
    case "hr":
      return <hr className="my-9 border-gray-200" />;
  }
}

export function BlogBody({ body }: { body: string }) {
  const blocks = useMemo(() => parseBlogMarkdown(body), [body]);
  if (blocks.length === 0) return <p className="mt-6 text-[15px] text-gray-400">Yazının metni burada görünecek.</p>;
  return (
    <div className="[&>*:first-child]:mt-0">
      {blocks.map((block, i) => (
        <Block key={i} block={block} />
      ))}
    </div>
  );
}

export interface BlogPreviewProps {
  title: string;
  excerpt: string;
  body: string;
  category: string;
  authorName: string;
  readingMinutes: number;
  coverImageUrl: string | null;
  coverImageAlt: string;
}

/** The article page's top (category, title, excerpt, cover) followed by the body. */
export function BlogPreview(props: BlogPreviewProps) {
  const category = blogCategory(props.category);
  return (
    <article className="mx-auto max-w-[680px]">
      <p className="text-[12.5px] font-bold uppercase tracking-wider text-accent-600">{category?.name ?? "Kategori seçilmedi"}</p>
      <h1 className={`mt-2 text-[30px] font-extrabold leading-[1.15] tracking-tight ${props.title.trim() ? "text-ink" : "text-gray-300"}`}>
        {props.title.trim() || "Yazının başlığı"}
      </h1>
      {props.excerpt.trim() ? <p className="mt-3 text-[18px] leading-relaxed text-gray-600">{props.excerpt}</p> : null}
      <p className="mt-4 text-[13.5px] font-medium text-gray-500">
        {props.authorName.trim() || BLOG_DEFAULT_AUTHOR} · {props.readingMinutes} dk okuma
      </p>
      {props.coverImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={props.coverImageUrl} alt={props.coverImageAlt} className="mt-6 aspect-[16/9] w-full rounded-2xl bg-gray-100 object-cover" />
      ) : null}
      <div className="mt-8">
        <BlogBody body={props.body} />
      </div>
    </article>
  );
}
