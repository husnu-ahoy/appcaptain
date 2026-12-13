"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import {
  ApiError,
  configureBoatWizardApi,
  Wizard,
  type SerializedBoat,
  type WizardFinishContext,
} from "@ahoy/boat-wizard";
import { Alert, Button, Spinner } from "@ahoy/ui";
import { api, CAPTAIN_MANAGER_ROLES } from "../../../lib/api";
import { adminBoatWizardApi, finishBoat } from "../../../lib/boat-wizard-api";

interface WizardContext {
  captainId: string;
  captainName: string;
  captainEmail: string | null;
  captainActivated: boolean;
}

/**
 * The captain's boat wizard inside the admin panel: same screens, same steps,
 * saved to the captain's listing through /admin/onboarding. Full screen (no
 * admin sidebar, see AdminAppLayout), like the captain panel shows it.
 */
export default function AdminBoatWizardPage({ params }: { params: Promise<{ boatId: string }> }) {
  const { boatId } = use(params);
  const [ctx, setCtx] = useState<WizardContext | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { admin } = await api.me();
        if (!CAPTAIN_MANAGER_ROLES.includes(admin.role)) {
          throw new ApiError(403, "Kaptan adına ilan düzenlemek için Admin yetkisi gerekiyor.");
        }
        // getBoat does not use the captain id; the boat tells us who owns it.
        const boat = await adminBoatWizardApi("").getBoat(boatId);
        const [{ profile }, account] = await Promise.all([
          api.getOwner(boat.ownerId),
          api.getCaptainAccount(boat.ownerId).catch(() => null),
        ]);
        configureBoatWizardApi(adminBoatWizardApi(boat.ownerId));
        if (alive) {
          setCtx({
            captainId: boat.ownerId,
            captainName: profile.fullName || profile.email || "Kaptan",
            captainEmail: profile.email,
            captainActivated: account?.activated ?? true,
          });
        }
      } catch (err) {
        if (alive) setError(err instanceof ApiError ? err.message : "İlan açılamadı.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [boatId]);

  if (error) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-16">
        <Alert>{error}</Alert>
        <Link href="/users" className="mt-6 inline-block text-[15px] font-semibold text-brand-600 hover:underline">
          Kaptanlara dön
        </Link>
      </div>
    );
  }

  if (!ctx) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const captainHref = `/users/${ctx.captainId}`;
  return (
    <Wizard
      key={boatId}
      boatId={boatId}
      exitHref={captainHref}
      exitLabel="Kaptan sayfasına dön"
      homeHref="/"
      homeLabel="Admin paneli ana sayfası"
      notice={
        <Alert variant="info">
          <strong>{ctx.captainName}</strong> adına ilan düzenliyorsun
          {ctx.captainEmail ? <> ({ctx.captainEmail})</> : null}. Kaptan panelindeki adımların aynısı; her adım
          kaptanın ilanına kaydedilir ve denetim kaydına yazılır.
        </Alert>
      }
      statusMessages={{
        PENDING_REVIEW: "Bu ilan moderasyon kuyruğunda. Düzenlemeye devam edebilir ya da aşağıdan hemen yayına alabilirsin.",
        ACTIVE: "Bu ilan yayında. Kaydettiğin değişiklikler yayındaki ilana hemen yansır.",
      }}
      renderFinish={(finish) => <AdminFinishPanel {...finish} ctx={ctx} />}
    />
  );
}

function AdminFinishPanel({ boat, setBoat, ctx }: WizardFinishContext & { ctx: WizardContext }) {
  const [busy, setBusy] = useState<"publish" | "review" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"publish" | "review" | null>(null);
  const captainHref = `/users/${ctx.captainId}`;

  async function run(publish: boolean) {
    setBusy(publish ? "publish" : "review");
    setError(null);
    try {
      const updated: SerializedBoat = await finishBoat(boat.id, publish);
      await setBoat(updated);
      setDone(publish ? "publish" : "review");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "İşlem tamamlanamadı.");
    } finally {
      setBusy(null);
    }
  }

  const nextStep = ctx.captainActivated ? null : (
    <p className="mt-2 text-[13.5px] leading-relaxed text-gray-600">
      Sıradaki adım: kaptan sayfasından <strong>Giriş e-postası gönder</strong> ile {ctx.captainName} kaptana
      hesabının hazır olduğunu ve şifresini nasıl belirleyeceğini bildir.
    </p>
  );

  if (boat.status === "ACTIVE") {
    return (
      <section className="rounded-card border border-emerald-200 bg-emerald-50/60 p-5 sm:p-6">
        <p className="text-[16px] font-bold text-ink">{done === "publish" ? "İlan yayına alındı" : "İlan yayında"}</p>
        {nextStep}
        <Link href={captainHref} className="mt-4 inline-block text-[14px] font-semibold text-brand-600 hover:underline">
          Kaptan sayfasına dön →
        </Link>
      </section>
    );
  }

  if (boat.status === "SUSPENDED") {
    return (
      <section className="rounded-card border border-gray-200 bg-cream/60 p-5 sm:p-6">
        <p className="text-[14px] text-gray-600">Bu ilan askıda. Durumunu İlanlar sayfasından değiştirebilirsin.</p>
      </section>
    );
  }

  const pending = boat.status === "PENDING_REVIEW";
  const ready = pending || boat.progress.isReadyForReview;
  return (
    <section className="rounded-card border border-gray-200 bg-cream/60 p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-md">
          <p className="text-[16px] font-bold text-ink">{pending ? "Moderasyonda bekliyor" : "İlanı tamamla"}</p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-gray-500">
            {pending
              ? "İlan inceleme kuyruğunda. Kontrol ettiysen buradan yayına alabilirsin."
              : "Tüm zorunlu adımlar tamamlandığında (en az 1 fotoğraf, fiyat ve belge) ilanı hemen yayınlayabilir ya da moderasyon kuyruğuna gönderebilirsin."}
          </p>
          {done === "review" ? (
            <p className="mt-2 text-[13.5px] font-semibold text-emerald-700">İlan moderasyon kuyruğuna gönderildi.</p>
          ) : null}
          {done === "review" ? nextStep : null}
        </div>
        <div className="flex flex-col gap-2 sm:shrink-0 sm:items-end">
          <Button size="lg" disabled={!ready || busy !== null} loading={busy === "publish"} onClick={() => void run(true)}>
            Yayınla
          </Button>
          {!pending ? (
            <button
              type="button"
              disabled={!ready || busy !== null}
              onClick={() => void run(false)}
              className="text-[13.5px] font-semibold text-brand-600 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "review" ? "Gönderiliyor…" : "Moderasyona gönder"}
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      ) : null}
    </section>
  );
}
