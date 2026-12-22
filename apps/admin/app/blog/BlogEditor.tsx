"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Button, Field, FontAwesomeIcon, Input, Label, Select, Textarea, cn, faCircleCheck, faCircleXmark } from "@ahoy/ui";
import {
  BLOG_CATEGORIES,
  BLOG_DEFAULT_AUTHOR,
  BLOG_LIMITS,
  blogCategory,
  blogDay,
  blogPlainText,
  blogPostInputSchema,
  blogPublishProblems,
  blogReadingMinutes,
  slugifyBlog,
  type BlogPostAdmin,
  type BlogPostInputValues,
} from "@ahoy/shared";
import { api, ApiError, CAPTAIN_MANAGER_ROLES } from "../../lib/api";
import { blogApi, publishProblemsOf } from "../../lib/blog-api";
import { BlogBodyEditor, type BodyMode } from "./BlogBodyEditor";
import { BlogPreview } from "./BlogPreview";

interface FormState {
  slug: string;
  /** Once the address is typed by hand it no longer follows the title. */
  slugTouched: boolean;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  coverImageAlt: string;
  authorName: string;
  seoTitle: string;
  seoDescription: string;
  featured: boolean;
  /** "2026-12-22"; empty on a draft means the day it is published. */
  publishedOn: string;
}
type TextKey = Exclude<keyof FormState, "slugTouched" | "featured">;
type Busy = null | "save" | "publish" | "unpublish" | "preview" | "delete" | "cover";

const blankForm = (): FormState => ({
  slug: "",
  slugTouched: false,
  title: "",
  excerpt: "",
  body: "",
  category: "",
  coverImageAlt: "",
  authorName: BLOG_DEFAULT_AUTHOR,
  seoTitle: "",
  seoDescription: "",
  featured: false,
  publishedOn: "",
});

function fromPost(p: BlogPostAdmin): FormState {
  return {
    slug: p.slug,
    // A draft whose address still matches its title keeps following it; a published address never moves by itself.
    slugTouched: p.status === "PUBLISHED" || p.slug !== slugifyBlog(p.title),
    title: p.title,
    excerpt: p.excerpt,
    body: p.body,
    category: p.category,
    coverImageAlt: p.coverImageAlt ?? "",
    authorName: p.authorName || BLOG_DEFAULT_AUTHOR,
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    featured: p.featured,
    publishedOn: p.publishedAt ? blogDay(p.publishedAt) : "",
  };
}

function toInput(f: FormState): BlogPostInputValues {
  return {
    slug: f.slug.trim(),
    title: f.title,
    excerpt: f.excerpt,
    body: f.body,
    category: f.category,
    coverImageAlt: f.coverImageAlt.trim() || null,
    authorName: f.authorName.trim() || null,
    seoTitle: f.seoTitle.trim() || null,
    seoDescription: f.seoDescription.trim() || null,
    featured: f.featured,
    publishedOn: f.publishedOn || null,
  };
}

const FORM_FIELDS = ["slug", "title", "excerpt", "body", "category", "coverImageAlt", "authorName", "seoTitle", "seoDescription", "publishedOn"];
/** The API's validation format renames some fields (packages/shared validation/error-format). */
const SERVER_FIELD: Record<string, string> = { listing_title: "title" };

type Issue = NonNullable<ReturnType<typeof blogPostInputSchema.safeParse>["error"]>["issues"][number];

const nf = new Intl.NumberFormat("tr-TR");

/** Zod's English defaults in the panel's Turkish; the schema's own messages are already Turkish. */
function issueText(issue: Issue): string {
  if (issue.code === "too_big") {
    const max = nf.format(Number(issue.maximum));
    return issue.path[0] === "body" ? `Yazı çok uzun: en fazla ${max} karakter` : `En fazla ${max} karakter`;
  }
  if (issue.code === "invalid_type") return "Bu alan gerekli";
  return issue.message;
}

const NO_ACCESS = "Blog yazılarını yönetmek için Admin veya Süper Admin yetkisi gerekiyor.";

/** What to tell the editor about a failed request. A 503 (database not migrated yet) is shown as the API words it. */
function errorText(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback;
  if (err.status === 403) return NO_ACCESS;
  if (err.status === 404) return "Yazı bulunamadı; silinmiş olabilir.";
  if (err.status >= 500 && err.code !== "BLOG_NOT_READY") return `${fallback} Sunucuda bir sorun var; biraz sonra yeniden dene.`;
  return err.message || fallback;
}

const LEAVE_TEXT = "Kaydedilmemiş değişiklikler var. Sayfadan çıkarsan kaybolur. Çıkılsın mı?";

const ACCEPTED_COVER = ["image/jpeg", "image/png", "image/webp"];
const MAX_COVER_BYTES = 8 * 1024 * 1024;

/** Values that pass every publish rule, to test the rules one field at a time. */
const READY = {
  title: "Hazır başlık",
  excerpt: "Yayın için yeterince uzun bir özet.",
  body: "a".repeat(BLOG_LIMITS.minBodyToPublish),
  coverImageUrl: "https://www.ahoyboat.com/kapak.jpg",
};
const CHECKS = [
  { key: "title", label: "Başlık" },
  { key: "excerpt", label: "Özet" },
  { key: "body", label: `Metin (en az ${BLOG_LIMITS.minBodyToPublish} karakter)` },
  { key: "coverImageUrl", label: "Kapak fotoğrafı" },
] as const;

/** blogPublishProblems as a checklist: one row per rule, plus anything else it reports. */
function publishChecklist(values: { title: string; excerpt: string; body: string; coverImageUrl: string | null }) {
  const rows = CHECKS.map((c) => {
    const problem = blogPublishProblems({ ...READY, [c.key]: values[c.key] })[0];
    return { label: problem ?? c.label, ok: !problem, key: c.key as string };
  });
  const known = new Set(rows.map((r) => r.label));
  for (const p of blogPublishProblems(values)) if (!known.has(p)) rows.push({ label: p, ok: false, key: p });
  return rows;
}

const CARD = "rounded-card border border-gray-200/70 bg-white p-5 shadow-card sm:p-6";
const CARD_TITLE = "text-sm font-semibold uppercase tracking-wide text-gray-700";

function Counter({ value, max, min }: { value: string; max: number; min?: number }) {
  const n = value.trim().length;
  const over = n > max;
  const under = min !== undefined && n > 0 && n < min;
  return (
    <span className={cn("text-xs tabular-nums", over ? "font-semibold text-danger-600" : under ? "text-amber-700" : "text-gray-400")}>
      {n}/{max}
    </span>
  );
}

/** A field whose label row also shows a character counter. */
function CountedField({ label, htmlFor, counter, hint, error, required, children }: { label: string; htmlFor: string; counter: ReactNode; hint?: string; error?: string; required?: boolean; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={htmlFor} required={required}>
          {label}
        </Label>
        {counter}
      </div>
      {children}
      {error ? <p className="mt-1 text-caption text-danger-600">{error}</p> : hint ? <p className="mt-1 text-caption text-gray-500">{hint}</p> : null}
    </div>
  );
}

function StatusBadge({ published }: { published: boolean }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${published ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
      {published ? "Yayında" : "Taslak"}
    </span>
  );
}

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function BlogEditor({ id }: { id?: string }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [loaded, setLoaded] = useState<BlogPostAdmin | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(toInput(blankForm())));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<ReactNode>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusyState] = useState<Busy>(null);
  const [mode, setMode] = useState<BodyMode>("write");
  const [publishTried, setPublishTried] = useState(false);
  const [serverProblems, setServerProblems] = useState<string[] | null>(null);
  const busyRef = useRef<Busy>(null);
  const leavingRef = useRef(false);
  const coverRef = useRef<HTMLInputElement>(null);
  const publishCardRef = useRef<HTMLElement>(null);

  const setBusy = (next: Busy) => {
    busyRef.current = next;
    setBusyState(next);
  };

  /** Takes the server's copy of the post. The form follows it unless it was edited after `sent` went out. */
  function applyPost(post: BlogPostAdmin, sent?: string) {
    setLoaded(post);
    const next = fromPost(post);
    setSavedJson(JSON.stringify(toInput(next)));
    setForm((cur) => (sent === undefined || JSON.stringify(toInput(cur)) === sent ? next : cur));
  }

  /** After publish/unpublish: the saved copy and status change, unsaved edits stay in the form. */
  function applyStatus(post: BlogPostAdmin) {
    setLoaded(post);
    setSavedJson(JSON.stringify(toInput(fromPost(post))));
    if (post.status === "PUBLISHED") setForm((f) => ({ ...f, slugTouched: true }));
  }

  useEffect(() => {
    let alive = true;
    api
      .me()
      .then(async ({ admin }) => {
        const ok = CAPTAIN_MANAGER_ROLES.includes(admin.role);
        if (!alive) return;
        setAllowed(ok);
        if (!ok || !id) return;
        try {
          const post = await blogApi.get(id);
          if (!alive) return;
          applyPost(post);
          if (new URLSearchParams(window.location.search).get("yeni") === "1") {
            setNotice("Taslak kaydedildi. Artık kapak fotoğrafı ve yazının içine görsel ekleyebilirsin.");
            window.history.replaceState(null, "", `/blog/${id}`);
          }
        } catch (err) {
          if (alive) setLoadError(errorText(err, "Yazı yüklenemedi."));
        }
      })
      .catch(() => {
        if (alive) setAllowed(false);
      });
    return () => {
      alive = false;
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const input = useMemo(() => toInput(form), [form]);
  const dirty = JSON.stringify(input) !== savedJson;
  const published = loaded?.status === "PUBLISHED";
  const coverImageUrl = loaded?.coverImageUrl ?? null;
  const checklist = useMemo(
    () => publishChecklist({ title: form.title, excerpt: form.excerpt, body: form.body, coverImageUrl }),
    [form.title, form.excerpt, form.body, coverImageUrl]
  );
  const ready = checklist.every((c) => c.ok);
  const bodyChars = useMemo(() => blogPlainText(form.body).length, [form.body]);
  const readingMinutes = useMemo(() => blogReadingMinutes(form.body), [form.body]);
  const slugMoved = published && loaded !== null && form.slug.trim() !== loaded.slug;

  function setField(key: TextKey, value: string) {
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "title" && !f.slugTouched && !published) next.slug = slugifyBlog(value);
      return next;
    });
    setFieldErrors((e) => (e[key] || (key === "title" && e.slug) ? { ...e, [key]: "", ...(key === "title" ? { slug: "" } : {}) } : e));
  }

  function setSlug(raw: string) {
    const slug = raw.toLowerCase().replace(/\s+/g, "-");
    // Emptying the field hands the address back to the title (drafts only).
    setForm((f) => ({ ...f, slug, slugTouched: published || slug !== "" }));
    setFieldErrors((e) => (e.slug ? { ...e, slug: "" } : e));
  }

  function validate(): BlogPostInputValues | null {
    const result = blogPostInputSchema.safeParse(input);
    if (result.success) {
      setFieldErrors({});
      return input;
    }
    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) errors[String(issue.path[0] ?? "")] ??= issueText(issue);
    setFieldErrors(errors);
    setError("Formdaki işaretli alanları düzelt.");
    return null;
  }

  function showSaveError(err: unknown) {
    if (err instanceof ApiError && err.status === 409) {
      setFieldErrors((f) => ({ ...f, slug: "Bu adres başka bir yazıda kullanılıyor. Başka bir adres yaz." }));
      setError(err.message || "Bu adres başka bir yazıda kullanılıyor.");
      return;
    }
    if (err instanceof ApiError && err.fields?.length) {
      const fields: Record<string, string> = {};
      const other: string[] = [];
      for (const f of err.fields) {
        const key = SERVER_FIELD[f.field] ?? f.field;
        if (FORM_FIELDS.includes(key)) fields[key] ??= f.message;
        else other.push(f.message);
      }
      setFieldErrors(fields);
      setError(
        <>
          Formdaki işaretli alanları düzelt.
          {other.length ? <span className="block">{other.join(" ")}</span> : null}
        </>
      );
      return;
    }
    setError(errorText(err, "Kaydedilemedi."));
  }

  /** Saves the form; returns the saved post, or null when nothing was saved. */
  async function save(): Promise<BlogPostAdmin | null> {
    // leavingRef: a new post was just created and the page is moving to it; never create it twice.
    if (busyRef.current || leavingRef.current || (id && !loaded)) return null;
    setError(null);
    setNotice(null);
    const body = validate();
    if (!body) return null;
    if (published && loaded && body.slug !== loaded.slug) {
      const ok = window.confirm(
        `Bu yazı yayında. Adresi değişirse ahoyboat.com/blog/${loaded.slug} bağlantıları çalışmaz (paylaşımlar, arama sonuçları, başka sitelerden verilen bağlantılar). Yine de kaydedilsin mi?`
      );
      if (!ok) return null;
    }
    const sent = JSON.stringify(body);
    setBusy("save");
    try {
      if (!id) {
        const created = await blogApi.create(body);
        leavingRef.current = true;
        setSavedJson(sent);
        router.replace(`/blog/${created.id}?yeni=1`);
        return created;
      }
      const post = await blogApi.update(id, body);
      applyPost(post, sent);
      setNotice(published ? "Kaydedildi. Değişiklikler birkaç dakika içinde sitede." : "Kaydedildi.");
      return post;
    } catch (err) {
      showSaveError(err);
      return null;
    } finally {
      if (!leavingRef.current) setBusy(null);
    }
  }

  function showPublishCard() {
    publishCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function publish() {
    if (!id || busyRef.current) return;
    setError(null);
    setNotice(null);
    setServerProblems(null);
    setPublishTried(true);
    if (!ready) {
      setError("Yayınlamadan önce eksikleri tamamla; liste “Yayın” bölümünde.");
      showPublishCard();
      return;
    }
    if (dirty && !(await save())) return;
    setBusy("publish");
    try {
      applyStatus(await blogApi.publish(id));
      setPublishTried(false);
      setNotice("Yayınlandı. Yazı birkaç dakika içinde sitede.");
    } catch (err) {
      const problems = publishProblemsOf(err);
      if (problems) {
        setServerProblems(problems.length ? problems : [errorText(err, "Yazı henüz yayınlanamıyor.")]);
        setError("Yazı yayınlanamadı; eksikler “Yayın” bölümünde.");
        showPublishCard();
      } else setError(errorText(err, "Yayınlanamadı."));
    } finally {
      setBusy(null);
    }
  }

  async function unpublish() {
    if (!id || busyRef.current) return;
    setError(null);
    setNotice(null);
    setBusy("unpublish");
    try {
      applyStatus(await blogApi.unpublish(id));
      setNotice("Yayından kaldırıldı. Yazı sitede görünmüyor; taslak olarak duruyor.");
    } catch (err) {
      setError(errorText(err, "Yayından kaldırılamadı."));
    } finally {
      setBusy(null);
    }
  }

  async function openPreview() {
    if (!id || busyRef.current) return;
    setError(null);
    setNotice(null);
    // Opened right away, while the click still counts, so the browser does not block it.
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    // A draft is saved first so the preview shows what is on screen. A published post is not:
    // saving it would put the changes live.
    if (dirty && !published && !(await save())) {
      tab?.close();
      return;
    }
    setBusy("preview");
    try {
      const { url } = await blogApi.previewLink(id);
      if (tab) tab.location.href = url;
      else window.open(url, "_blank", "noopener");
      if (dirty && published) setNotice("Önizleme kaydedilmiş hâli gösteriyor; kaydetmediğin değişiklikler orada yok.");
    } catch (err) {
      tab?.close();
      setError(errorText(err, "Önizleme bağlantısı alınamadı."));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!id || !loaded || busyRef.current) return;
    const name = form.title.trim() || loaded.title;
    const ok = window.confirm(`“${name}” silinsin mi? ${published ? "Yazı sitedeki yerinden de kalkar. " : ""}Bu işlem geri alınamaz.`);
    if (!ok) return;
    setBusy("delete");
    try {
      await blogApi.remove(id);
      leavingRef.current = true;
      router.push("/blog");
    } catch (err) {
      setError(errorText(err, "Silinemedi."));
      setBusy(null);
    }
  }

  async function uploadCover(file: File) {
    if (!id || busyRef.current) return;
    setError(null);
    setNotice(null);
    if (!ACCEPTED_COVER.includes(file.type)) return setError("Kapak için JPG, PNG ya da WebP seç.");
    if (file.size > MAX_COVER_BYTES) return setError("Kapak fotoğrafı en fazla 8 MB olabilir.");
    setBusy("cover");
    try {
      const { coverImageUrl: url } = await blogApi.uploadCover(id, file);
      setLoaded((l) => (l ? { ...l, coverImageUrl: url } : l));
      setNotice("Kapak fotoğrafı yüklendi.");
    } catch (err) {
      setError(errorText(err, "Fotoğraf yüklenemedi."));
    } finally {
      setBusy(null);
      if (coverRef.current) coverRef.current.value = "";
    }
  }

  async function removeCover() {
    if (!id || busyRef.current) return;
    setError(null);
    setNotice(null);
    setBusy("cover");
    try {
      await blogApi.removeCover(id);
      setLoaded((l) => (l ? { ...l, coverImageUrl: null, coverImagePath: null } : l));
    } catch (err) {
      setError(errorText(err, "Fotoğraf kaldırılamadı."));
    } finally {
      setBusy(null);
    }
  }

  // Ctrl/Cmd+S saves (and never opens the browser's own "save page" dialog here).
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Unsaved changes: the browser asks on reload/close; links inside the panel ask here.
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current || leavingRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || leavingRef.current || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (window.confirm(LEAVE_TEXT)) leavingRef.current = true;
      else {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  if (allowed === false) {
    return (
      <div className="max-w-[760px]">
        <Alert variant="warning">{NO_ACCESS}</Alert>
      </div>
    );
  }
  if (allowed === null || (id && !loaded)) {
    return loadError ? (
      <div className="max-w-[760px] space-y-3">
        <Alert>{loadError}</Alert>
        <Link href="/blog" className="inline-block text-sm font-semibold text-brand-600 hover:underline">
          ← Blog yazılarına dön
        </Link>
      </div>
    ) : (
      <div className="py-12 text-center text-gray-400">Yükleniyor…</div>
    );
  }

  const err = (key: string) => fieldErrors[key] || undefined;
  const category = blogCategory(form.category);
  const address = `ahoyboat.com/blog/${form.slug.trim() || "…"}`;
  const snippetTitle = form.seoTitle.trim() || form.title.trim() || "Yazının başlığı";
  const snippetText = form.seoDescription.trim() || form.excerpt.trim() || "Özet ya da SEO açıklaması burada görünür.";
  const split = mode === "split";
  const canUpload = !!id;

  return (
    <div className="space-y-5">
      <div>
        <Link href="/blog" className="mb-2 inline-block text-sm text-gray-400 hover:text-gray-600">
          ← Blog
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="min-w-0 break-words text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">
              {id ? form.title.trim() || loaded?.title : "Yeni yazı"}
            </h1>
            <StatusBadge published={published} />
            {dirty ? <span className="text-xs font-medium text-amber-700">Kaydedilmemiş değişiklik var</span> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {id ? (
              <Button type="button" variant="outline" loading={busy === "preview"} disabled={busy !== null} onClick={() => void openPreview()}>
                Sitede önizle
              </Button>
            ) : null}
            {id && published ? (
              <Button type="button" variant="outline" loading={busy === "unpublish"} disabled={busy !== null} onClick={() => void unpublish()}>
                Yayından kaldır
              </Button>
            ) : id ? (
              <Button type="button" variant="outline" loading={busy === "publish"} disabled={busy !== null} onClick={() => void publish()}>
                {dirty ? "Kaydet ve yayınla" : "Yayınla"}
              </Button>
            ) : null}
            <Button type="button" loading={busy === "save"} disabled={busy !== null} onClick={() => void save()} title="Ctrl/Cmd+S">
              {id ? "Kaydet" : "Taslak olarak kaydet"}
            </Button>
          </div>
        </div>
      </div>

      {error ? <Alert role="alert">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <div className={cn("grid items-start gap-5", !split && "min-[1200px]:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]")}>
        <div className="min-w-0 space-y-5">
          <section className={cn(CARD, "space-y-5")}>
            <CountedField label="Başlık" htmlFor="blog-title" required counter={<Counter value={form.title} max={BLOG_LIMITS.title} min={5} />} error={err("title")}>
              <Input
                id="blog-title"
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder="Örn. Göcek’te 3 gün: koy koy rota"
                error={!!err("title")}
                className="h-14 text-[19px] font-bold"
              />
            </CountedField>

            <div>
              <Field label="Adres" required error={err("slug")}>
                <div className={cn("flex items-stretch overflow-hidden rounded-xl border bg-white focus-within:ring-4", err("slug") ? "border-danger-500 focus-within:ring-danger-500/15" : "border-gray-300 focus-within:border-brand-500 focus-within:ring-brand-500/15")}>
                  <span className="flex select-none items-center border-r border-gray-200 bg-gray-50 px-3 text-sm text-gray-500">/blog/</span>
                  <input
                    value={form.slug}
                    onChange={(e) => setSlug(e.target.value)}
                    onBlur={() => {
                      // "Göcek-Turu" or a pasted title becomes a valid address once the field is left.
                      const clean = slugifyBlog(form.slug);
                      if (clean && clean !== form.slug) setSlug(clean);
                    }}
                    placeholder="gocekte-3-gun-koy-koy-rota"
                    aria-label="Adres"
                    aria-invalid={!!err("slug") || undefined}
                    maxLength={BLOG_LIMITS.slug + 10}
                    className="h-11 min-w-0 flex-1 bg-transparent px-3 text-body-sm text-gray-900 outline-none placeholder:text-gray-400"
                  />
                </div>
              </Field>
              {!err("slug") ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-caption text-gray-500">
                  <span className="break-all">
                    Sitedeki adresi: <b className="font-semibold text-gray-700">{address}</b>
                  </span>
                  {!form.slugTouched ? <span className="text-gray-400">· başlıktan otomatik</span> : null}
                  {form.slugTouched && !published && form.title.trim() && form.slug !== slugifyBlog(form.title) ? (
                    <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setForm((f) => ({ ...f, slug: slugifyBlog(f.title), slugTouched: false }))}>
                      Başlıktan yeniden oluştur
                    </button>
                  ) : null}
                </p>
              ) : null}
              {slugMoved ? (
                <Alert variant="warning" className="mt-3">
                  Bu yazı yayında. Adresi değiştirirsen ahoyboat.com/blog/{loaded?.slug} adresine verilmiş bağlantılar (paylaşımlar, arama sonuçları) çalışmaz.{" "}
                  <button type="button" className="font-semibold underline" onClick={() => setSlug(loaded?.slug ?? "")}>
                    Eski adrese dön
                  </button>
                </Alert>
              ) : null}
            </div>

            <CountedField
              label="Özet"
              htmlFor="blog-excerpt"
              required
              counter={<Counter value={form.excerpt} max={BLOG_LIMITS.excerpt} min={20} />}
              hint="Blog listesinde ve paylaşımlarda başlığın altında görünür. Bir iki cümle yeter."
              error={err("excerpt")}
            >
              <Textarea
                id="blog-excerpt"
                value={form.excerpt}
                onChange={(e) => setField("excerpt", e.target.value)}
                rows={3}
                placeholder="Fethiye Körfezi’nin en sakin koylarını üç günde dolaşan bir rota; nerede demirlenir, nerede yüzülür."
                error={!!err("excerpt")}
                className="min-h-[84px]"
              />
            </CountedField>
          </section>

          <section className={CARD}>
            <BlogBodyEditor
              value={form.body}
              onChange={(v) => setField("body", v)}
              error={err("body")}
              uploadImage={canUpload ? async (file) => (await blogApi.uploadImage(id!, file)).url : null}
              mode={mode}
              onModeChange={setMode}
              preview={
                <BlogPreview
                  title={form.title}
                  excerpt={form.excerpt}
                  body={form.body}
                  category={form.category}
                  authorName={form.authorName}
                  readingMinutes={readingMinutes}
                  coverImageUrl={coverImageUrl}
                  coverImageAlt={form.coverImageAlt}
                />
              }
            />
          </section>
        </div>

        {/* One column beside the text on wide screens; two columns of cards under it on medium ones and in split view. */}
        <aside className={cn("min-w-0 space-y-5 md:grid md:grid-cols-2 md:items-start md:gap-5 md:space-y-0", !split && "min-[1200px]:block min-[1200px]:space-y-5")}>
          <section ref={publishCardRef} className={cn(CARD, "space-y-4")} aria-label="Yayın">
            <div className="flex items-center justify-between gap-2">
              <h2 className={CARD_TITLE}>Yayın</h2>
              <StatusBadge published={published} />
            </div>
            <dl className="space-y-1 text-sm">
              {loaded ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Son kayıt</dt>
                  <dd className="text-right text-gray-800">{dateTime(loaded.updatedAt)}</dd>
                </div>
              ) : (
                <p className="text-gray-500">Henüz kaydedilmedi.</p>
              )}
            </dl>

            <div>
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="blog-date">Yayın tarihi</Label>
                {!published && form.publishedOn ? (
                  <button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => setField("publishedOn", "")}>
                    Temizle
                  </button>
                ) : null}
              </div>
              <Input
                id="blog-date"
                type="date"
                min="2000-01-01"
                max={blogDay(new Date())}
                required={published}
                value={form.publishedOn}
                onChange={(e) => setField("publishedOn", e.target.value)}
                error={!!err("publishedOn")}
              />
              {err("publishedOn") ? (
                <p className="mt-1 text-caption text-danger-600">{err("publishedOn")}</p>
              ) : (
                <p className="mt-1 text-caption text-gray-500">
                  {published ? "Geçmiş bir tarih seçebilirsin; blogdaki sıra da buna göre değişir." : "Geçmiş bir tarih seçebilirsin. Boş bırakırsan yayınladığın gün yazılır."}
                </p>
              )}
            </div>

            {published ? (
              <p className="text-sm text-gray-600">Kaydettiğin değişiklikler sitede birkaç dakika içinde görünür. Taslağa çekmek için “Yayından kaldır”.</p>
            ) : (
              <div>
                <p className="mb-2 text-sm font-semibold text-gray-900">{ready ? "Yayına hazır" : "Yayın için gerekenler"}</p>
                <ul className={cn("space-y-1.5 rounded-xl p-3 text-sm", publishTried && !ready ? "bg-danger-50 ring-1 ring-danger-100" : "bg-gray-50")}>
                  {checklist.map((c) => (
                    <li key={c.key} className="flex items-start gap-2">
                      <FontAwesomeIcon
                        icon={c.ok ? faCircleCheck : faCircleXmark}
                        className={cn("mt-[3px] shrink-0 text-[13px]", c.ok ? "text-success-500" : publishTried ? "text-danger-500" : "text-gray-300")}
                        aria-hidden
                      />
                      <span className={c.ok ? "text-gray-700" : "text-gray-900"}>
                        {c.label}
                        {c.key === "body" && !c.ok ? <span className="block text-xs text-gray-500">Şu an {nf.format(bodyChars)} karakter</span> : null}
                        <span className="sr-only">{c.ok ? " (tamam)" : " (eksik)"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                {!id ? <p className="mt-2 text-xs text-gray-500">Yayınlamak için önce taslağı kaydet; sonra kapak fotoğrafı ekleyebilirsin.</p> : null}
              </div>
            )}

            {serverProblems?.length ? (
              <Alert>
                <p className="font-semibold">Sunucu yayına izin vermedi:</p>
                <ul className="mt-1 list-disc pl-4">
                  {serverProblems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </Alert>
            ) : null}

            {id ? (
              <div className="border-t border-gray-100 pt-3">
                <button type="button" disabled={busy !== null} onClick={() => void remove()} className="text-sm font-semibold text-danger-600 hover:underline disabled:opacity-50">
                  Yazıyı sil
                </button>
              </div>
            ) : null}
          </section>

          <section className={cn(CARD, "space-y-4")}>
            <h2 className={CARD_TITLE}>Yazı bilgileri</h2>
            <Field label="Kategori" required error={err("category")} hint={category?.description}>
              <Select value={form.category} onChange={(e) => setField("category", e.target.value)} error={!!err("category")} aria-label="Kategori">
                <option value="">Kategori seç</option>
                {BLOG_CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <CountedField label="Yazar" htmlFor="blog-author" counter={<Counter value={form.authorName} max={BLOG_LIMITS.authorName} />} hint={`Boş bırakılırsa “${BLOG_DEFAULT_AUTHOR}”.`} error={err("authorName")}>
              <Input id="blog-author" value={form.authorName} onChange={(e) => setField("authorName", e.target.value)} placeholder={BLOG_DEFAULT_AUTHOR} error={!!err("authorName")} />
            </CountedField>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 px-4 py-3 text-sm">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500"
              />
              <span>
                <b className="block text-gray-900">Öne çıkan yazı</b>
                <span className="text-gray-500">Blog sayfasının en üstünde, büyük olarak gösterilir.</span>
              </span>
            </label>
          </section>

          <section className={cn(CARD, "space-y-4")}>
            <h2 className={CARD_TITLE}>Kapak fotoğrafı</h2>
            {coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverImageUrl} alt={form.coverImageAlt} className="aspect-[16/9] w-full rounded-xl bg-gray-100 object-cover" />
            ) : (
              <div className="grid aspect-[16/9] w-full place-items-center rounded-xl border border-dashed border-gray-300 bg-gray-50 text-sm text-gray-400">Kapak fotoğrafı yok</div>
            )}
            <input ref={coverRef} type="file" accept={ACCEPTED_COVER.join(",")} aria-label="Kapak fotoğrafı dosyası" className="hidden" onChange={(e) => e.target.files?.[0] && void uploadCover(e.target.files[0])} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" loading={busy === "cover"} disabled={!canUpload || busy !== null} onClick={() => coverRef.current?.click()}>
                {coverImageUrl ? "Değiştir" : "Fotoğraf yükle"}
              </Button>
              {coverImageUrl ? (
                <Button type="button" variant="ghost" size="sm" disabled={busy !== null} onClick={() => void removeCover()}>
                  Kaldır
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-gray-500">
              {canUpload ? "JPG, PNG ya da WebP; en fazla 8 MB. Yatay, en az 1600 px genişlik önerilir." : "Fotoğraf yüklemek için önce taslağı kaydet."}
            </p>
            <CountedField
              label="Fotoğrafı anlatan metin"
              htmlFor="blog-cover-alt"
              counter={<Counter value={form.coverImageAlt} max={BLOG_LIMITS.coverAlt} />}
              hint="Görmeyen okurlar ve arama motorları için: “Göcek’te demirli bir gulet ve çam ağaçlı koy”."
              error={err("coverImageAlt")}
            >
              <Input id="blog-cover-alt" value={form.coverImageAlt} onChange={(e) => setField("coverImageAlt", e.target.value)} error={!!err("coverImageAlt")} />
            </CountedField>
          </section>

          <section className={cn(CARD, "space-y-4")}>
            <h2 className={CARD_TITLE}>Arama motorları</h2>
            <CountedField label="SEO başlığı" htmlFor="blog-seo-title" counter={<Counter value={form.seoTitle} max={BLOG_LIMITS.seoTitle} />} hint="Boşsa yazının başlığı kullanılır." error={err("seoTitle")}>
              <Input id="blog-seo-title" value={form.seoTitle} onChange={(e) => setField("seoTitle", e.target.value)} placeholder={form.title.trim() || undefined} error={!!err("seoTitle")} />
            </CountedField>
            <CountedField
              label="SEO açıklaması"
              htmlFor="blog-seo-description"
              counter={<Counter value={form.seoDescription} max={BLOG_LIMITS.seoDescription} />}
              hint="Boşsa özet kullanılır."
              error={err("seoDescription")}
            >
              <Textarea
                id="blog-seo-description"
                value={form.seoDescription}
                onChange={(e) => setField("seoDescription", e.target.value)}
                rows={3}
                placeholder={form.excerpt.trim() || undefined}
                error={!!err("seoDescription")}
                className="min-h-[84px]"
              />
            </CountedField>
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4" aria-label="Arama sonucu önizlemesi">
              <p className="text-xs text-gray-500">Google’da yaklaşık böyle görünür</p>
              <p className="mt-1 truncate text-[12.5px] text-gray-600">www.ahoyboat.com › blog › {form.slug.trim() || "…"}</p>
              <p className="line-clamp-2 text-[17px] leading-snug text-[#1a0dab]">{snippetTitle}</p>
              <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-gray-700">{snippetText}</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
