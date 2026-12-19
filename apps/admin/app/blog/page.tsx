"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Tabs } from "@ahoy/ui";
import { BLOG_CATEGORIES, blogCategory, type BlogPostAdminListItem, type BlogPostStatus } from "@ahoy/shared";
import { api, ApiError, CAPTAIN_MANAGER_ROLES } from "../../lib/api";
import { blogApi } from "../../lib/blog-api";

const STATUS_TABS: { id: "all" | BlogPostStatus; label: string }[] = [
  { id: "all", label: "Tümü" },
  { id: "PUBLISHED", label: "Yayında" },
  { id: "DRAFT", label: "Taslak" },
];

const NO_ACCESS = "Blog yazılarını yönetmek için Admin veya Süper Admin yetkisi gerekiyor.";

const FILTER_CLASS =
  "rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/15";

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });

/** Blog ("Deniz Rehberi"): articles written here and shown on the website under /blog. */
export default function BlogPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [status, setStatus] = useState<"all" | BlogPostStatus>("all");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<BlogPostAdminListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api
      .me()
      .then(({ admin }) => setAllowed(CAPTAIN_MANAGER_ROLES.includes(admin.role)))
      .catch(() => setAllowed(false));
  }, []);

  // Search waits for a short pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    blogApi
      .list({ status: status === "all" ? undefined : status, category: category || undefined, q: query || undefined })
      .then((res) => {
        if (!alive) return;
        setItems(res.items);
        setError(null);
      })
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError && err.status === 403) setAllowed(false);
        else setError(err instanceof ApiError && (err.status < 500 || err.code === "BLOG_NOT_READY") ? err.message : "Yazılar yüklenemedi.");
      });
    return () => {
      alive = false;
    };
  }, [allowed, status, category, query]);

  async function preview(id: string) {
    setBusy(id);
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await blogApi.previewLink(id);
      if (tab) tab.location.href = url;
      else window.open(url, "_blank", "noopener");
    } catch (err) {
      tab?.close();
      alert(err instanceof ApiError ? err.message : "Önizleme bağlantısı alınamadı");
    } finally {
      setBusy(null);
    }
  }

  const filtered = status !== "all" || category !== "" || query !== "";

  return (
    <div className="max-w-[1100px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">Blog</h1>
          <p className="mt-1 max-w-[680px] text-sm text-gray-500">
            Deniz Rehberi yazıları. Yeni yazılar taslak olarak başlar; yayınlananlar sitede ahoyboat.com/blog altında görünür.
          </p>
        </div>
        {allowed ? (
          <Link href="/blog/new" className="whitespace-nowrap rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600">
            + Yeni yazı
          </Link>
        ) : null}
      </div>

      {allowed === false ? (
        <Alert variant="warning">{NO_ACCESS}</Alert>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs items={STATUS_TABS} activeId={status} onChange={(next) => setStatus(next as "all" | BlogPostStatus)} />
            <div className="flex min-w-0 flex-1 flex-wrap justify-end gap-2">
              <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kategori" className={FILTER_CLASS}>
                <option value="">Tüm kategoriler</option>
                {BLOG_CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Başlıkta ara"
                aria-label="Yazı ara"
                className={`${FILTER_CLASS} w-full min-w-0 sm:w-64`}
              />
            </div>
          </div>

          {error ? (
            <Alert>{error}</Alert>
          ) : !items || allowed === null ? (
            <div className="py-12 text-center text-gray-400">Yükleniyor…</div>
          ) : items.length === 0 ? (
            <div className="rounded-card border border-gray-200/70 bg-white p-8 text-center text-sm text-gray-500 shadow-card">
              {filtered ? (
                <>
                  Bu seçime uyan yazı yok.{" "}
                  <button
                    type="button"
                    className="font-semibold text-brand-600 hover:underline"
                    onClick={() => {
                      setStatus("all");
                      setCategory("");
                      setSearch("");
                      setQuery("");
                    }}
                  >
                    Filtreleri temizle
                  </button>
                </>
              ) : (
                <>Henüz yazı yok. İlk yazıyı yazmak için “Yeni yazı”ya bas.</>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-card border border-gray-200/70 bg-white shadow-card">
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200/70 bg-cream-100/60 text-[12.5px] font-semibold text-gray-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Yazı</th>
                    <th className="hidden px-4 py-3 text-left lg:table-cell">Kategori</th>
                    <th className="px-4 py-3 text-left">Durum</th>
                    <th className="px-4 py-3 text-left">Tarih</th>
                    <th className="hidden px-4 py-3 text-left lg:table-cell">Okuma</th>
                    <th className="px-4 py-3 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.map((p) => {
                    const isPublished = p.status === "PUBLISHED";
                    const categoryName = blogCategory(p.category)?.name ?? p.category;
                    return (
                      <tr key={p.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {p.coverImageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.coverImageUrl} alt="" className="h-12 w-[72px] shrink-0 rounded-lg bg-gray-100 object-cover" />
                            ) : (
                              <div className="grid h-12 w-[72px] shrink-0 place-items-center rounded-lg bg-gray-100 text-[10.5px] text-gray-400">Kapak yok</div>
                            )}
                            <div className="min-w-0">
                              <Link href={`/blog/${p.id}`} className="line-clamp-2 font-medium text-gray-900 hover:underline">
                                {p.title}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-400">
                                <span className="truncate">/blog/{p.slug}</span>
                                <span className="lg:hidden">· {categoryName}</span>
                                {p.featured ? <span className="rounded-full bg-accent-50 px-1.5 py-px text-[11px] font-semibold text-accent-700">Öne çıkan</span> : null}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-4 py-3 text-gray-600 lg:table-cell">{categoryName}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${isPublished ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                            {isPublished ? "Yayında" : "Taslak"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="text-gray-700">{shortDate(isPublished && p.publishedAt ? p.publishedAt : p.updatedAt)}</div>
                          <div className="text-[11.5px] text-gray-400">{isPublished && p.publishedAt ? "yayınlandı" : "son düzenleme"}</div>
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-3 text-gray-500 lg:table-cell">{p.readingMinutes} dk</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <Link href={`/blog/${p.id}`} className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100">
                              Düzenle
                            </Link>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => void preview(p.id)}
                              className="rounded-md bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50"
                            >
                              Önizle
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
