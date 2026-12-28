"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Alert, Button, Icon, PageHeader, Section, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api, ApiError } from "../../../lib/api";
import { useAdminCan, useCaptainManager } from "../../../lib/admin-role";
import { boatStatus, dateTr, documentStatus, MARKET_LABELS, moneyTr } from "../../../lib/labels";
import { BoatActions } from "../../../components/BoatActions";
import { TranslationSection } from "../../../components/TranslationSection";
import { BoatCalendarPanel } from "../../../components/BoatCalendarPanel";
import { askReason, confirmDialog, notify } from "../../../components/dialogs";

type Boat = Awaited<ReturnType<typeof api.getBoat>>["boat"];
type Photo = Boat["photos"][number];

export default function BoatDetailPage() {
  const { id } = useParams<{ id: string }>();
  const can = useAdminCan();
  const { canManage } = useCaptainManager();
  const moderates = can("listings.moderate");
  const [boatTypes, setBoatTypes] = useState<{ key: string; label: string }[]>([]);
  const [boat, setBoat] = useState<Boat | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit mode
  const [editMode, setEditMode] = useState(false);
  const [editFields, setEditFields] = useState({ title: "", description: "", boatTypeKey: "", rulesText: "", checkInNotes: "", checkOutNotes: "" });
  const [editBusy, setEditBusy] = useState(false);

  // Pricing edit
  const [pricingEdit, setPricingEdit] = useState<Record<string, { price: string; currency: string }>>({});
  const [pricingBusy, setPricingBusy] = useState<string | null>(null);

  // Photo management
  const [photoBusy, setPhotoBusy] = useState<string | null>(null);

  // Documents (private bucket: the API mints a 60-second signed URL per view)
  const [docBusy, setDocBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.getBoat(id);
      setBoat(res.boat);
      setEditFields({
        title: res.boat.title ?? "",
        description: res.boat.description ?? "",
        boatTypeKey: res.boat.boatTypeKey ?? "",
        rulesText: res.boat.rulesText ?? "",
        checkInNotes: res.boat.checkInNotes ?? "",
        checkOutNotes: res.boat.checkOutNotes ?? "",
      });
      setPricingEdit(
        Object.fromEntries(
          res.boat.pricing.map((p) => [p.listingModelKey, { price: String(p.price), currency: p.currency }])
        )
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Yüklenemedi");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    api.getBoatTypes().then((res) => setBoatTypes(res.types)).catch(() => {});
  }, []);

  async function saveFields() {
    if (!boat) return;
    setEditBusy(true);
    try {
      // An empty title is refused by the API; a listing without one keeps its state.
      const { title, ...rest } = editFields;
      await api.updateBoat(boat.id, { ...rest, boatTypeKey: rest.boatTypeKey || undefined, title: title.trim() || undefined });
      await load();
      setEditMode(false);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Kayıt başarısız");
    } finally {
      setEditBusy(false);
    }
  }

  async function savePricing(modelKey: string) {
    if (!boat) return;
    const entry = pricingEdit[modelKey];
    if (!entry) return;
    setPricingBusy(modelKey);
    try {
      await api.updateBoatPricing(boat.id, modelKey, { price: Number(entry.price), currency: "TRY" });
      await load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Fiyat güncellenemedi");
    } finally {
      setPricingBusy(null);
    }
  }

  async function deletePhoto(photoId: string) {
    if (!boat) return;
    if (!(await confirmDialog({ title: "Fotoğrafı sil", text: "Bu fotoğraf ilandan kalıcı olarak silinir.", confirmLabel: "Sil", danger: true }))) return;
    setPhotoBusy(photoId);
    try {
      await api.deleteBoatPhoto(boat.id, photoId);
      await load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Fotoğraf silinemedi");
    } finally {
      setPhotoBusy(null);
    }
  }

  async function setCover(photoId: string) {
    if (!boat) return;
    setPhotoBusy(photoId);
    try {
      await api.setBoatPhotoCover(boat.id, photoId);
      await load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Kapak fotoğrafı ayarlanamadı");
    } finally {
      setPhotoBusy(null);
    }
  }

  async function reviewDocument(doc: Boat["documents"][number], status: "APPROVED" | "REJECTED") {
    if (!boat) return;
    let rejectionReason: string | undefined;
    if (status === "REJECTED") {
      const reason = await askReason({ title: "Belgeyi reddet", text: doc.label, label: "Reddetme sebebi", confirmLabel: "Reddet" });
      if (!reason) return;
      rejectionReason = reason;
    }
    setDocBusy(doc.id);
    try {
      await api.reviewBoatDocument(boat.id, doc.id, { status, rejectionReason });
      notify(status === "APPROVED" ? "Belge onaylandı." : "Belge reddedildi.", "success");
      await load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Belge güncellenemedi");
    } finally {
      setDocBusy(null);
    }
  }

  async function openDocument(documentId: string) {
    if (!boat) return;
    setDocBusy(documentId);
    try {
      const { url } = await api.getBoatDocumentUrl(boat.id, documentId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Belge açılamadı");
    } finally {
      setDocBusy(null);
    }
  }

  async function movePhoto(photos: Photo[], idx: number, dir: -1 | 1) {
    if (!boat) return;
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= photos.length) return;
    const reordered = [...photos];
    const tmp = reordered[idx]!;
    reordered[idx] = reordered[swapIdx]!;
    reordered[swapIdx] = tmp;
    const payload = reordered.map((p, i) => ({ id: p.id, sortOrder: i }));
    setPhotoBusy("reorder");
    try {
      await api.reorderBoatPhotos(boat.id, payload);
      await load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Sıralama güncellenemedi");
    } finally {
      setPhotoBusy(null);
    }
  }

  if (loading) return <SkeletonRows count={5} />;
  if (error && !boat) return <Alert>{error}</Alert>;
  if (!boat) return null;

  const feature = (key: string) => boat.featureValues.find((f) => f.featureKey === key)?.value;
  const place = [feature("city"), feature("country")].filter(Boolean).join(", ");
  const st = boatStatus(boat.status);
  const failing = boat.checklist.filter((i) => !i.pass && !i.warn);
  const text = (label: string, key: "rulesText" | "checkInNotes" | "checkOutNotes" | "description", rows = 3) => (
    <label className="block">
      <span className="cp-label">{label}</span>
      <textarea
        rows={rows}
        value={editFields[key]}
        onChange={(e) => setEditFields((f) => ({ ...f, [key]: e.target.value }))}
        className="cp-input"
      />
    </label>
  );

  return (
    <>
      <Link href="/boats" className="cp-link mb-3">
        <Icon name="arrow-left" className="cp-icon--sm" />
        İlanlar
      </Link>
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <StatusTag tone={st.tone}>{st.label}</StatusTag>
            {[MARKET_LABELS[boat.market], place, `No ${boat.listingNo ?? boat.id.slice(-8)}`].filter(Boolean).join(" · ")}
          </span>
        }
        title={boat.title ?? "İsimsiz ilan"}
        actions={
          <>
            <BoatActions boat={boat} onChanged={() => void load()} />
            {canManage ? (
              <Link href={`/boat-wizard/${boat.id}`} className="cp-btn cp-btn--secondary">
                <Icon name="pencil" />
                Sihirbazda düzenle
              </Link>
            ) : null}
          </>
        }
      />
      {boat.status === "REJECTED" && boat.rejectionReason ? (
        <Alert className="mb-6">Red sebebi: {boat.rejectionReason}</Alert>
      ) : null}

      <div className="cp-admin-stats mb-12">
        {[
          { label: "Onaylı rezervasyon", value: boat.stats.reservationCount },
          { label: "Bu rezervasyonların tutarı", value: moneyTr(boat.stats.totalRevenue) },
          { label: "Fotoğraf", value: boat.photos.length },
          { label: "Belge", value: boat.documents.length },
        ].map((s) => (
          <div key={s.label} className="cp-admin-stat">
            <div className="cp-admin-stat-label">{s.label}</div>
            <div className="cp-admin-stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="cp-split">
        <div className="min-w-0">
          <Section
            title="İlan bilgileri"
            action={
              moderates ? (
                <Button variant="link" onClick={() => setEditMode((e) => !e)}>
                  {editMode ? "Vazgeç" : "Metni düzenle"}
                </Button>
              ) : null
            }
          >
            {editMode ? (
              <div className="space-y-4">
                <label className="block">
                  <span className="cp-label">Başlık</span>
                  <input
                    value={editFields.title}
                    onChange={(e) => setEditFields((f) => ({ ...f, title: e.target.value }))}
                    className="cp-input"
                  />
                </label>
                <label className="block">
                  <span className="cp-label">Tekne tipi</span>
                  <select
                    value={editFields.boatTypeKey}
                    onChange={(e) => setEditFields((f) => ({ ...f, boatTypeKey: e.target.value }))}
                    className="cp-input"
                  >
                    <option value="">Seçilmedi</option>
                    {boatTypes.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                {text("Açıklama", "description", 6)}
                {text("Kurallar", "rulesText")}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {text("Biniş notları", "checkInNotes")}
                  {text("İniş notları", "checkOutNotes")}
                </div>
                <Button loading={editBusy} onClick={() => void saveFields()}>
                  Kaydet
                </Button>
              </div>
            ) : (
              <dl className="space-y-3">
                <Row label="Tekne tipi" value={boat.boatTypeLabel ?? "—"} />
                <Row label="Kiralama" value={boat.listingModels.map((m) => m.label).join(", ") || "—"} />
                <Row label="Eklenme" value={dateTr(boat.createdAt)} />
                {boat.submittedAt ? <Row label="Onaya gönderilme" value={dateTr(boat.submittedAt)} /> : null}
                {boat.reviewedAt ? <Row label="Son karar" value={dateTr(boat.reviewedAt)} /> : null}
                <Block label="Açıklama" value={boat.description} />
                <Block label="Kurallar" value={boat.rulesText} />
                <Block label="Biniş notları" value={boat.checkInNotes} />
                <Block label="İniş notları" value={boat.checkOutNotes} />
              </dl>
            )}
          </Section>

          <TranslationSection type="boats" id={boat.id} version={boat.updatedAt} canEdit={moderates} />

          <Section title={`Fotoğraflar (${boat.photos.length})`}>
            {boat.photos.length === 0 ? (
              <p className="cp-admin-text">Fotoğraf yüklenmemiş.</p>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {boat.photos.map((photo, idx) => (
                  <figure key={photo.id}>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] bg-gray-100">
                      {photo.publicUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo.publicUrl} alt={photo.altText ?? ""} loading="lazy" className="h-full w-full object-cover" />
                      ) : null}
                      {photo.isCover ? (
                        <span className="absolute left-2 top-2">
                          <StatusTag tone="info">Kapak</StatusTag>
                        </span>
                      ) : null}
                    </div>
                    {moderates ? (
                      <figcaption className="mt-1 flex items-center justify-between gap-1">
                        {photo.isCover ? (
                          <span />
                        ) : (
                          <Button variant="link" disabled={photoBusy !== null} onClick={() => void setCover(photo.id)}>
                            Kapak yap
                          </Button>
                        )}
                        <span className="flex">
                          <button
                            type="button"
                            aria-label="Öne al"
                            disabled={photoBusy !== null || idx === 0}
                            onClick={() => void movePhoto(boat.photos, idx, -1)}
                            className="cp-icon-btn !h-9 !w-9 disabled:opacity-30"
                          >
                            <Icon name="chevron-left" className="cp-icon--sm" />
                          </button>
                          <button
                            type="button"
                            aria-label="Arkaya al"
                            disabled={photoBusy !== null || idx === boat.photos.length - 1}
                            onClick={() => void movePhoto(boat.photos, idx, 1)}
                            className="cp-icon-btn !h-9 !w-9 disabled:opacity-30"
                          >
                            <Icon name="chevron-right" className="cp-icon--sm" />
                          </button>
                          <button
                            type="button"
                            aria-label="Fotoğrafı sil"
                            disabled={photoBusy !== null}
                            onClick={() => void deletePhoto(photo.id)}
                            className="cp-icon-btn !h-9 !w-9 disabled:opacity-30"
                          >
                            <Icon name="trash-2" className="cp-icon--sm" />
                          </button>
                        </span>
                      </figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
            )}
          </Section>
        </div>

        <aside className="space-y-4">
          <div className="cp-card">
            <h2 className="cp-admin-h">Onay kontrolü</h2>
            <ul className="mt-3 space-y-2">
              {boat.checklist.map((item) => (
                <li key={item.key} className="flex items-center gap-2.5">
                  <Icon
                    name={item.pass ? "check" : item.warn ? "circle-alert" : "x"}
                    className={`cp-icon--sm ${item.pass ? "text-green-600" : item.warn ? "text-amber-600" : "text-red-600"}`}
                  />
                  <span className={item.pass ? "text-gray-600" : ""}>{item.label}</span>
                </li>
              ))}
            </ul>
            {failing.length > 0 && canManage && boat.status !== "ACTIVE" ? (
              <Link href={`/boat-wizard/${boat.id}`} className="cp-btn cp-btn--secondary cp-btn--block mt-4">
                Eksikleri tamamla
              </Link>
            ) : null}
          </div>

          <div className="cp-card">
            <h2 className="cp-admin-h">Belgeler</h2>
            {boat.documents.length === 0 ? <p className="cp-admin-text mt-2">Belge yüklenmemiş.</p> : null}
            <ul className="cp-list">
              {boat.documents.map((doc) => {
                const ds = documentStatus(doc.status);
                return (
                  <li key={doc.id} className="py-3">
                    <div className="flex items-start justify-between gap-3">
                      <span>{doc.label}</span>
                      <StatusTag tone={ds.tone}>{ds.label}</StatusTag>
                    </div>
                    {doc.rejectionReason ? <p className="cp-hint">{doc.rejectionReason}</p> : null}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {can("documents.read") ? (
                        <Button size="sm" variant="secondary" disabled={docBusy !== null} onClick={() => void openDocument(doc.id)}>
                          Aç
                        </Button>
                      ) : null}
                      {moderates && doc.status !== "APPROVED" ? (
                        <Button size="sm" disabled={docBusy !== null} onClick={() => void reviewDocument(doc, "APPROVED")}>
                          Onayla
                        </Button>
                      ) : null}
                      {moderates && doc.status !== "REJECTED" ? (
                        <Button size="sm" variant="danger" disabled={docBusy !== null} onClick={() => void reviewDocument(doc, "REJECTED")}>
                          Reddet
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {boat.pricing.length > 0 ? (
            <div className="cp-card">
              <h2 className="cp-admin-h">Fiyat</h2>
              <div className="mt-3 space-y-3">
                {boat.pricing.map((p) => {
                  const entry = pricingEdit[p.listingModelKey] ?? { price: String(p.price), currency: p.currency };
                  const label = boat.listingModels.find((m) => m.listingModelKey === p.listingModelKey)?.label ?? p.listingModelKey;
                  if (!can("listings.pricing")) return <Row key={p.listingModelKey} label={label} value={moneyTr(p.price, p.currency)} />;
                  return (
                    <label key={p.listingModelKey} className="block">
                      <span className="cp-label">{label} (₺)</span>
                      <span className="flex gap-2">
                        <input
                          inputMode="numeric"
                          value={entry.price}
                          onChange={(e) =>
                            setPricingEdit((prev) => ({
                              ...prev,
                              [p.listingModelKey]: { ...entry, price: e.target.value.replace(/[^\d.]/g, "") },
                            }))
                          }
                          className="cp-input"
                        />
                        <Button
                          variant="secondary"
                          loading={pricingBusy === p.listingModelKey}
                          disabled={!(Number(entry.price) > 0) || Number(entry.price) === p.price}
                          onClick={() => void savePricing(p.listingModelKey)}
                        >
                          Kaydet
                        </Button>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="cp-card">
            <h2 className="cp-admin-h">Kaptan</h2>
            <dl className="mt-3 space-y-2">
              <Row label="Ad soyad" value={boat.owner.fullName ?? "—"} />
              <Row label="E-posta" value={boat.owner.email ?? "—"} />
              <Row label="Telefon" value={boat.owner.phone ?? "—"} />
            </dl>
            {can("users.read") ? (
              <Link href={`/users/${boat.owner.id}`} className="cp-link mt-4">
                Kaptan sayfasını aç
              </Link>
            ) : null}
          </div>
        </aside>
      </div>

      <div className="mt-14">
        <Section title="Takvim">
          <BoatCalendarPanel boatId={boat.id} />
        </Section>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-gray-500">{label}</dt>
      <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

function Block({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-gray-500">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
