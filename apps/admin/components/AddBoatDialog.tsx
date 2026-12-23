"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { BoatMarket } from "@ahoy/shared";
import { Alert, Button, Icon, Input, Modal, StatusTag, type IconName } from "@ahoy/ui/panel";
import { api, ApiError } from "../lib/api";
import { captainManagerNotice, useCaptainManager } from "../lib/admin-role";
import { MARKET_LABELS } from "../lib/labels";

type Captain = Awaited<ReturnType<typeof api.listUsers>>["items"][number];

/** İlk soru, kaptan panelindekiyle aynı: cevap, açılacak ilan akışını belirler. */
const REGIONS: { market: BoatMarket; text: string; icon: IconName }[] = [
  {
    market: "istanbul",
    text: "Boğaz, Haliç ve Marmara'da saatlik turlar, yemekli davetler ve organizasyonlar.",
    icon: "ship",
  },
  {
    market: "coastal",
    text: "Bodrum, Göcek, Fethiye, Kaş ve diğer kıyılarda günlük, konaklamalı ve haftalık kiralama.",
    icon: "sailboat",
  },
];

export function RegionChoice({ value, onChange }: { value: BoatMarket | null; onChange: (market: BoatMarket) => void }) {
  return (
    <div role="radiogroup" aria-label="Teknenin bölgesi" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {REGIONS.map(({ market, text, icon }) => (
        <button
          key={market}
          type="button"
          role="radio"
          aria-checked={value === market}
          onClick={() => onChange(market)}
          className="cp-admin-choice"
        >
          <Icon name={icon} className="cp-icon--lg" />
          {value === market ? <Icon name="check" className="cp-admin-choice-mark" /> : null}
          <span className="cp-admin-choice-title">{MARKET_LABELS[market]}</span>
          <span className="cp-admin-text">{text}</span>
        </button>
      ))}
    </div>
  );
}

/** The region an address belongs to; null when there is no address to tell by. */
export function marketOf(address: string | null | undefined): BoatMarket | null {
  if (!address?.trim()) return null;
  return /istanbul/.test(address.toLocaleLowerCase("tr").normalize("NFC")) ? "istanbul" : "coastal";
}

/**
 * "Tekne ekle", from every place of the panel: first the region (İstanbul or Ege ve Akdeniz), then
 * the captain whose account the boat belongs to, unless the page already knows the captain. Continues in the same
 * listing wizard the captain panel uses.
 */
export function AddBoatDialog({
  open,
  onClose,
  captain,
}: {
  open: boolean;
  onClose: () => void;
  /** Set when the page already belongs to a captain. */
  captain?: { id: string; name: string; address?: string | null };
}) {
  const router = useRouter();
  const captainAddress = captain?.address;
  const access = useCaptainManager();
  const [market, setMarket] = useState<BoatMarket | null>(null);
  const [step, setStep] = useState<"region" | "captain">("region");
  const [query, setQuery] = useState("");
  const [captains, setCaptains] = useState<Captain[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMarket(marketOf(captainAddress));
    setStep("region");
    setQuery("");
    setError(null);
    setBusyId(null);
  }, [open, captainAddress]);

  // Newest captains first; typing searches name, e-mail, company and phone.
  useEffect(() => {
    if (!open || step !== "captain") return;
    let alive = true;
    setLoading(true);
    const timer = setTimeout(
      async () => {
        try {
          const res = await api.listUsers({ search: query.trim() || undefined, limit: 8 });
          if (!alive) return;
          setCaptains(res.items.filter((u) => u.role === "OWNER"));
          setError(null);
        } catch (err) {
          if (alive) setError(err instanceof ApiError ? err.message : "Kaptanlar yüklenemedi.");
        } finally {
          if (alive) setLoading(false);
        }
      },
      query ? 250 : 0
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, query, step]);

  async function start(captainId: string) {
    if (!market) return;
    setBusyId(captainId);
    setError(null);
    try {
      const boat = await api.createBoatForCaptain(captainId, market);
      router.push(`/boat-wizard/${boat.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "İlan oluşturulamadı.");
      setBusyId(null);
    }
  }

  if (access.canManage === false) {
    return (
      <Modal open={open} onClose={onClose} title="Tekne ekle">
        <Alert variant="warning">{captainManagerNotice(access.role)}</Alert>
      </Modal>
    );
  }

  if (step === "region") {
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Tekne hangi bölgede hizmet veriyor?"
        footer={
          <Button
            disabled={!market || access.canManage === null || busyId !== null}
            loading={busyId !== null}
            onClick={() => (captain ? void start(captain.id) : setStep("captain"))}
          >
            Devam et
          </Button>
        }
      >
        <div className="space-y-4">
          {captain ? <p className="cp-admin-text">Tekne {captain.name} hesabına eklenecek.</p> : null}
          {error ? <Alert>{error}</Alert> : null}
          <RegionChoice value={market} onChange={setMarket} />
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tekne hangi kaptanın?"
      footer={
        <>
          <Button variant="secondary" disabled={busyId !== null} onClick={() => setStep("region")}>
            Geri dön
          </Button>
          <Link href="/users/new" className="cp-btn cp-btn--secondary">
            <Icon name="plus" />
            Yeni kaptan hesabı
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ad, e-posta, firma veya telefon ara"
          aria-label="Kaptan ara"
          autoComplete="off"
          autoFocus
        />
        {error ? <Alert>{error}</Alert> : null}
        <ul className="cp-list" aria-live="polite">
          {captains.length === 0 ? (
            <li className="cp-note">
              {loading ? "Yükleniyor…" : query.trim() ? "Bu aramayla kaptan bulunamadı." : "Henüz kaptan hesabı yok."}
            </li>
          ) : (
            captains.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="cp-row-title">
                    <span className="cp-truncate">{c.fullName ?? c.email ?? "—"}</span>
                    {!c.isVerified ? (
                      <StatusTag tone="danger">Askıda</StatusTag>
                    ) : !c.activated ? (
                      <StatusTag tone="warning">Şifre bekleniyor</StatusTag>
                    ) : null}
                  </div>
                  <div className="cp-row-sub">
                    <span className="cp-truncate">{[c.email, `${c._count.boats} ilan`].filter(Boolean).join(" · ")}</span>
                  </div>
                </div>
                <Button size="sm" disabled={busyId !== null} loading={busyId === c.id} onClick={() => void start(c.id)}>
                  Seç
                </Button>
              </li>
            ))
          )}
        </ul>
      </div>
    </Modal>
  );
}
