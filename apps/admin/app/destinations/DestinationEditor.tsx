"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AreaEditor, type AreaEditorValue } from "@ahoy/ui";
import { Alert, Button, Field, Icon, Input, Select, SkeletonRows, Textarea } from "@ahoy/ui/panel";
import { confirmDialog } from "../../components/dialogs";
import { useLeaveGuard } from "../../lib/use-leave-guard";
import {
  DESTINATION_KINDS,
  DESTINATION_KIND_LABELS,
  DESTINATION_LIMITS,
  destinationInputSchema,
  destinationTexts,
  slugifyDestination,
  type DestinationKind,
} from "@ahoy/shared";
import { api, ApiError, CAPTAIN_MANAGER_ROLES } from "../../lib/api";
import {
  destinationsApi,
  type AdminDestination,
  type AdminDestinationSummary,
  type AreaPreview,
} from "../../lib/destinations-api";

type Locale = "tr" | "en";
const LOCALE_FIELDS = ["name", "subtitle", "title", "intro", "body", "seoTitle", "seoDescription", "nameIn", "nameFrom"] as const;
type LocaleKey = (typeof LOCALE_FIELDS)[number];
type LocaleFields = Record<LocaleKey, string>;
type FaqRow = { q: string; a: string };
type StoredLocale = Partial<Record<LocaleKey, string>> & { faq?: FaqRow[] };

const emptyLocale = (): LocaleFields => ({
  name: "",
  subtitle: "",
  title: "",
  intro: "",
  body: "",
  seoTitle: "",
  seoDescription: "",
  nameIn: "",
  nameFrom: "",
});

interface FormState {
  slug: string;
  slugTouched: boolean;
  kind: DestinationKind;
  parentId: string;
  showOnHomepage: boolean;
  area: AreaEditorValue;
  tr: LocaleFields;
  en: LocaleFields;
  /** Questions and answers per language; kept apart from the plain text fields. */
  faq: Record<Locale, FaqRow[]>;
}

const blankForm = (): FormState => ({
  slug: "",
  slugTouched: false,
  kind: "DISTRICT",
  parentId: "",
  showOnHomepage: false,
  area: { centerLat: null, centerLng: null, radiusKm: 5, areaGeojson: null, googlePlaceId: null },
  tr: emptyLocale(),
  en: emptyLocale(),
  faq: { tr: [], en: [] },
});

function fromDestination(d: AdminDestination): FormState {
  const content = (d.content ?? {}) as Partial<Record<Locale, StoredLocale>>;
  const locale = (l?: StoredLocale): LocaleFields => {
    const out = emptyLocale();
    for (const k of LOCALE_FIELDS) out[k] = l?.[k] ?? "";
    return out;
  };
  const faq = (l?: StoredLocale): FaqRow[] =>
    (Array.isArray(l?.faq) ? l.faq : []).map((f) => ({ q: String(f?.q ?? ""), a: String(f?.a ?? "") }));
  return {
    slug: d.slug,
    slugTouched: true,
    kind: d.kind,
    parentId: d.parentId ?? "",
    showOnHomepage: d.showOnHomepage,
    area: { centerLat: d.centerLat, centerLng: d.centerLng, radiusKm: d.radiusKm, areaGeojson: d.areaGeojson, googlePlaceId: d.googlePlaceId },
    tr: locale(content.tr),
    en: locale(content.en),
    faq: { tr: faq(content.tr), en: faq(content.en) },
  };
}

function compact(l: LocaleFields): Partial<LocaleFields> {
  const out: Partial<LocaleFields> = {};
  for (const k of LOCALE_FIELDS) {
    const v = l[k].trim();
    if (v) out[k] = v;
  }
  return out;
}

/** Rows with at least one side filled in; a half-filled row is left for validation to point at. */
function faqRows(rows: FaqRow[]): FaqRow[] {
  return rows.map((r) => ({ q: r.q.trim(), a: r.a.trim() })).filter((r) => r.q || r.a);
}

function toInput(f: FormState) {
  const withFaq = (fields: Partial<LocaleFields>, rows: FaqRow[]) => {
    const faq = faqRows(rows);
    return faq.length > 0 ? { ...fields, faq } : fields;
  };
  const en = withFaq(compact(f.en), f.faq.en);
  return {
    slug: f.slug.trim(),
    kind: f.kind,
    parentId: f.parentId || null,
    googlePlaceId: f.area.googlePlaceId,
    showOnHomepage: f.showOnHomepage,
    centerLat: f.area.centerLat,
    centerLng: f.area.centerLng,
    radiusKm: f.area.areaGeojson ? null : f.area.radiusKm,
    areaGeojson: f.area.areaGeojson,
    content: { tr: withFaq(compact(f.tr), f.faq.tr), ...(Object.keys(en).length > 0 ? { en } : {}) },
  };
}

type Issue = NonNullable<ReturnType<typeof destinationInputSchema.safeParse>["error"]>["issues"][number];

/** Zod's English messages, in the panel's Turkish. */
function issueText(issue: Issue): string {
  const path = issue.path.join(".");
  if (path === "centerLat" || path === "centerLng") return "Haritada bir yer seç ya da ara";
  if (issue.code === "too_big" && issue.type === "array") return `En fazla ${issue.maximum} soru`;
  if (issue.code === "too_big") return `En fazla ${issue.maximum} karakter`;
  if (issue.code === "too_small" && issue.type === "string") return `En az ${issue.minimum} karakter`;
  if (issue.code === "invalid_type") return "Bu alan gerekli";
  return issue.message;
}

/** A Google result type → the destination kind it most likely is. */
function kindFor(types: string[]): DestinationKind | null {
  if (types.includes("marina")) return "MARINA";
  if (types.some((t) => t === "neighborhood" || t.startsWith("sublocality"))) return "NEIGHBORHOOD";
  if (types.includes("administrative_area_level_1")) return "PROVINCE";
  if (types.some((t) => t === "locality" || t === "administrative_area_level_2")) return "DISTRICT";
  return null;
}

const ACCEPTED_COVER = ["image/jpeg", "image/png", "image/webp"];
const MAX_COVER_BYTES = 8 * 1024 * 1024;

export default function DestinationEditor({ id }: { id?: string }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [loaded, setLoaded] = useState<AdminDestination | null>(null);
  const [all, setAll] = useState<AdminDestinationSummary[]>([]);
  const [form, setForm] = useState<FormState>(blankForm);
  const [savedJson, setSavedJson] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "save" | "publish" | "unpublish" | "preview" | "delete" | "cover">(null);
  const [locale, setLocale] = useState<Locale>("tr");
  const [preview, setPreview] = useState<AreaPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const leavingRef = useRef(false);

  /** After a cover or status change: fresh server state, but the text being typed stays. */
  async function refresh(destinationId: string) {
    setLoaded((await destinationsApi.get(destinationId)).destination);
  }

  async function reload(destinationId: string) {
    const [{ destination }, list] = await Promise.all([destinationsApi.get(destinationId), destinationsApi.list()]);
    setLoaded(destination);
    setAll(list.items);
    const next = fromDestination(destination);
    setForm(next);
    setSavedJson(JSON.stringify(toInput(next)));
  }

  useEffect(() => {
    api
      .me()
      .then(async ({ admin }) => {
        const ok = CAPTAIN_MANAGER_ROLES.includes(admin.role);
        setAllowed(ok);
        if (!ok) return;
        if (id) await reload(id);
        else setAll((await destinationsApi.list()).items);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setError("Destinasyon bulunamadı.");
        else if (err instanceof ApiError) setError(err.message);
        else setAllowed(false);
      });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live preview: the boats the current (unsaved) area would match.
  useEffect(() => {
    const a = form.area;
    if (a.centerLat == null || a.centerLng == null || (!a.areaGeojson && !a.radiusKm)) {
      setPreview(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const result = await destinationsApi.previewArea({
          centerLat: a.centerLat!,
          centerLng: a.centerLng!,
          radiusKm: a.areaGeojson ? null : a.radiusKm,
          areaGeojson: a.areaGeojson,
        });
        if (alive) {
          setPreview(result);
          setPreviewError(null);
        }
      } catch (err) {
        if (alive) {
          setPreview(null);
          setPreviewError(err instanceof ApiError ? err.message : "Önizleme alınamadı.");
        }
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [form.area]);

  const input = useMemo(() => toInput(form), [form]);
  const dirty = savedJson === null || JSON.stringify(input) !== savedJson;
  const texts = destinationTexts(input.content, "tr");
  const unsaved = id ? savedJson !== null && dirty : form.tr.name.trim() !== "" || form.tr.body.trim() !== "";
  useLeaveGuard(unsaved, leavingRef);

  // A destination cannot sit under itself or under one of its own children.
  const parentOptions = useMemo(() => {
    if (!id) return all;
    const blocked = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const d of all) if (d.parentId && blocked.has(d.parentId) && !blocked.has(d.id)) {
        blocked.add(d.id);
        grew = true;
      }
    }
    return all.filter((d) => !blocked.has(d.id));
  }, [all, id]);

  function setLocaleField(l: Locale, key: LocaleKey, value: string) {
    setForm((f) => {
      const next = { ...f, [l]: { ...f[l], [key]: value } };
      if (l === "tr" && key === "name" && !f.slugTouched) next.slug = slugifyDestination(value);
      return next;
    });
    setFieldErrors((e) => ({ ...e, [`content.${l}.${key}`]: "" }));
  }

  function setFaq(l: Locale, rows: FaqRow[]) {
    setForm((f) => ({ ...f, faq: { ...f.faq, [l]: rows } }));
    setFieldErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith(`content.${l}.faq`))));
  }

  function validate(): boolean {
    const result = destinationInputSchema.safeParse(input);
    if (result.success) {
      setFieldErrors({});
      return true;
    }
    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join(".");
      errors[key === "centerLng" ? "centerLat" : key] ??= issueText(issue);
    }
    setFieldErrors(errors);
    setError("Formdaki işaretli alanları düzelt.");
    return false;
  }

  /** Saves and returns the destination's id, or null when it could not be saved. */
  async function save(): Promise<string | null> {
    setError(null);
    setNotice(null);
    if (!validate()) return null;
    setBusy("save");
    try {
      const body = destinationInputSchema.parse(input);
      if (!id) {
        const created = await destinationsApi.create(body);
        leavingRef.current = true;
        router.replace(`/destinations/${created.id}?yeni=1`);
        return created.id;
      }
      await destinationsApi.update(id, body);
      await reload(id);
      setNotice("Kaydedildi.");
      return id;
    } catch (err) {
      if (err instanceof ApiError) {
        const fields: Record<string, string> = {};
        for (const f of err.fields ?? []) fields[f.field] = f.message;
        setFieldErrors(fields);
        setError(Object.keys(fields).length ? "Formdaki işaretli alanları düzelt." : err.message);
      } else setError("Kaydedilemedi.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function publish(next: "publish" | "unpublish") {
    let targetId = id ?? null;
    if (next === "publish" && dirty) targetId = await save();
    if (!targetId) return;
    setBusy(next);
    try {
      if (next === "publish") await destinationsApi.publish(targetId);
      else await destinationsApi.unpublish(targetId);
      await refresh(targetId);
      setNotice(next === "publish" ? "Yayınlandı. Sayfa birkaç dakika içinde sitede." : "Yayından kaldırıldı; sayfa artık görünmüyor.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "İşlem başarısız.");
    } finally {
      setBusy(null);
    }
  }

  async function openPreview() {
    if (!id) return;
    setBusy("preview");
    try {
      const { url } = await destinationsApi.previewLink(id);
      window.open(url, "_blank", "noopener");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Önizleme bağlantısı alınamadı.");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!id || !loaded) return;
    const ok = await confirmDialog({
      title: `${texts.name} silinsin mi?`,
      text: "Sayfası kaldırılır, alt destinasyonları yerinde kalır.",
      confirmLabel: "Sil",
      danger: true,
    });
    if (!ok) return;
    setBusy("delete");
    try {
      await destinationsApi.remove(id);
      leavingRef.current = true;
      router.push("/destinations");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Silinemedi.");
      setBusy(null);
    }
  }

  async function uploadCover(file: File) {
    if (!id) return;
    if (!ACCEPTED_COVER.includes(file.type)) return setError("Kapak için JPG, PNG ya da WebP seç.");
    if (file.size > MAX_COVER_BYTES) return setError("Kapak görseli en fazla 8 MB olabilir.");
    setBusy("cover");
    setError(null);
    try {
      await destinationsApi.uploadCover(id, file);
      await refresh(id);
      setNotice("Kapak görseli yüklendi.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Görsel yüklenemedi.");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeCover() {
    if (!id) return;
    setBusy("cover");
    try {
      await destinationsApi.removeCover(id);
      await refresh(id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Görsel kaldırılamadı.");
    } finally {
      setBusy(null);
    }
  }

  if (allowed === false) {
    return (
      <div className="max-w-[760px]">
        <Alert variant="warning">Destinasyonları yönetmek için Admin veya Süper Admin yetkisi gerekiyor.</Alert>
      </div>
    );
  }
  if (id && !loaded) {
    return error ? <Alert>{error}</Alert> : <SkeletonRows count={6} />;
  }

  const status = loaded?.status ?? "DRAFT";
  const l = form[locale];
  const counted = (label: string, value: string, max: number) => `${label} (${value.length}/${max})`;
  const err = (key: string) => fieldErrors[key] || undefined;

  return (
    <div className="max-w-[1100px] space-y-5">
      <div>
        <Link href="/destinations" className="cp-link mb-3">
          <Icon name="arrow-left" className="cp-icon--sm" />
          Destinasyonlar
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="cp-title">
              {id ? texts.name : "Yeni destinasyon"}
            </h1>
            <span className={`cp-tag ${status === "PUBLISHED" ? "cp-tag--success" : "cp-tag--neutral"}`}>
              {status === "PUBLISHED" ? "Yayında" : "Taslak"}
            </span>
            {dirty && id ? <span className="text-xs font-medium text-amber-700">Kaydedilmemiş değişiklik var</span> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {id ? (
              <Button type="button" variant="secondary" disabled={busy !== null} onClick={() => void openPreview()}>
                Önizle
              </Button>
            ) : null}
            {id && status === "PUBLISHED" ? (
              <Button type="button" variant="secondary" loading={busy === "unpublish"} disabled={busy !== null} onClick={() => void publish("unpublish")}>
                Yayından kaldır
              </Button>
            ) : (
              <Button type="button" variant="secondary" loading={busy === "publish"} disabled={busy !== null} onClick={() => void publish("publish")}>
                {dirty ? "Kaydet ve yayınla" : "Yayınla"}
              </Button>
            )}
            <Button type="button" loading={busy === "save"} disabled={busy !== null} onClick={() => void save()}>
              {id ? "Kaydet" : "Taslak olarak kaydet"}
            </Button>
          </div>
        </div>
      </div>

      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <section className="space-y-4 rounded-card border border-gray-200/70 bg-white p-5 sm:p-6">
        <h2 className="cp-admin-h">Genel</h2>
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <Field label="Ad" required error={err("content.tr.name")}>
            <Input value={form.tr.name} onChange={(e) => setLocaleField("tr", "name", e.target.value)} placeholder="Göcek" error={!!err("content.tr.name")} />
          </Field>
          <Field label="Adres" required hint={`Sayfa: /tekne-kiralama/${form.slug || "…"}`} error={err("slug")}>
            <Input
              value={form.slug}
              onChange={(e) => {
                setForm((f) => ({ ...f, slug: e.target.value.toLowerCase(), slugTouched: true }));
                setFieldErrors((x) => ({ ...x, slug: "" }));
              }}
              placeholder="gocek"
              error={!!err("slug")}
            />
          </Field>
          <Field label="Tür">
            <Select value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value as DestinationKind }))}>
              {DESTINATION_KINDS.map((k) => (
                <option key={k} value={k}>
                  {DESTINATION_KIND_LABELS[k]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Üst destinasyon" hint="Örn. Bebek → İstanbul. Sayfa yolunda ve bağlantılarda görünür.">
            <Select value={form.parentId} onChange={(e) => setForm((f) => ({ ...f, parentId: e.target.value }))}>
              <option value="">— Yok —</option>
              {parentOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Alt başlık" hint="Kartlarda adın altında: “Muğla”, “Beşiktaş, İstanbul”." error={err("content.tr.subtitle")}>
            <Input value={form.tr.subtitle} onChange={(e) => setLocaleField("tr", "subtitle", e.target.value)} placeholder="Muğla" />
          </Field>
          <label className="flex items-center gap-3 self-end rounded-xl border border-gray-200 px-4 py-3 text-sm">
            <input type="checkbox" checked={form.showOnHomepage} onChange={(e) => setForm((f) => ({ ...f, showOnHomepage: e.target.checked }))} className="h-4 w-4 accent-brand-500" />
            <span>
              <b className="block text-gray-900">Ana sayfada göster</b>
              <span className="text-gray-500">Yayındaysa “Popüler lokasyonlar”da, listedeki sırasıyla.</span>
            </span>
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-card border border-gray-200/70 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="cp-admin-h">Bölge</h2>
          <p className="text-sm text-gray-600" aria-live="polite">
            {preview
              ? `Bu alanda ${preview.boatCount} yayındaki tekne var${preview.boats.some((b) => b.status !== "ACTIVE") ? ` (+${preview.boats.filter((b) => b.status !== "ACTIVE").length} yayında olmayan)` : ""}.`
              : previewError ?? "Alanı seçince eşleşen tekneler burada görünür."}
          </p>
        </div>
        {err("centerLat") || err("radiusKm") || err("areaGeojson") ? (
          <Alert>{err("centerLat") ?? err("radiusKm") ?? err("areaGeojson")}</Alert>
        ) : null}
        <AreaEditor
          apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
          mapId={process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID}
          value={form.area}
          onChange={(area) => {
            setForm((f) => ({ ...f, area }));
            setFieldErrors((x) => ({ ...x, centerLat: "", radiusKm: "", areaGeojson: "" }));
          }}
          boats={preview?.boats ?? []}
          onPlacePicked={(place) =>
            setForm((f) => {
              const next = { ...f, tr: { ...f.tr } };
              if (!f.tr.name.trim()) next.tr.name = place.name;
              if (!f.slugTouched) next.slug = slugifyDestination(next.tr.name || place.name);
              if (!f.tr.subtitle.trim()) next.tr.subtitle = [place.city, place.region].filter((x) => x && x !== place.name).join(", ");
              const kind = kindFor(place.types);
              if (kind && !id) next.kind = kind;
              return next;
            })
          }
        />
        {preview && preview.boats.length > 0 ? (
          <p className="text-xs text-gray-500">
            Örnek: {preview.boats.slice(0, 6).map((b) => b.title ?? "İsimsiz").join(", ")}
            {preview.boats.length > 6 ? "…" : ""}
          </p>
        ) : null}
      </section>

      <section className="space-y-4 rounded-card border border-gray-200/70 bg-white p-5 sm:p-6">
        <h2 className="cp-admin-h">Kapak görseli</h2>
        {!id ? (
          <p className="text-sm text-gray-500">Önce taslak olarak kaydet; sonra kapak görseli yükleyebilirsin.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {loaded?.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={loaded.coverImageUrl} alt="" className="h-28 w-44 rounded-xl object-cover" />
            ) : (
              <div className="grid h-28 w-44 place-items-center rounded-xl bg-gray-100 text-xs text-gray-400">Kapak yok</div>
            )}
            <div className="space-y-2">
              <input ref={fileRef} type="file" accept={ACCEPTED_COVER.join(",")} className="hidden" onChange={(e) => e.target.files?.[0] && void uploadCover(e.target.files[0])} />
              <div className="flex gap-2">
                <Button type="button" variant="secondary" loading={busy === "cover"} disabled={busy !== null} onClick={() => fileRef.current?.click()}>
                  {loaded?.coverImageUrl ? "Görseli değiştir" : "Görsel yükle"}
                </Button>
                {loaded?.coverImageUrl ? (
                  <Button type="button" variant="ghost" disabled={busy !== null} onClick={() => void removeCover()}>
                    Kaldır
                  </Button>
                ) : null}
              </div>
              <p className="text-xs text-gray-500">JPG, PNG ya da WebP; en fazla 8 MB. Yatay, en az 1600 px genişlik önerilir.</p>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-card border border-gray-200/70 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="cp-admin-h">Sayfa metni</h2>
          <div className="inline-flex rounded-full border border-gray-200 bg-white p-1" role="tablist" aria-label="Dil">
            {(["tr", "en"] as const).map((x) => (
              <button
                key={x}
                type="button"
                role="tab"
                aria-selected={locale === x}
                onClick={() => setLocale(x)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${locale === x ? "bg-brand-500 text-white" : "text-gray-600 hover:bg-gray-50"}`}
              >
                {x === "tr" ? "Türkçe" : "English"}
              </button>
            ))}
          </div>
        </div>
        {locale === "en" ? (
          <p className="text-sm text-gray-500">İngilizce metin, sitenin İngilizce sürümü için saklanır. Boş bırakılırsa o sürümde Türkçe gösterilir.</p>
        ) : null}
        <div className="grid grid-cols-1 gap-4">
          {locale === "en" ? (
            <Field label="Name" error={err("content.en.name")}>
              <Input value={l.name} onChange={(e) => setLocaleField("en", "name", e.target.value)} placeholder="Göcek" />
            </Field>
          ) : null}
          <Field label="Sayfa başlığı (H1)" hint={`Boş: “${texts.name} tekne kiralama”.`} error={err(`content.${locale}.title`)}>
            <Input value={l.title} onChange={(e) => setLocaleField(locale, "title", e.target.value)} placeholder={`${texts.name} tekne kiralama`} />
          </Field>
          {locale === "tr" ? (
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <Field
                label="Adın -de hâli"
                hint={`Sayfa başlıklarında: “${texts.nameIn} kiralık tekneler”. Boşsa kurala göre yazılır; “Eminönü'nde” gibi istisnaları buraya yaz.`}
                error={err("content.tr.nameIn")}
              >
                <Input value={l.nameIn} onChange={(e) => setLocaleField("tr", "nameIn", e.target.value)} placeholder={texts.nameIn} />
              </Field>
              <Field label="Adın -den hâli" hint={`Örn. “${texts.nameFrom} Boğaz turu rotaları”.`} error={err("content.tr.nameFrom")}>
                <Input value={l.nameFrom} onChange={(e) => setLocaleField("tr", "nameFrom", e.target.value)} placeholder={texts.nameFrom} />
              </Field>
            </div>
          ) : null}
          <Field label="Giriş" hint="Başlığın altında, 1–3 cümle. Arama motoru açıklaması boşsa bu kullanılır." error={err(`content.${locale}.intro`)}>
            <Textarea value={l.intro} onChange={(e) => setLocaleField(locale, "intro", e.target.value)} rows={3} />
          </Field>
          <Field
            label="Uzun metin"
            hint="Tekne listesinin altında. Paragrafları boş bir satırla ayır. Başlık için satırın başına ## (alt başlık için ###), madde için - yaz."
            error={err(`content.${locale}.body`)}
          >
            <Textarea value={l.body} onChange={(e) => setLocaleField(locale, "body", e.target.value)} rows={12} />
          </Field>
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            <Field label={counted("SEO başlığı", l.seoTitle, DESTINATION_LIMITS.seoTitle)} error={err(`content.${locale}.seoTitle`)}>
              <Input value={l.seoTitle} onChange={(e) => setLocaleField(locale, "seoTitle", e.target.value)} placeholder={texts.seoTitle} />
            </Field>
            <Field label={counted("SEO açıklaması", l.seoDescription, DESTINATION_LIMITS.seoDescription)} error={err(`content.${locale}.seoDescription`)}>
              <Textarea value={l.seoDescription} onChange={(e) => setLocaleField(locale, "seoDescription", e.target.value)} rows={3} placeholder={texts.seoDescription} />
            </Field>
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900">
                Sık sorulan sorular ({form.faq[locale].length}/{DESTINATION_LIMITS.faqItems})
              </p>
              <p className="text-xs text-gray-500">Metnin altında akordeon olarak ve arama motorları için SSS işaretlemesiyle çıkar.</p>
            </div>
            {err(`content.${locale}.faq`) ? <Alert>{err(`content.${locale}.faq`)}</Alert> : null}
            {form.faq[locale].map((row, i) => (
              <div key={i} className="grid gap-3 rounded-xl border border-gray-200 p-4">
                <Field label={`Soru ${i + 1}`} error={err(`content.${locale}.faq.${i}.q`)}>
                  <Input
                    value={row.q}
                    onChange={(e) => setFaq(locale, form.faq[locale].map((r, j) => (j === i ? { ...r, q: e.target.value } : r)))}
                  />
                </Field>
                <Field label="Cevap" error={err(`content.${locale}.faq.${i}.a`)}>
                  <Textarea
                    value={row.a}
                    rows={3}
                    onChange={(e) => setFaq(locale, form.faq[locale].map((r, j) => (j === i ? { ...r, a: e.target.value } : r)))}
                  />
                </Field>
                <div className="flex justify-end">
                  <Button type="button" variant="ghost" onClick={() => setFaq(locale, form.faq[locale].filter((_, j) => j !== i))}>
                    Soruyu sil
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              disabled={form.faq[locale].length >= DESTINATION_LIMITS.faqItems}
              onClick={() => setFaq(locale, [...form.faq[locale], { q: "", a: "" }])}
            >
              Soru ekle
            </Button>
          </div>
          {locale === "tr" ? (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4" aria-label="Arama sonucu önizlemesi">
              <p className="text-xs text-gray-500">Google’da yaklaşık böyle görünür</p>
              <p className="mt-1 truncate text-[13px] text-gray-600">www.ahoyboat.com › tekne-kiralama › {form.slug || "…"}</p>
              <p className="truncate text-[18px] text-[#1a0dab]">{texts.seoTitle}</p>
              <p className="line-clamp-2 text-[13.5px] text-gray-700">{texts.seoDescription}</p>
            </div>
          ) : null}
        </div>
      </section>

      {id ? (
        <div className="flex justify-end">
          <Button type="button" variant="danger" disabled={busy !== null} onClick={() => void remove()}>
            Destinasyonu sil
          </Button>
        </div>
      ) : null}
    </div>
  );
}
