"use client";

import { useState } from "react";
import { Button } from "@ahoy/ui/panel";
import { api, ApiError } from "../lib/api";
import { useAdminCan } from "../lib/admin-role";
import { askReason, confirmDialog, notify } from "./dialogs";

type Status = "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";
/** API'deki izinli geçişlerin aynısı (admin-experiences.controller.ts → NEXT_STATUSES). */
const NEXT: Record<string, Status[]> = {
  PENDING_REVIEW: ["APPROVED", "CHANGES_REQUESTED", "REJECTED"],
  APPROVED: ["CHANGES_REQUESTED", "REJECTED"],
  ACTIVE: ["CHANGES_REQUESTED", "REJECTED"],
  PAUSED: ["CHANGES_REQUESTED", "REJECTED"],
  REJECTED: ["CHANGES_REQUESTED"],
};

export function ExperienceActions({
  experience,
  onChanged,
  size = "md",
}: {
  experience: { id: string; title: string; status: string };
  onChanged: () => void;
  size?: "sm" | "md";
}) {
  const can = useAdminCan();
  const [busy, setBusy] = useState<Status | null>(null);
  const next = NEXT[experience.status] ?? [];
  if (!can("experiences.moderate") || next.length === 0) return null;
  const live = experience.status === "ACTIVE" || experience.status === "APPROVED";

  async function change(status: Status) {
    let note: string | undefined;
    if (status === "APPROVED") {
      const ok = await confirmDialog({ title: "Deneyimi onayla", text: `${experience.title || "Bu deneyim"} onaylanacak.`, confirmLabel: "Onayla" });
      if (!ok) return;
    } else {
      const answer = await askReason({
        title: status === "REJECTED" ? "Deneyimi reddet" : "Değişiklik iste",
        text: live ? "Deneyim siteden kalkar. Notunu kaptan panelinde görür." : "Notunu kaptan panelinde görür.",
        label: "Kaptana not",
        confirmLabel: status === "REJECTED" ? "Reddet" : "Gönder",
        min: 5,
      });
      if (!answer) return;
      note = answer;
    }
    setBusy(status);
    try {
      await api.updateExperienceStatus(experience.id, { status, note });
      notify(status === "APPROVED" ? "Deneyim onaylandı." : status === "REJECTED" ? "Deneyim reddedildi." : "Değişiklik istendi.", "success");
      onChanged();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem yapılamadı.");
    } finally {
      setBusy(null);
    }
  }

  const LABEL = { APPROVED: "Onayla", CHANGES_REQUESTED: "Değişiklik iste", REJECTED: "Reddet" };
  const VARIANT = { APPROVED: "primary", CHANGES_REQUESTED: "secondary", REJECTED: "danger" } as const;
  return (
    <>
      {next.map((s) => (
        <Button key={s} size={size} variant={VARIANT[s]} loading={busy === s} disabled={busy !== null} onClick={() => void change(s)}>
          {LABEL[s]}
        </Button>
      ))}
    </>
  );
}
