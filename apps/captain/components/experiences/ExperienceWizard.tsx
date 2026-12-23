"use client";

import { ExperienceStatus, ExperienceStep } from "@ahoy/shared";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, ApiError } from "../../lib/api";
import {
  EXPERIENCE_STEP_LABELS,
  EXPERIENCE_STEP_ORDER,
  experienceStepIndex,
} from "../../lib/experience";
import type { ExperienceDTO } from "@ahoy/shared";
import { Alert, Button, Icon } from "../ds";
import { EXPERIENCE_STEP_COMPONENTS } from "./steps";
import { WizardChromeProvider } from "@ahoy/boat-wizard/focus";
import { LoadingScreen } from "../loading-screen";
import { CaptainTopNav } from "../layout/CaptainNav";

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

interface WizardStepItem {
  id: string;
  label: string;
  done: boolean;
  reachable: boolean;
  lockedHint?: string;
}

/** Üst çubuktaki "2/7 Başlık & Açıklama" düğmesi ve adım listesi (renkli daire yok; sayı, ✓ ya da kilit). */
function StepMenu({
  steps,
  currentId,
  onSelect,
}: {
  steps: WizardStepItem[];
  currentId: string;
  onSelect: (id: string) => void;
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

  const index = Math.max(0, steps.findIndex((s) => s.id === currentId));
  const current = steps[index];

  return (
    <div className="cp-pop cp-exp-steps" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="cp-chip cp-exp-steps-btn"
      >
        <span className="cp-exp-steps-count">
          {index + 1}/{steps.length}
        </span>
        <span className="cp-truncate">{current?.label}</span>
        <Icon name="chevron-down" className="cp-icon--sm" />
      </button>
      {open ? (
        <div role="menu" className="cp-menu cp-exp-steps-menu">
          {steps.map((s, i) => {
            const active = s.id === currentId;
            return (
              <button
                key={s.id}
                type="button"
                role="menuitem"
                disabled={!s.reachable}
                title={!s.reachable ? s.lockedHint : undefined}
                onClick={() => {
                  if (!s.reachable) return;
                  onSelect(s.id);
                  setOpen(false);
                }}
                className={cx("cp-menu-item", active && "is-active")}
              >
                <span className="cp-exp-steps-mark">
                  {s.done && !active ? (
                    <Icon name="check" className="cp-icon--sm" />
                  ) : !s.reachable ? (
                    <Icon name="lock" className="cp-icon--sm" />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="cp-truncate">{s.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/** Sihirbazın adım çubuğu: panelin üst menüsünün altında; ortada adım menüsü, sağda çıkış. */
function WizardStepBar({
  steps,
  currentId,
  onSelect,
  actions,
}: {
  steps: WizardStepItem[];
  currentId: string;
  onSelect: (id: string) => void;
  actions?: ReactNode;
}) {
  return (
    <div className="cp-subbar">
      <div className="cp-subbar-inner cp-container">
        <div className="flex min-w-0 flex-1 justify-center">
          <StepMenu steps={steps} currentId={currentId} onSelect={onSelect} />
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </div>
    </div>
  );
}

export function ExperienceWizard({ experienceId }: { experienceId: string }) {
  const router = useRouter();
  const [experience, setExperience] = useState<ExperienceDTO | null>(null);
  const [active, setActive] = useState<ExperienceStep>(ExperienceStep.CATEGORY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await api.getExperience(experienceId);
        if (!alive) return;
        setExperience(data);
        setActive(data.progress.currentStep);
      } catch (err) {
        if (alive) setError(err instanceof ApiError ? err.message : "Deneyim yüklenemedi");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [experienceId]);

  const navItems = useMemo(() => {
    if (!experience) return [];
    const completed = new Set(experience.progress.completedSteps);
    const activeIdx = experienceStepIndex(active);
    return EXPERIENCE_STEP_ORDER.map((step, idx) => ({
      id: step,
      label: EXPERIENCE_STEP_LABELS[step],
      done: completed.has(step),
      reachable: idx <= activeIdx || completed.has(step),
    }));
  }, [experience, active]);


  async function handleSubmit() {
    if (!experience) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const next = await api.submitExperience(experience.id);
      setExperience(next);
      router.push("/deneyimlerim");
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : "Gönderilemedi");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="cp-shell">
        <CaptainTopNav active="experiences" />
        <LoadingScreen fullScreen={false} label="Deneyimin açılıyor…" />
      </div>
    );
  }

  if (error || !experience) {
    return (
      <div className="cp-shell">
        <CaptainTopNav active="experiences" />
        <main className="cp-exp-main">
          <Alert variant="danger">{error ?? "Deneyim bulunamadı"}</Alert>
          <Button variant="link" className="mt-6" onClick={() => router.push("/deneyimlerim")}>
            Deneyimlerime dön
          </Button>
        </main>
      </div>
    );
  }

  const StepComponent = EXPERIENCE_STEP_COMPONENTS[active];
  const canSubmit =
    experience.progress.isReadyForSubmit &&
    experience.status !== ExperienceStatus.PENDING_REVIEW &&
    experience.status !== ExperienceStatus.ACTIVE;

  const activeIdx = experienceStepIndex(active);
  const progress = ((activeIdx + 1) / EXPERIENCE_STEP_ORDER.length) * 100;
  const prevStep = EXPERIENCE_STEP_ORDER[activeIdx - 1];

  return (
    <WizardChromeProvider
      value={{ progress, onBack: prevStep ? () => setActive(prevStep) : undefined }}
    >
      <div className="cp-shell">
        <CaptainTopNav active="experiences" />
        <WizardStepBar
          steps={navItems}
          currentId={active}
          onSelect={(id) => setActive(id as ExperienceStep)}
          actions={
            <Button variant="secondary" onClick={() => router.push("/deneyimlerim")}>
              <span className="sm:hidden">Çık</span>
              <span className="hidden sm:inline">Listeye dön</span>
            </Button>
          }
        />

        <main className="cp-exp-main">
          <h2 className="cp-eyebrow cp-truncate">
            {experience.title || "Yeni Deneyim"}
            <span className="cp-exp-faint"> · Deneyim ilanı</span>
          </h2>
          {experience.reviewNote ? (
            <div className="mb-8">
              <Alert variant="warning">{experience.reviewNote}</Alert>
            </div>
          ) : null}
          {canSubmit ? (
            <div className="cp-card mb-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="cp-exp-strong">Tüm adımlar tamamlandı.</p>
                <Button variant="secondary" icon="arrow-right" onClick={() => void handleSubmit()}>
                  {submitting ? "Gönderiliyor…" : "İncelemeye gönder"}
                </Button>
              </div>
            </div>
          ) : null}

          <StepComponent
            experience={experience}
            onSaved={setExperience}
            onNext={() => {
              const next = EXPERIENCE_STEP_ORDER[activeIdx + 1];
              if (next) setActive(next);
            }}
          />
          {submitError ? (
            <div className="mt-6">
              <Alert variant="danger">{submitError}</Alert>
            </div>
          ) : null}
        </main>
      </div>
    </WizardChromeProvider>
  );
}
