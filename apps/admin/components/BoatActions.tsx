"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@ahoy/ui/panel";
import { api, ApiError } from "../lib/api";
import { useAdminCan, useCaptainManager } from "../lib/admin-role";
import { askReason, confirmDialog, notify } from "./dialogs";

type Size = "sm" | "md";

/**
 * Bir ilanın karar düğmeleri; liste ve ilan sayfası aynısını kullanır. Onay, taslakta da görünür:
 * eksik ilanı API yayınlamaz, eksiklerin ne olduğunu söyler ve sihirbaza yönlendiririz.
 */
export function BoatActions({
  boat,
  onChanged,
  size = "md",
}: {
  boat: { id: string; title: string | null; status: string };
  onChanged: () => void;
  size?: Size;
}) {
  const router = useRouter();
  const can = useAdminCan();
  const { canManage } = useCaptainManager();
  const [busy, setBusy] = useState<string | null>(null);
  if (!can("listings.moderate")) return null;
  const name = boat.title ?? "Bu ilan";

  async function change(status: string, done: string, rejectionReason?: string) {
    setBusy(status);
    try {
      const { emailSent } = await api.updateBoatStatus(boat.id, { status, rejectionReason });
      const mailed = status === "ACTIVE" || status === "REJECTED";
      notify(`${done}${!mailed ? "" : emailSent ? " Kaptana e-posta gitti." : " Kaptana e-posta gitmedi."}`, "success");
      onChanged();
    } catch (err) {
      if (err instanceof ApiError && err.code === "BOAT_INCOMPLETE" && canManage) {
        const go = await confirmDialog({ title: "İlanda eksik var", text: err.message, confirmLabel: "Eksikleri tamamla" });
        if (go) router.push(`/boat-wizard/${boat.id}`);
      } else {
        notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
      }
    } finally {
      setBusy(null);
    }
  }

  async function reject() {
    const reason = await askReason({
      title: "İlanı reddet",
      text: `${name}: yazdığın sebep kaptana e-postayla gider.`,
      label: "Reddetme sebebi",
      confirmLabel: "Reddet",
    });
    if (reason) await change("REJECTED", "İlan reddedildi.", reason);
  }

  async function suspend() {
    const ok = await confirmDialog({
      title: "İlanı askıya al",
      text: `${name} siteden kalkar, yeni istek gelmez. İstediğin zaman yeniden yayına alabilirsin.`,
      confirmLabel: "Askıya al",
      danger: true,
    });
    if (ok) await change("SUSPENDED", "İlan askıya alındı.");
  }

  const { status } = boat;
  const common = { size, disabled: busy !== null } as const;
  return (
    <>
      {status !== "ACTIVE" ? (
        <Button {...common} loading={busy === "ACTIVE"} onClick={() => void change("ACTIVE", "İlan yayında.")}>
          {status === "SUSPENDED" ? "Yayına al" : "Onayla"}
        </Button>
      ) : null}
      {status === "ACTIVE" ? (
        <Button {...common} variant="secondary" loading={busy === "SUSPENDED"} onClick={() => void suspend()}>
          Askıya al
        </Button>
      ) : null}
      {status !== "REJECTED" ? (
        <Button {...common} variant="danger" loading={busy === "REJECTED"} onClick={() => void reject()}>
          Reddet
        </Button>
      ) : null}
    </>
  );
}
