"use client";

import { useCallback, useState } from "react";
import {
  CONVERSATION_REPORT_LABELS,
  CONVERSATION_REPORT_REASONS,
  type ConversationReportReason,
} from "@ahoy/shared";
import { Alert, Button, Icon, Modal } from "./ds";
import { api, ApiError } from "../lib/api";

type Step = "menu" | "report" | "reported" | "block";

const TITLES: Record<Step, string> = {
  menu: "Sohbet seçenekleri",
  report: "Sohbeti şikayet et",
  reported: "Şikayetin bize ulaştı",
  block: "Misafir engellensin mi?",
};

/** Sohbet başlığındaki "···" düğmesi: misafiri şikayet et, engelle, engeli kaldır. */
export function ConversationSafety({
  conversationId,
  guestName,
  blocked,
  onChanged,
}: {
  conversationId: string;
  guestName: string;
  blocked: boolean;
  /** Engel konunca ya da kalkınca sohbet listesini tazeler. */
  onChanged: () => Promise<void>;
}) {
  const [step, setStep] = useState<Step | null>(null);
  const [reason, setReason] = useState<ConversationReportReason | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => setStep(null), []);

  const go = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const run = async (work: () => Promise<unknown>, next: Step | null) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      setStep(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "İşlem tamamlanamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  };

  const setBlocked = (value: boolean) =>
    run(async () => {
      await (value ? api.blockGuestConversation(conversationId) : api.unblockGuestConversation(conversationId));
      await onChanged().catch(() => {});
    }, null);

  return (
    <>
      <button
        type="button"
        className="cp-icon-btn"
        aria-label="Sohbet seçenekleri"
        aria-haspopup="dialog"
        onClick={() => {
          setReason(null);
          go("menu");
        }}
      >
        <Icon name="ellipsis" />
      </button>
      <Modal
        open={step !== null}
        onClose={close}
        title={step ? TITLES[step] : undefined}
        footer={
          step === "report" ? (
            <>
              <Button onClick={close} variant="secondary">
                Vazgeç
              </Button>
              <Button
                onClick={() => reason && void run(() => api.reportGuestConversation(conversationId, reason), "reported")}
                disabled={!reason}
                loading={busy}
              >
                Şikayeti gönder
              </Button>
            </>
          ) : step === "block" ? (
            <>
              <Button onClick={close} variant="secondary">
                Vazgeç
              </Button>
              <Button onClick={() => void setBlocked(true)} loading={busy}>
                Engelle
              </Button>
            </>
          ) : step === "reported" ? (
            <>
              <Button onClick={close} variant="secondary">
                Kapat
              </Button>
              {!blocked && <Button onClick={() => go("block")}>Misafiri engelle</Button>}
            </>
          ) : undefined
        }
      >
        {step === "menu" && (
          <div className="cp-msg-options">
            <Button variant="secondary" block onClick={() => go("report")}>
              Sohbeti şikayet et
            </Button>
            {blocked ? (
              <Button variant="secondary" block loading={busy} onClick={() => void setBlocked(false)}>
                Engeli kaldır
              </Button>
            ) : (
              <Button variant="secondary" block onClick={() => go("block")}>
                Misafiri engelle
              </Button>
            )}
          </div>
        )}
        {step === "report" && (
          <div className="cp-msg-options" role="radiogroup" aria-label="Şikayet nedeni">
            {CONVERSATION_REPORT_REASONS.map((r) => (
              <label key={r} className="cp-check">
                <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} />
                {CONVERSATION_REPORT_LABELS[r]}
              </label>
            ))}
            <p className="cp-msg-options-note">
              Sohbetin son mesajları ekibimize gider. Misafire senin şikayet ettiğini söylemeyiz.
            </p>
          </div>
        )}
        {step === "reported" && (
          <p>Ekibimiz sohbeti 24 saat içinde inceler. İstersen misafiri de engelleyebilirsin.</p>
        )}
        {step === "block" && (
          <p>
            {guestName} ile birbirinize mesaj gönderemezsiniz. Rezervasyonların etkilenmez. Engeli istediğinde
            kaldırabilirsin.
          </p>
        )}
        {error && <Alert variant="danger">{error}</Alert>}
      </Modal>
    </>
  );
}
