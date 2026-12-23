"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ExperienceListItemDTO } from "@ahoy/shared";
import { ExperienceStatus } from "@ahoy/shared";
import {
  Alert,
  Button,
  EmptyState,
  Icon,
  List,
  Modal,
  PageHeader,
  Progress,
  SkeletonRows,
  StatusTag,
  type Tone,
} from "../../components/ds";
import { AppShell } from "../../components/layout/AppShell";
import { api, ApiError } from "../../lib/api";
import { EXPERIENCE_CATEGORY_LABELS, EXPERIENCE_STATUS_LABELS } from "../../lib/experience";

/** Durum etiketi tonu — Teknelerim ile uyumlu: küçük, sade, pastel. */
const STATUS_TONE: Record<ExperienceStatus, Tone> = {
  [ExperienceStatus.DRAFT]: "neutral",
  [ExperienceStatus.PENDING_REVIEW]: "warning",
  [ExperienceStatus.CHANGES_REQUESTED]: "warning",
  [ExperienceStatus.APPROVED]: "info",
  [ExperienceStatus.ACTIVE]: "success",
  [ExperienceStatus.PAUSED]: "neutral",
  [ExperienceStatus.REJECTED]: "danger",
};

function formatDuration(minutes: number): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h} sa ${m} dk`;
  if (h > 0) return `${h} saat`;
  return `${m} dk`;
}

function ExperienceCard({
  exp,
  busy,
  onEdit,
  onToggle,
  onDelete,
  canToggle,
}: {
  exp: ExperienceListItemDTO;
  busy: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
  canToggle: boolean;
}) {
  const isDraft = exp.status === ExperienceStatus.DRAFT;
  const duration = formatDuration(exp.durationMinutes);
  const percent = Math.max(5, exp.completionPercent);

  return (
    <div className="cp-exp-row flex flex-wrap items-start gap-4">
      {/* Sol: küçük görsel */}
      <span className="cp-thumb">
        {exp.coverPhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={exp.coverPhotoUrl} alt={exp.title} />
        ) : (
          <Icon name="star" />
        )}
      </span>

      {/* Orta: içerik */}
      <div className="cp-row-main">
        <h3 className="cp-row-title">
          <span className="cp-truncate">{exp.title || "İsimsiz taslak"}</span>
          <StatusTag tone={STATUS_TONE[exp.status]}>{EXPERIENCE_STATUS_LABELS[exp.status]}</StatusTag>
        </h3>

        {exp.shortDescription ? (
          <p className="cp-row-sub">
            <span className="cp-truncate">{exp.shortDescription}</span>
          </p>
        ) : null}

        <p className="cp-row-meta">
          {exp.category ? <span>{EXPERIENCE_CATEGORY_LABELS[exp.category]}</span> : null}
          {duration ? (
            <span>
              <Icon name="clock" />
              {duration}
            </span>
          ) : null}
          {exp.maxParticipants > 0 ? (
            <span>
              <Icon name="users" />
              Maks. {exp.maxParticipants} kişi
            </span>
          ) : null}
          {exp.basePrice > 0 ? (
            <span className="cp-exp-price">
              {exp.basePrice.toLocaleString("tr-TR")} {exp.currency} / kişi
            </span>
          ) : null}
        </p>

        {isDraft ? (
          <div className="max-w-xs">
            <p className="cp-exp-progress-head">
              <span>Tamamlanma</span>
              <span>{exp.completionPercent}%</span>
            </p>
            <Progress percent={percent} />
          </div>
        ) : null}
      </div>

      {/* Sağ (telefonda alt satır): eylemler */}
      <div className="cp-exp-actions flex w-full flex-wrap items-center gap-x-5 gap-y-2 md:ml-auto md:w-auto md:self-center">
        {exp.status === ExperienceStatus.ACTIVE ? (
          <Link href={`/deneyimlerim/${exp.id}/preview`} className="cp-link">
            <Icon name="eye" />
            Önizle
          </Link>
        ) : null}
        {canToggle ? (
          <button type="button" disabled={busy} onClick={onToggle} className="cp-link">
            {exp.status === ExperienceStatus.ACTIVE ? "Duraklat" : "Yayına al"}
          </button>
        ) : null}
        <Button variant="secondary" size="sm" icon="pencil" onClick={onEdit}>
          Düzenle
        </Button>
        {exp.status !== ExperienceStatus.ACTIVE ? (
          <Button
            variant="ghost"
            size="icon"
            icon="trash-2"
            disabled={busy}
            onClick={onDelete}
            title="Sil"
          />
        ) : null}
      </div>
    </div>
  );
}

function ExperiencesContent() {
  const router = useRouter();
  const [items, setItems] = useState<ExperienceListItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExperienceListItemDTO | null>(null);

  async function load() {
    try {
      const data = await api.myExperiences();
      setItems(data.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Deneyimler yüklenemedi");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createNew() {
    setCreating(true);
    setError(null);
    try {
      const exp = await api.createExperience();
      router.push(`/deneyimlerim/${exp.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Deneyim oluşturulamadı");
      setCreating(false);
    }
  }

  async function toggleStatus(item: ExperienceListItemDTO) {
    setBusyId(item.id);
    try {
      const next =
        item.status === ExperienceStatus.ACTIVE
          ? ExperienceStatus.PAUSED
          : ExperienceStatus.ACTIVE;
      await api.toggleExperienceStatus(item.id, next);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Durum güncellenemedi");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    const item = deleteTarget;
    if (!item) return;
    setBusyId(item.id);
    try {
      await api.deleteExperience(item.id);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Silinemedi");
    } finally {
      setBusyId(null);
    }
  }

  const toggleable = new Set<ExperienceStatus>([
    ExperienceStatus.APPROVED,
    ExperienceStatus.ACTIVE,
    ExperienceStatus.PAUSED,
  ]);

  return (
    <>
      <PageHeader
        title="Deneyimlerim"
        lead="Tekneden bağımsız tur ve aktivite ilanları"
        actions={
          <Button icon="plus" onClick={() => void createNew()} disabled={creating}>
            {creating ? "Oluşturuluyor…" : "Yeni Deneyim Ekle"}
          </Button>
        }
      />

      {error ? (
        <Alert variant="danger" className="mb-6">
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <SkeletonRows count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Henüz deneyim yok"
          text="Tekne turu, su sporları veya gün batımı aktivitesi gibi bağımsız deneyimler ekleyebilirsin."
          action={
            <Button variant="secondary" icon="plus" onClick={() => void createNew()} disabled={creating}>
              İlk Deneyimini Ekle
            </Button>
          }
        />
      ) : (
        <List>
          {items.map((item) => (
            <li key={item.id}>
              <ExperienceCard
                exp={item}
                busy={busyId === item.id}
                canToggle={toggleable.has(item.status)}
                onEdit={() => router.push(`/deneyimlerim/${item.id}`)}
                onToggle={() => void toggleStatus(item)}
                onDelete={() => setDeleteTarget(item)}
              />
            </li>
          ))}
        </List>
      )}

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Deneyimi sil"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Vazgeç
            </Button>
            <Button
              variant="danger"
              disabled={busyId === deleteTarget?.id}
              onClick={() => void confirmDelete()}
            >
              Evet, sil
            </Button>
          </>
        }
      >
        <p className="cp-exp-text">
          &quot;{deleteTarget?.title || "Bu deneyimi"}&quot; kalıcı olarak silmek istediğine emin
          misin? Bu işlem geri alınamaz.
        </p>
      </Modal>
    </>
  );
}

export default function ExperiencesPage() {
  return (
    <AppShell active="experiences">
      <ExperiencesContent />
    </AppShell>
  );
}
