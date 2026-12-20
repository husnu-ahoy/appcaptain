"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  FontAwesomeIcon,
  Skeleton,
  cn,
  faAnchor,
  faArrowRight,
  faBolt,
  faCalendarDays,
  faEllipsis,
  faEye,
  faPlus,
  faTrash,
} from "@ahoy/ui";
import { readBoatMarket } from "@ahoy/shared";
import { wizardProgress } from "@ahoy/boat-wizard/progress";
import { useAuth } from "../../components/auth-provider";
import { CoastArt, IstanbulArt } from "../../components/boats/RegionArt";
import { AppShell } from "../../components/layout/AppShell";
import { api, ApiError } from "../../lib/api";
import { useMyBoats } from "../../lib/hooks";
import { STATUS_LABELS } from "../../lib/onboarding";
import type { ApprovalType, BoatListItem, BoatStatus } from "../../lib/types";

/** Kapak üzerindeki durum rozeti (nokta + etiket). */
const STATUS_DOT: Record<BoatStatus, string> = {
  DRAFT: "bg-amber-500",
  PENDING_REVIEW: "bg-accent-500",
  ACTIVE: "bg-green-500",
  REJECTED: "bg-red-500",
  SUSPENDED: "bg-gray-400",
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

  const item =
    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium transition hover:bg-gray-50";

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        aria-label={`${boat.title || "Tekne"} seçenekleri`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen((o) => !o)}
        className="grid h-9 w-9 place-items-center rounded-full bg-white/95 text-ink shadow-sm transition hover:bg-white disabled:opacity-50"
      >
        <FontAwesomeIcon icon={faEllipsis} className="text-[15px]" aria-hidden />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-11 z-20 w-52 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-modal"
        >
          <a
            role="menuitem"
            href={`/boats/${boat.id}/preview`}
            target="_blank"
            rel="noreferrer"
            className={cn(item, "text-ink")}
            onClick={() => setOpen(false)}
          >
            <FontAwesomeIcon icon={faEye} className="w-4 text-gray-400" aria-hidden />
            Önizle
          </a>
          {boat.status !== "DRAFT" ? (
            <Link role="menuitem" href={`/calendar?boat=${boat.id}`} className={cn(item, "text-ink")}>
              <FontAwesomeIcon icon={faCalendarDays} className="w-4 text-gray-400" aria-hidden />
              Takvim
            </Link>
          ) : null}
          <div className="my-1 border-t border-gray-100" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRemove();
            }}
            className={cn(item, "text-danger-600 hover:bg-danger-50")}
          >
            <FontAwesomeIcon icon={faTrash} className="w-4" aria-hidden />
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
      <span className="flex items-center gap-2 text-[13.5px] font-medium text-gray-600">
        <FontAwesomeIcon icon={faBolt} className={cn("text-[12px]", on ? "text-amber-500" : "text-gray-400")} aria-hidden />
        Anında rezervasyon
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Anında rezervasyon"
        disabled={busy}
        onClick={onToggle}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50",
          on ? "bg-brand-500" : "bg-gray-300"
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
            on && "translate-x-5"
          )}
        />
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
  const progress = wizardProgress({ completedSteps: boat.completedSteps ?? [], structuredRules: boat.structuredRules });
  const type = boat.boatType ? BOAT_TYPE_TR[boat.boatType.key] ?? boat.boatType.label : null;
  const href = `/boats/${boat.id}`;
  const title = boat.title || "İsimsiz taslak";
  const Art = market === "istanbul" ? IstanbulArt : CoastArt;
  // Silinmiş ya da açılamayan fotoğrafta boş kutu yerine bölge çizimi gösterilir.
  const [broken, setBroken] = useState(false);

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-[#EEF3F8]">
        <Link href={href} aria-label={`${title}: ${isDraft ? "düzenlemeye devam et" : "ilanı düzenle"}`} className="absolute inset-0">
          {cover && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cover}
              alt=""
              onError={() => setBroken(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <span className="flex h-full flex-col items-center justify-center gap-1">
              <Art className="h-[46%] w-auto opacity-90" />
              <span className="text-[13px] font-medium text-gray-500">Fotoğraf eklenmedi</span>
            </span>
          )}
        </Link>
        <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[12.5px] font-semibold text-ink shadow-sm">
          <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[boat.status])} aria-hidden />
          {STATUS_LABELS[boat.status]}
        </span>
        <div className="absolute right-3 top-3">
          <CardMenu boat={boat} busy={busy} onRemove={onRemove} />
        </div>
      </div>

      <div className="flex flex-1 flex-col px-1 pt-3.5">
        <h3 className={cn("truncate text-[16.5px] font-bold tracking-[-0.01em]", boat.title ? "text-ink" : "text-gray-500")}>
          <Link href={href} className="hover:underline">
            {title}
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-[13.5px] text-gray-500">
          {[market ? MARKET_LABEL[market] : null, type, updatedLabel(boat.updatedAt)].filter(Boolean).join(" · ")}
        </p>

        {isDraft ? (
          <div className="mt-3.5">
            <div className="flex items-center gap-1" aria-hidden>
              {Array.from({ length: progress.total }, (_, i) => (
                <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < progress.done ? "bg-brand-500" : "bg-gray-200")} />
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-3 text-[13.5px]">
              <span className="min-w-0 truncate text-gray-600">
                <span className="font-semibold text-ink">
                  {progress.done}/{progress.total} adım
                </span>
                {progress.nextLabel ? <> · Sıradaki: {progress.nextLabel}</> : " · Göndermeye hazır"}
              </span>
              <Link
                href={href}
                className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-ink underline-offset-4 hover:underline"
              >
                Devam et
                <FontAwesomeIcon icon={faArrowRight} className="text-[11px]" aria-hidden />
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {boat.status === "ACTIVE" ? (
              <InstantSwitch on={boat.approvalType === "INSTANT"} busy={busy} onToggle={onToggleInstant} />
            ) : boat.status === "PENDING_REVIEW" ? (
              <p className="text-[13.5px] text-gray-600">Ekibimiz ilanını inceliyor. Sonucu e-postayla bildireceğiz.</p>
            ) : null}
            <div className="flex gap-2">
              <Link
                href={href}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-full border border-gray-300 bg-white text-[14px] font-semibold text-ink transition hover:border-ink"
              >
                İlanı düzenle
              </Link>
              <Link
                href={`/calendar?boat=${boat.id}`}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full border border-gray-300 bg-white text-[14px] font-semibold text-ink transition hover:border-ink"
              >
                <FontAwesomeIcon icon={faCalendarDays} className="text-[13px] text-gray-500" aria-hidden />
                Takvim
              </Link>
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
    <Link
      href="/boats/new"
      className="group flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-gray-300 bg-white/60 text-center transition hover:border-ink hover:bg-white"
    >
      <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-500 text-white transition group-hover:scale-105">
        <FontAwesomeIcon icon={faPlus} className="text-[16px]" aria-hidden />
      </span>
      <span className="text-[15px] font-semibold text-ink">Yeni tekne ekle</span>
      <span className="max-w-[220px] text-[13px] text-gray-500">İstanbul ya da Ege ve Akdeniz için birkaç adımda ilan hazırla.</span>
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
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-ink sm:text-[34px]">
            Teknelerim
          </h1>
          <p className="mt-1.5 text-[15px] text-gray-500">
            İlanlarını düzenle, takvimini yönet, taslaklarını tamamla.
          </p>
        </div>
        <Link
          href="/boats/new"
          className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-full bg-brand-500 px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-brand-600 sm:self-auto"
        >
          <FontAwesomeIcon icon={faPlus} className="text-[13px]" aria-hidden />
          Yeni tekne ekle
        </Link>
      </div>

      {list && list.length > 0 && visibleFilters.length > 2 ? (
        <div role="tablist" aria-label="Tekne durumu" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {visibleFilters.map((f) => {
            const on = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold transition",
                  on ? "border-ink bg-ink text-white" : "border-gray-300 bg-white text-ink hover:border-ink"
                )}
              >
                {f.label}
                <span className={cn("text-[12.5px] tabular-nums", on ? "text-white/70" : "text-gray-400")}>
                  {counts[f.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {!authLoading && !isAuthenticated ? (
        <Alert variant="info">
          Teknelerinizi görmek ve yönetmek için{" "}
          <Link href="/login" className="font-medium underline">
            giriş yapın
          </Link>
          . Henüz hesabınız yoksa{" "}
          <Link href="/signup" className="font-medium underline">
            kayıt olun
          </Link>
          .
        </Alert>
      ) : null}

      {error || actionError ? (
        <Alert variant="danger">
          <p>{error ?? actionError}</p>
          {error?.includes("Oturumunuzun süresi doldu") ? (
            <Link href="/login" className="mt-2 inline-block font-medium underline">
              Giriş sayfasına git
            </Link>
          ) : null}
        </Alert>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="aspect-[4/3] rounded-[20px]" />
          <Skeleton className="aspect-[4/3] rounded-[20px]" />
          <Skeleton className="aspect-[4/3] rounded-[20px]" />
        </div>
      ) : !list || list.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-gray-300 bg-white px-6 py-20 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-500">
            <FontAwesomeIcon icon={faAnchor} className="text-[26px]" aria-hidden />
          </span>
          <h3 className="mt-5 text-[20px] font-bold text-ink">Henüz teknen yok</h3>
          <p className="mt-2 max-w-sm text-[15px] text-gray-500">
            İlk tekneni ekle, ilanını birkaç adımda hazırla ve rezervasyon almaya başla.
          </p>
          <Link
            href="/boats/new"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand-500 px-6 text-[14.5px] font-semibold text-white transition-colors hover:bg-brand-600"
          >
            <FontAwesomeIcon icon={faPlus} className="text-[13px]" aria-hidden />
            İlk tekneni ekle
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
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
  );
}

export default function BoatsPage() {
  return (
    <AppShell active="boats">
      <BoatsContent />
    </AppShell>
  );
}
