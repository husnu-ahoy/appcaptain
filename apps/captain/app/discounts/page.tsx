"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DiscountDayFilter,
  DiscountTarget,
  DiscountType,
  DISCOUNT_DAY_FILTER_LABELS,
  DISCOUNT_TARGET_LABELS,
  formatDiscountValue,
  type DiscountDTO,
} from "@ahoy/shared";
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  Field,
  Icon,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
} from "../../components/ds";
import { AppShell } from "../../components/layout/AppShell";
import { useAuth } from "../../components/auth-provider";
import { api, ApiError } from "../../lib/api";

const TARGET_FILTERS: (DiscountTarget | "ALL")[] = [
  "ALL",
  DiscountTarget.BOAT,
  DiscountTarget.EXPERIENCE,
  DiscountTarget.ALL_BOATS,
  DiscountTarget.ALL_EXPERIENCES,
];

function formatDate(value: string | Date | null): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" });
}

function DiscountsContent() {
  const { isAuthenticated, loading: authLoading, user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [discounts, setDiscounts] = useState<DiscountDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTarget, setFilterTarget] = useState<DiscountTarget | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<DiscountDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DiscountDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    void load();
  }, [authLoading, isAuthenticated]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { discounts } = await api.listDiscounts({ limit: 100 });
      setDiscounts(discounts);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError("Bu sayfayı görüntülemek için yönetici (admin) yetkisi gerekiyor.");
      } else {
        setError(err instanceof ApiError ? err.message : "İndirimler yüklenemedi");
      }
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return discounts.filter((d) => {
      if (filterTarget !== "ALL" && d.target !== filterTarget) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        (d.description ?? "").toLowerCase().includes(q) ||
        (d.boat?.name ?? "").toLowerCase().includes(q) ||
        (d.experience?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [discounts, filterTarget, search]);

  const stats = useMemo(() => {
    const active = discounts.filter((d) => d.isActive).length;
    const boat = discounts.filter(
      (d) => d.target === DiscountTarget.BOAT || d.target === DiscountTarget.ALL_BOATS
    ).length;
    const experience = discounts.filter(
      (d) => d.target === DiscountTarget.EXPERIENCE || d.target === DiscountTarget.ALL_EXPERIENCES
    ).length;
    const uses = discounts.reduce((sum, d) => sum + d.usedCount, 0);
    return { active, boat, experience, uses };
  }, [discounts]);

  async function toggle(id: string) {
    setBusyId(id);
    try {
      const { discount } = await api.toggleDiscount(id);
      setDiscounts((list) => list.map((d) => (d.id === id ? discount : d)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Durum güncellenemedi");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await api.deleteDiscount(deleteTarget.id);
      setDiscounts((list) => list.filter((d) => d.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "İndirim silinemedi");
    } finally {
      setBusyId(null);
    }
  }

  function openCreate() {
    setEditing(null);
    setShowModal(true);
  }

  function openEdit(discount: DiscountDTO) {
    setEditing(discount);
    setShowModal(true);
  }

  const summary = [
    { label: "Aktif İndirimler", value: stats.active },
    { label: "Tekne İndirimleri", value: stats.boat },
    { label: "Deneyim İnd.", value: stats.experience },
    { label: "Toplam Kullanım", value: stats.uses },
  ];

  return (
    <>
      <PageHeader
        title="İndirim Yönetimi"
        lead="Tekne ve deneyimlere tarih/saat bazlı indirim tanımla."
        actions={
          <Button icon="plus" onClick={openCreate}>
            Yeni İndirim
          </Button>
        }
      />

      {/* Özet: kutusuz, ince ayraçlar arasında */}
      <ul className="cp-disc-summary">
        {summary.map((stat) => (
          <li key={stat.label}>
            <span className="cp-disc-summary-label">{stat.label}</span>
            <span className="cp-disc-summary-value">{stat.value}</span>
          </li>
        ))}
      </ul>

      {error ? (
        <Alert variant="danger" className="cp-disc-alert">
          {error}
        </Alert>
      ) : null}

      {/* Filters */}
      <div className="cp-disc-toolbar">
        <div className="cp-disc-search">
          <Icon name="search" />
          <Input
            placeholder="İndirim ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="cp-chips">
          {TARGET_FILTERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterTarget(t)}
              aria-pressed={filterTarget === t}
              className="cp-chip"
            >
              {t === "ALL" ? "Tümü" : DISCOUNT_TARGET_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <p className="cp-note cp-disc-loading">
          <span className="cp-spinner" aria-hidden /> Yükleniyor…
        </p>
      ) : filtered.length === 0 ? (
        <NoDiscounts onCreate={openCreate} hasAny={discounts.length > 0} disabled={!!error} />
      ) : (
        <DiscountTable
          discounts={filtered}
          busyId={busyId}
          onToggle={toggle}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
        />
      )}

      {showModal && (
        <DiscountModal
          editing={editing}
          isAdmin={isAdmin}
          onClose={() => setShowModal(false)}
          onSaved={async () => {
            setShowModal(false);
            await load();
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDelete
          discount={deleteTarget}
          busy={busyId === deleteTarget.id}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}
    </>
  );
}

function NoDiscounts({
  onCreate,
  hasAny,
  disabled,
}: {
  onCreate: () => void;
  hasAny: boolean;
  disabled: boolean;
}) {
  if (disabled) return null;
  return (
    <EmptyState
      title={hasAny ? "Sonuç bulunamadı" : "Henüz indirim yok"}
      text={
        hasAny
          ? "Filtre veya aramanı değiştirmeyi dene."
          : "Tekne veya deneyimlere özel indirim tanımlayarak başla."
      }
      action={
        !hasAny ? (
          // Sayfanın tek dolu düğmesi başlıktaki "Yeni İndirim"; burada çerçeveli.
          <Button variant="secondary" icon="plus" onClick={onCreate}>
            Yeni İndirim
          </Button>
        ) : undefined
      }
    />
  );
}

/* ------------------------------ Liste hücreleri ------------------------------ */

function DiscountName({ d }: { d: DiscountDTO }) {
  return (
    <div className="min-w-0">
      <p className="cp-disc-name">{d.name}</p>
      {d.description && <p className="cp-disc-desc">{d.description}</p>}
    </div>
  );
}

function DiscountValue({ d }: { d: DiscountDTO }) {
  return <span className="cp-disc-value">{formatDiscountValue(d.type, d.value)}</span>;
}

function TargetCell({ d }: { d: DiscountDTO }) {
  return (
    <>
      <span>{DISCOUNT_TARGET_LABELS[d.target]}</span>
      {d.boat && <span className="cp-disc-sub">{d.boat.name}</span>}
      {d.experience && <span className="cp-disc-sub">{d.experience.name}</span>}
    </>
  );
}

function DateRangeCell({ d }: { d: DiscountDTO }) {
  return (
    <>
      <span className="cp-disc-meta">
        <Icon name="calendar-days" />
        {d.startDate && d.endDate ? (
          <span>
            <span className="cp-disc-nowrap">{formatDate(d.startDate)}</span> –{" "}
            <span className="cp-disc-nowrap">{formatDate(d.endDate)}</span>
          </span>
        ) : (
          <span className="cp-disc-muted">Süresiz</span>
        )}
      </span>
      {d.dayFilter && d.dayFilter !== DiscountDayFilter.ALL && (
        <span className="cp-disc-sub">{DISCOUNT_DAY_FILTER_LABELS[d.dayFilter]}</span>
      )}
    </>
  );
}

function TimeCell({ d }: { d: DiscountDTO }) {
  return d.timeStart && d.timeEnd ? (
    <span className="cp-disc-meta cp-disc-nowrap">
      <Icon name="clock" />
      {d.timeStart} – {d.timeEnd}
    </span>
  ) : (
    <span className="cp-disc-muted">Tüm gün</span>
  );
}

function UsageCell({ d }: { d: DiscountDTO }) {
  return (
    <span className="cp-disc-nowrap">
      {d.usedCount}
      {d.maxUses != null && <span className="cp-disc-muted"> / {d.maxUses}</span>}
    </span>
  );
}

function DiscountTable({
  discounts,
  busyId,
  onToggle,
  onEdit,
  onDelete,
}: {
  discounts: DiscountDTO[];
  busyId: string | null;
  onToggle: (id: string) => void;
  onEdit: (d: DiscountDTO) => void;
  onDelete: (d: DiscountDTO) => void;
}) {
  const statusSwitch = (d: DiscountDTO) => (
    <button
      type="button"
      onClick={() => onToggle(d.id)}
      disabled={busyId === d.id}
      aria-label={d.isActive ? "Pasifleştir" : "Aktifleştir"}
      className={d.isActive ? "cp-disc-switch is-on" : "cp-disc-switch"}
    />
  );
  const actions = (d: DiscountDTO) => (
    <div className="cp-disc-actions">
      <Button variant="ghost" size="icon" icon="pencil" onClick={() => onEdit(d)} aria-label="Düzenle" />
      <Button variant="ghost" size="icon" icon="trash-2" onClick={() => onDelete(d)} aria-label="Sil" />
    </div>
  );

  return (
    <DataTable
      rows={discounts}
      rowKey={(d) => d.id}
      columns={[
        { key: "name", header: "İndirim Adı", cell: (d) => <DiscountName d={d} /> },
        { key: "target", header: "Hedef", cell: (d) => <TargetCell d={d} /> },
        { key: "value", header: "Değer", cell: (d) => <DiscountValue d={d} /> },
        { key: "dates", header: "Tarih Aralığı", cell: (d) => <DateRangeCell d={d} /> },
        { key: "time", header: "Saat", cell: (d) => <TimeCell d={d} /> },
        { key: "uses", header: "Kullanım", cell: (d) => <UsageCell d={d} /> },
        { key: "status", header: "Durum", cell: statusSwitch },
        { key: "actions", header: null, cell: actions },
      ]}
      card={(d) => (
        <>
          <div className="cp-disc-card-head">
            <DiscountName d={d} />
            <DiscountValue d={d} />
          </div>
          <dl className="cp-disc-facts">
            <div>
              <dt>Hedef</dt>
              <dd>
                <TargetCell d={d} />
              </dd>
            </div>
            <div>
              <dt>Kullanım</dt>
              <dd>
                <UsageCell d={d} />
              </dd>
            </div>
            <div>
              <dt>Tarih Aralığı</dt>
              <dd>
                <DateRangeCell d={d} />
              </dd>
            </div>
            <div>
              <dt>Saat</dt>
              <dd>
                <TimeCell d={d} />
              </dd>
            </div>
          </dl>
          <div className="cp-disc-card-foot">
            {statusSwitch(d)}
            {actions(d)}
          </div>
        </>
      )}
    />
  );
}

function ConfirmDelete({
  discount,
  busy,
  onCancel,
  onConfirm,
}: {
  discount: DiscountDTO;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open
      onClose={onCancel}
      title="İndirimi sil"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            İptal
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={busy}>
            {busy ? "Siliniyor…" : "Sil"}
          </Button>
        </>
      }
    >
      <p className="cp-disc-confirm">
        <span className="cp-disc-confirm-name">{discount.name}</span> indirimini kalıcı
        olarak silmek istediğine emin misin? Bu işlem geri alınamaz.
      </p>
    </Modal>
  );
}

/* ------------------------------ Create / Edit modal ------------------------------ */

interface FormState {
  name: string;
  description: string;
  type: DiscountType;
  value: string;
  target: DiscountTarget;
  boatId: string;
  experienceId: string;
  startDate: string;
  endDate: string;
  timeStart: string;
  timeEnd: string;
  dayFilter: DiscountDayFilter;
  maxUses: string;
  isActive: boolean;
}

function isoToDateInput(value: string | null): string {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function initialForm(editing: DiscountDTO | null): FormState {
  return {
    name: editing?.name ?? "",
    description: editing?.description ?? "",
    type: editing?.type ?? DiscountType.PERCENTAGE,
    value: editing ? String(editing.value) : "",
    target: editing?.target ?? DiscountTarget.BOAT,
    boatId: editing?.boatId ?? "",
    experienceId: editing?.experienceId ?? "",
    startDate: isoToDateInput(editing?.startDate ?? null),
    endDate: isoToDateInput(editing?.endDate ?? null),
    timeStart: editing?.timeStart ?? "",
    timeEnd: editing?.timeEnd ?? "",
    dayFilter: editing?.dayFilter ?? DiscountDayFilter.ALL,
    maxUses: editing?.maxUses != null ? String(editing.maxUses) : "",
    isActive: editing?.isActive ?? true,
  };
}

const TARGET_OPTIONS: {
  value: DiscountTarget;
  label: string;
  desc: string;
}[] = [
  { value: DiscountTarget.BOAT, label: "Belirli Tekne", desc: "Tek bir teknede geçerli" },
  { value: DiscountTarget.EXPERIENCE, label: "Belirli Deneyim", desc: "Tek bir deneyimde geçerli" },
  { value: DiscountTarget.ALL_BOATS, label: "Tüm Tekneler", desc: "Her teknede uygulanır" },
  { value: DiscountTarget.ALL_EXPERIENCES, label: "Tüm Deneyimler", desc: "Her deneyimde uygulanır" },
];

function DiscountModal({
  editing,
  isAdmin,
  onClose,
  onSaved,
}: {
  editing: DiscountDTO | null;
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const targetOptions = isAdmin
    ? TARGET_OPTIONS
    : TARGET_OPTIONS.filter(
        (o) => o.value === DiscountTarget.BOAT || o.value === DiscountTarget.EXPERIENCE
      );
  const [form, setForm] = useState<FormState>(() => initialForm(editing));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof FormState>(key: K, val: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: val }));

  function validate(): string | null {
    if (form.name.trim().length < 2) return "İndirim adı en az 2 karakter olmalı";
    const value = Number(form.value);
    if (!value || value <= 0) return "Geçerli bir indirim değeri gir";
    if (form.type === DiscountType.PERCENTAGE && value > 100)
      return "Yüzde 100'den fazla olamaz";
    if (form.target === DiscountTarget.BOAT && !form.boatId)
      return "Tekne indirimi için tekne seçmelisin";
    if (form.target === DiscountTarget.EXPERIENCE && !form.experienceId)
      return "Deneyim indirimi için deneyim seçmelisin";
    if (form.startDate && form.endDate && form.endDate < form.startDate)
      return "Bitiş tarihi başlangıçtan önce olamaz";
    if (form.timeStart && form.timeEnd && form.timeEnd <= form.timeStart)
      return "Bitiş saati başlangıçtan sonra olmalı";
    return null;
  }

  async function handleSubmit() {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    setError(null);
    const payload = {
      name: form.name.trim(),
      type: form.type,
      value: Number(form.value),
      target: form.target,
      dayFilter: form.dayFilter,
      isActive: form.isActive,
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
      ...(form.target === DiscountTarget.BOAT ? { boatId: form.boatId } : {}),
      ...(form.target === DiscountTarget.EXPERIENCE ? { experienceId: form.experienceId } : {}),
      ...(form.startDate
        ? { startDate: new Date(`${form.startDate}T00:00:00.000Z`).toISOString() }
        : {}),
      ...(form.endDate
        ? { endDate: new Date(`${form.endDate}T23:59:59.000Z`).toISOString() }
        : {}),
      ...(form.timeStart ? { timeStart: form.timeStart } : {}),
      ...(form.timeEnd ? { timeEnd: form.timeEnd } : {}),
      ...(form.maxUses ? { maxUses: Number(form.maxUses) } : {}),
    };
    try {
      if (editing) {
        await api.updateDiscount(editing.id, payload);
      } else {
        await api.createDiscount(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "İndirim kaydedilemedi");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "İndirimi Düzenle" : "Yeni İndirim Tanımla"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            İptal
          </Button>
          <Button onClick={handleSubmit} disabled={busy}>
            {busy ? "Kaydediliyor…" : editing ? "Değişiklikleri Kaydet" : "İndirimi Oluştur"}
          </Button>
        </>
      }
    >
      <p className="cp-disc-modal-lead">
        Tekne veya deneyime özel indirim {editing ? "güncelle" : "ekle"}
      </p>

      {error ? (
        <Alert variant="danger" className="cp-disc-alert">
          {error}
        </Alert>
      ) : null}

      <Field label="İndirim Adı" required>
        <Input
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder="Örn: Yaz Sezonu İndirimi, Sabah Turu"
        />
      </Field>

      <div className="cp-field">
        <Label>
          Açıklama <span className="cp-disc-optional">(opsiyonel)</span>
        </Label>
        <Input
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="Dahili not"
        />
      </div>

      <div className="cp-field">
        <Label required>İndirim Hedefi</Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {targetOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => set("target", opt.value)}
              aria-pressed={form.target === opt.value}
              className="cp-disc-option"
            >
              <span className="cp-disc-option-title">{opt.label}</span>
              <span className="cp-disc-option-text">{opt.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {form.target === DiscountTarget.BOAT && (
        <div className="cp-field">
          <Label required>Tekne Seç</Label>
          <OptionSelector kind="boat" value={form.boatId} onChange={(id) => set("boatId", id)} />
        </div>
      )}
      {form.target === DiscountTarget.EXPERIENCE && (
        <div className="cp-field">
          <Label required>Deneyim Seç</Label>
          <OptionSelector
            kind="experience"
            value={form.experienceId}
            onChange={(id) => set("experienceId", id)}
          />
        </div>
      )}

      <div className="cp-field">
        <Label required>İndirim Türü ve Değeri</Label>
        <div className="flex gap-3">
          <div className="cp-disc-seg">
            {[
              { value: DiscountType.PERCENTAGE, label: "%" },
              { value: DiscountType.FIXED, label: "₺" },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => set("type", t.value)}
                aria-pressed={form.type === t.value}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="cp-disc-amount min-w-0 flex-1">
            <span className="cp-disc-amount-unit">
              {form.type === DiscountType.PERCENTAGE ? "%" : "₺"}
            </span>
            <Input
              type="number"
              min={1}
              max={form.type === DiscountType.PERCENTAGE ? 100 : undefined}
              value={form.value}
              onChange={(e) => set("value", e.target.value)}
              placeholder={form.type === DiscountType.PERCENTAGE ? "20" : "500"}
            />
          </div>
        </div>
        {form.type === DiscountType.PERCENTAGE && Number(form.value) > 0 && (
          <p className="cp-hint">
            Fiyat üzerinden %{form.value} indirim uygulanacak
          </p>
        )}
      </div>

      <div className="cp-field">
        <Label>
          Tarih Aralığı
          <span className="cp-disc-optional">(boş = süresiz)</span>
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <p className="cp-disc-sublabel">Başlangıç</p>
            <Input
              type="date"
              value={form.startDate}
              onChange={(e) => set("startDate", e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <p className="cp-disc-sublabel">Bitiş</p>
            <Input
              type="date"
              value={form.endDate}
              min={form.startDate || undefined}
              onChange={(e) => set("endDate", e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="cp-field">
        <Label>
          Saat Aralığı
          <span className="cp-disc-optional">(boş = tüm gün)</span>
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <p className="cp-disc-sublabel">Başlangıç Saati</p>
            <Input
              type="time"
              value={form.timeStart}
              onChange={(e) => set("timeStart", e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <p className="cp-disc-sublabel">Bitiş Saati</p>
            <Input
              type="time"
              value={form.timeEnd}
              onChange={(e) => set("timeEnd", e.target.value)}
            />
          </div>
        </div>
        <p className="cp-hint">
          Örn: 09:00–12:00 → Sabah rezervasyonlarına indirim
        </p>
      </div>

      <div className="cp-field">
        <Label>Gün Filtresi</Label>
        <div className="cp-chips">
          {Object.values(DiscountDayFilter).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => set("dayFilter", d)}
              aria-pressed={form.dayFilter === d}
              className="cp-chip"
            >
              {DISCOUNT_DAY_FILTER_LABELS[d]}
            </button>
          ))}
        </div>
      </div>

      <div className="cp-field">
        <Label>
          Maksimum Kullanım
          <span className="cp-disc-optional">(boş = sınırsız)</span>
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Input
            type="number"
            min={1}
            value={form.maxUses}
            onChange={(e) => set("maxUses", e.target.value)}
            placeholder="Örn: 100"
          />
        </div>
      </div>

      <div className="cp-field">
        <label className="cp-disc-toggle">
          <button
            type="button"
            onClick={() => set("isActive", !form.isActive)}
            className={form.isActive ? "cp-disc-switch is-on" : "cp-disc-switch"}
          />
          <span>{form.isActive ? "Aktif" : "Pasif"}</span>
        </label>
      </div>
    </Modal>
  );
}

function OptionSelector({
  kind,
  value,
  onChange,
}: {
  kind: "boat" | "experience";
  value: string;
  onChange: (id: string) => void;
}) {
  const [options, setOptions] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const fetcher =
      kind === "boat" ? api.listDiscountBoatOptions() : api.listDiscountExperienceOptions();
    fetcher
      .then(({ items }) => {
        if (!cancelled) setOptions(items);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Liste yüklenemedi");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [kind]);

  if (loading) return <p className="cp-disc-state">Yükleniyor…</p>;
  if (error) return <p className="cp-error">{error}</p>;
  if (options.length === 0) {
    return (
      <p className="cp-disc-state">
        {kind === "boat" ? "Kayıtlı tekne bulunamadı." : "Kayıtlı deneyim bulunamadı."}
      </p>
    );
  }

  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Seç…</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </Select>
  );
}

export default function DiscountsPage() {
  return (
    <AppShell active="discounts">
      <DiscountsContent />
    </AppShell>
  );
}
