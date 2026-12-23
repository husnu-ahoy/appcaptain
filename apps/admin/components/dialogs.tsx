"use client";

/**
 * Panelin kendi pencereleri; tarayıcının alert / confirm / prompt kutularının yerine.
 *   notify("Kaydedildi.", "success")
 *   if (!(await confirmDialog({ title, text, confirmLabel, danger }))) return;
 *   const reason = await askReason({ title, label, confirmLabel });   // vazgeçilirse null
 * Pencereler <DialogHost /> ile AdminAppLayout'ta bir kez çizilir.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Icon, Modal, Textarea } from "@ahoy/ui/panel";

type Tone = "success" | "danger" | "info";
interface Confirm {
  kind: "confirm";
  title: string;
  text?: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}
interface Reason {
  kind: "reason";
  title: string;
  text?: string;
  label: string;
  confirmLabel: string;
  /** En az karakter; 0 = boş bırakılabilir. */
  min?: number;
  resolve: (value: string | null) => void;
}
interface Toast {
  id: number;
  text: string;
  tone: Tone;
}

let pushDialog: ((d: Confirm | Reason) => void) | null = null;
let pushToast: ((text: string, tone: Tone) => void) | null = null;

/** Kısa bildirim; varsayılan ton hata (en sık kullanım). */
export function notify(text: string, tone: Tone = "danger") {
  pushToast?.(text, tone);
}

export function confirmDialog(options: Omit<Confirm, "kind" | "resolve">): Promise<boolean> {
  return new Promise((resolve) => (pushDialog ? pushDialog({ kind: "confirm", resolve, ...options }) : resolve(false)));
}

export function askReason(options: Omit<Reason, "kind" | "resolve">): Promise<string | null> {
  return new Promise((resolve) => (pushDialog ? pushDialog({ kind: "reason", resolve, ...options }) : resolve(null)));
}

const TOAST_MS = 6000;

export function DialogHost() {
  const [dialog, setDialog] = useState<Confirm | Reason | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [value, setValue] = useState("");
  const nextId = useRef(1);

  useEffect(() => {
    pushDialog = (d) => {
      setValue("");
      setDialog((open) => {
        // Üst üste iki pencere olmaz: açık olan vazgeçilmiş sayılır.
        if (open?.kind === "confirm") open.resolve(false);
        else open?.resolve(null);
        return d;
      });
    };
    pushToast = (text, tone) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { id, text, tone }]);
      window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), TOAST_MS);
    };
    return () => {
      pushDialog = null;
      pushToast = null;
    };
  }, []);

  const cancel = useCallback(() => {
    if (dialog?.kind === "confirm") dialog.resolve(false);
    else dialog?.resolve(null);
    setDialog(null);
  }, [dialog]);

  const min = dialog?.kind === "reason" ? (dialog.min ?? 1) : 0;
  const tooShort = dialog?.kind === "reason" && value.trim().length < min;

  function accept() {
    if (!dialog || tooShort) return;
    if (dialog.kind === "confirm") dialog.resolve(true);
    else dialog.resolve(value.trim());
    setDialog(null);
  }

  return (
    <>
      <Modal
        open={dialog !== null}
        onClose={cancel}
        title={dialog?.title}
        footer={
          <>
            <Button variant="secondary" onClick={cancel}>
              Vazgeç
            </Button>
            <Button
              variant={dialog?.kind === "confirm" && dialog.danger ? "danger" : "primary"}
              onClick={accept}
              disabled={tooShort}
              autoFocus={dialog?.kind === "confirm"}
            >
              {dialog?.confirmLabel ?? "Onayla"}
            </Button>
          </>
        }
      >
        {dialog?.text ? <p className="cp-admin-text">{dialog.text}</p> : null}
        {dialog?.kind === "reason" ? (
          <label className={dialog.text ? "mt-4 block" : "block"}>
            <span className="cp-label">{dialog.label}</span>
            <Textarea autoFocus rows={4} value={value} onChange={(e) => setValue(e.target.value)} />
            {min > 1 ? <span className="cp-hint block">En az {min} karakter.</span> : null}
          </label>
        ) : null}
      </Modal>
      <div className="cp-admin-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`cp-notice cp-notice--${t.tone}`} role={t.tone === "danger" ? "alert" : "status"}>
            <Icon name={t.tone === "success" ? "check" : t.tone === "info" ? "info" : "circle-alert"} />
            <p>{t.text}</p>
            <button type="button" aria-label="Kapat" onClick={() => setToasts((list) => list.filter((x) => x.id !== t.id))}>
              <Icon name="x" className="cp-icon--sm" />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
