"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { readBoatMarket } from "@ahoy/shared";
import { wizardProgress } from "@ahoy/boat-wizard/progress";
import { useAuth } from "../../components/auth-provider";
import {
  Alert,
  ButtonLink,
  EmptyState,
  Icon,
  PageHeader,
  Progress,
  Skeleton,
  StatusTag,
  TextLink,
  type Tone,
} from "../../components/ds";
import { AppShell } from "../../components/layout/AppShell";
import { api, ApiError } from "../../lib/api";
import { useMyBoats } from "../../lib/hooks";
import { STATUS_LABELS } from "../../lib/onboarding";
import type { ApprovalType, BoatListItem, BoatStatus } from "../../lib/types";

/** Başlığın yanındaki küçük, pastel durum etiketi. */
const STATUS_TONE: Record<BoatStatus, Tone> = {
  DRAFT: "neutral",
  PENDING_REVIEW: "warning",
  ACTIVE: "success",
  REJECTED: "danger",
  SUSPENDED: "neutral",
};

const BOAT_TYPE_TR: Record<string, string> = {
  sailboat: "Yelkenli",
  sailing_yacht: "Yelkenli",
  motoryacht: "Motoryat",
  motor_yacht: "Motoryat",
  motorboat: "Motorbot",
  catamaran: "Katamaran",
  gulet: "Gulet",
  speedboat: "Sürat teknesi",
  speed_boat: "Sürat teknesi",
  rib: "Şişme bot",
  luxury_yacht: "Lüks yat",
  fishing_boat: "Balıkçı teknesi",
  trawler: "Trawler",
};

const MARKET_LABEL = { istanbul: "İstanbul", coastal: "Ege ve Akdeniz" } as const;

/** Liste filtreleri; yalnızca o durumda teknesi olan sekmeler gösterilir. */
const FILTERS: { id: "ALL" | BoatStatus; label: string }[] = [
  { id: "ALL", label: "Tümü" },
  { id: "ACTIVE", label: "Yayında" },
  { id: "PENDING_REVIEW", label: "İncelemede" },
  { id: "DRAFT", label: "Taslak" },
  { id: "REJECTED", label: "Reddedildi" },
  { id: "SUSPENDED", label: "Askıda" },
];

function updatedLabel(value: string | Date): string {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  if (Number.isNaN(diff)) return "";
  if (diff < hour) return "az önce güncellendi";
  if (diff < day) return "bugün güncellendi";
  const days = Math.floor(diff / day);
  if (days < 30) return `${days} gün önce güncellendi`;
  return `${date.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" })} güncellendi`;
}

function CardMenu({
  boat,
  busy,
  onRemove,
}: {
  boat: BoatListItem;
  busy: boolean;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="cp-pop" ref={ref}>
      <button
        type="button"
        aria-label={`${boat.title || "Tekne"} seçenekleri`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen((o) => !o)}
        className="cp-icon-btn cp-boats-more"
      >
        <Icon name="ellipsis" />
      </button>
      {open ? (
        <div role="menu" className="cp-menu">
          <a
            role="menuitem"
            href={`/teknelerim/${boat.id}/onizleme`}
            target="_blank"
            rel="noreferrer"
            className="cp-menu-item"
            onClick={() => setOpen(false)}
          >
            <Icon name="eye" />
            Önizle
          </a>
          {boat.status !== "DRAFT" ? (
            <Link role="menuitem" href={`/takvim?tekne=${boat.id}`} className="cp-menu-item">
              <Icon name="calendar-days" />
              Takvim
            </Link>
          ) : null}
          <div className="cp-menu-sep" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRemove();
            }}
            className="cp-menu-item cp-boats-danger"
          >
            <Icon name="trash-2" />
            Sil
          </button>
        </div>
      ) : null}
    </div>
  );
}

function InstantSwitch({ on, busy, onToggle }: { on: boolean; busy: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="cp-boats-switch-label">Anında rezervasyon</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Anında rezervasyon"
        disabled={busy}
        onClick={onToggle}
        className="cp-boats-switch"
      >
        <span aria-hidden />
      </button>
    </div>
  );
}

function BoatCard({
  boat,
  busy,
  onToggleInstant,
  onRemove,
}: {
  boat: BoatListItem;
  busy: boolean;
  onToggleInstant: () => void;
  onRemove: () => void;
}) {
  const cover = boat.photos?.find((p) => p.isCover)?.publicUrl ?? boat.photos?.[0]?.publicUrl;
  const isDraft = boat.status === "DRAFT";
  const market = readBoatMarket(boat.structuredRules);
  const progress = wizardProgress({
    completedSteps: boat.completedSteps ?? [],
    structuredRules: boat.structuredRules,
    photoCount: boat.photoCount,
    status: boat.status,
  });
  const type = boat.boatType ? BOAT_TYPE_TR[boat.boatType.key] ?? boat.boatType.label : null;
  const href = `/teknelerim/${boat.id}`;
  const title = boat.title || "İsimsiz taslak";
  // Silinmiş ya da açılamayan fotoğrafta boş kutu yerine "Fotoğraf eklenmedi" yer tutucusu gösterilir.
  const [broken, setBroken] = useState(false);

  return (
    <article className="cp-boats-card">
      <Link
        href={href}
        aria-label={`${title}: ${isDraft ? "düzenlemeye devam et" : "ilanı düzenle"}`}
        className="cp-boats-media"
      >
        {cover && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" onError={() => setBroken(true)} />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-2">
            <Icon name="sailboat" className="cp-icon--lg" />
            <span className="cp-boats-nophoto">Fotoğraf eklenmedi</span>
          </span>
        )}
      </Link>
      <div className="absolute right-3 top-3">
        <CardMenu boat={boat} busy={busy} onRemove={onRemove} />
      </div>

      <div className="cp-boats-body">
        <div className="flex min-w-0 items-center gap-3">
          <h3 className={boat.title ? "cp-boats-name cp-truncate flex-1" : "cp-boats-name cp-truncate flex-1 is-untitled"}>
            <Link href={href}>{title}</Link>
          </h3>
          <StatusTag tone={STATUS_TONE[boat.status]}>{STATUS_LABELS[boat.status]}</StatusTag>
        </div>
        <p className="cp-boats-meta cp-truncate mt-1">
          {[market ? MARKET_LABEL[market] : null, type, updatedLabel(boat.updatedAt)].filter(Boolean).join(" · ")}
        </p>

        {isDraft ? (
          <div className="mt-4">
            <div className="flex items-center gap-1" aria-hidden>
              {Array.from({ length: progress.total }, (_, i) => (
                <span key={i} className="flex-1">
                  <Progress percent={i < progress.done ? 100 : 0} />
                </span>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="cp-boats-meta cp-truncate min-w-0">
                <strong>
                  {progress.done}/{progress.total} adım
                </strong>
                {progress.nextLabel ? <> · Sıradaki: {progress.nextLabel}</> : " · Göndermeye hazır"}
              </span>
              <TextLink href={href}>Devam et</TextLink>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {boat.status === "ACTIVE" ? (
              <InstantSwitch on={boat.approvalType === "INSTANT"} busy={busy} onToggle={onToggleInstant} />
            ) : boat.status === "PENDING_REVIEW" ? (
              <p className="cp-boats-meta">Ekibimiz ilanını inceliyor. Sonucu e-postayla bildireceğiz.</p>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <ButtonLink href={href} block>
                İlanı düzenle
              </ButtonLink>
              <ButtonLink href={`/takvim?tekne=${boat.id}`} icon="calendar-days" block>
                Takvim
              </ButtonLink>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

/** Listenin sonunda duran "yeni tekne" kutusu. */
function AddBoatTile() {
  return (
    <Link href="/teknelerim/yeni" className="cp-boats-card cp-boats-add">
      <span className="cp-boats-media">
        <span className="flex h-full items-center justify-center">
          <Icon name="plus" className="cp-icon--lg" />
        </span>
      </span>
      <span className="cp-boats-body">
        <span className="cp-boats-name">Yeni tekne ekle</span>
        <span className="cp-boats-meta mt-1">İstanbul ya da Ege ve Akdeniz için birkaç adımda ilan hazırla.</span>
      </span>
    </Link>
  );
}

function BoatsContent() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const queryEnabled = !authLoading && isAuthenticated;
  const { data: boats, loading, error, reload } = useMyBoats(queryEnabled);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [items, setItems] = useState<BoatListItem[] | null>(null);

  const list = items ?? boats;
  const [filter, setFilter] = useState<"ALL" | BoatStatus>("ALL");

  async function toggleInstantBooking(boat: BoatListItem) {
    setBusyId(boat.id);
    setActionError(null);
    const next: ApprovalType = boat.approvalType === "INSTANT" ? "MANUAL" : "INSTANT";
    try {
      await api.updateApprovalType(boat.id, next);
      setItems((prev) => {
        const base = prev ?? boats ?? [];
        return base.map((b) => (b.id === boat.id ? { ...b, approvalType: next } : b));
      });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Güncellenemedi");
    } finally {
      setBusyId(null);
    }
  }

  async function removeBoat(boat: BoatListItem) {
    const label = boat.title || "İsimsiz taslak";
    if (!window.confirm(`"${label}" teknesini silmek istediğine emin misin?`)) return;

    setBusyId(boat.id);
    setActionError(null);
    try {
      await api.deleteBoat(boat.id);
      setItems((prev) => {
        const base = prev ?? boats ?? [];
        return base.filter((b) => b.id !== boat.id);
      });
      await reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Silinemedi");
    } finally {
      setBusyId(null);
    }
  }

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: list?.length ?? 0 };
    for (const b of list ?? []) map[b.status] = (map[b.status] ?? 0) + 1;
    return map;
  }, [list]);
  const visibleFilters = FILTERS.filter((f) => f.id === "ALL" || (counts[f.id] ?? 0) > 0);
  const shown = filter === "ALL" ? list : list?.filter((b) => b.status === filter);

  return (
    <>
      <PageHeader
        title="Teknelerim"
        lead="İlanlarını düzenle, takvimini yönet, taslaklarını tamamla."
        actions={
          <ButtonLink href="/teknelerim/yeni" variant="primary" icon="plus">
            Yeni tekne ekle
          </ButtonLink>
        }
      />

      <div className="space-y-8">
        {list && list.length > 0 && visibleFilters.length > 2 ? (
          <div role="tablist" aria-label="Tekne durumu" className="cp-chips">
            {visibleFilters.map((f) => {
              const on = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setFilter(f.id)}
                  className="cp-chip"
                >
                  {f.label}
                  <span className="cp-chip-count">{counts[f.id] ?? 0}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {!authLoading && !isAuthenticated ? (
          <Alert variant="info">
            Teknelerinizi görmek ve yönetmek için{" "}
            <TextLink href="/giris">giriş yapın</TextLink>
            . Henüz hesabınız yoksa{" "}
            <TextLink href="/kayit">kayıt olun</TextLink>
            .
          </Alert>
        ) : null}

        {error || actionError ? (
          <Alert variant="danger">
            <p>{error ?? actionError}</p>
            {error?.includes("Oturumunuzun süresi doldu") ? (
              <TextLink href="/giris" className="mt-2">
                Giriş sayfasına git
              </TextLink>
            ) : null}
          </Alert>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="cp-boats-skel" />
            <Skeleton className="cp-boats-skel" />
            <Skeleton className="cp-boats-skel" />
          </div>
        ) : !list || list.length === 0 ? (
          <EmptyState
            title="Henüz teknen yok"
            text="İlk tekneni ekle, ilanını birkaç adımda hazırla ve rezervasyon almaya başla."
            action={
              <ButtonLink href="/teknelerim/yeni" icon="plus">
                İlk tekneni ekle
              </ButtonLink>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {(shown ?? []).map((boat) => (
              <BoatCard
                key={boat.id}
                boat={boat}
                busy={busyId === boat.id}
                onToggleInstant={() => void toggleInstantBooking(boat)}
                onRemove={() => void removeBoat(boat)}
              />
            ))}
            {filter === "ALL" || filter === "DRAFT" ? <AddBoatTile /> : null}
          </div>
        )}
      </div>
    </>
  );
}

export default function BoatsPage() {
  return (
    <AppShell active="boats">
      <BoatsContent />
    </AppShell>
  );
}
