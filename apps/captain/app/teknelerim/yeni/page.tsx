"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BoatMarket } from "@ahoy/shared";
import { Protected } from "../../../components/protected";
import { CaptainTopNav } from "../../../components/layout/CaptainNav";
import { Alert, Button, Icon, PageHeader, type IconName } from "../../../components/ds";
import { api, ApiError } from "../../../lib/api";
import { useProfile } from "../../../lib/hooks";

/** İlk soru: tekne hangi bölgede? Cevap, açılacak ilan akışını belirler. */
const REGIONS: { market: BoatMarket; title: string; text: string; icon: IconName }[] = [
  {
    market: "istanbul",
    title: "İstanbul",
    text: "Boğaz, Haliç ve Marmara'da saatlik turlar, yemekli davetler ve organizasyonlar.",
    icon: "ship",
  },
  {
    market: "coastal",
    title: "Ege ve Akdeniz",
    text: "Bodrum, Göcek, Fethiye, Kaş ve diğer kıyılarda günlük, konaklamalı ve haftalık kiralama.",
    icon: "sailboat",
  },
];

/** Ege ve Akdeniz (genel) akışının giriş ekranı maddeleri. */
const STEPS = [
  {
    title: "Teknen hakkında bilgi ver",
    text: "Kiralama modelini, tekne tipini, markasını ve temel özelliklerini paylaş.",
  },
  {
    title: "Donanımlar, konum ve teknik detaylar",
    text: "Teknendeki donanımları işaretle, marinayı haritada göster; motor ve kabin bilgilerini ekle.",
  },
  {
    title: "Fotoğraf ve fiyatlarla öne çık",
    text: "Kaliteli fotoğraflar yükle, fiyatlarını ve ek hizmetlerini belirle.",
  },
  {
    title: "Belgeleri yükle, incelemeye gönder",
    text: "Ekibimiz ilanını kontrol eder; onaylandığında her şeyi kaptan panelinden yönetirsin.",
  },
];

function NewBoatIntro() {
  const router = useRouter();
  const { data: profile, loading } = useProfile(true);
  const [market, setMarket] = useState<BoatMarket | null>(null);
  const [stage, setStage] = useState<"region" | "intro">("region");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** İstanbul seçilince tanıtım sayfası gösterilmez, ilan adımları doğrudan açılır. */
  const next = (chosen: BoatMarket | null) => (chosen === "istanbul" ? void start(chosen) : setStage("intro"));

  async function start(chosen = market) {
    if (creating || loading) return;
    if (profile && !profile.isComplete) {
      router.push("/profil/bilgiler");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const boat = await api.createBoat(chosen ?? undefined);
      router.push(`/teknelerim/${boat.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tekne oluşturulamadı");
      setCreating(false);
    }
  }

  return (
    <div className="cp-shell">
      <CaptainTopNav active="boats" />

      {stage === "region" ? (
        <main className="cp-main cp-boats-focus">
          <div className="cp-boats-narrow">
            <PageHeader
              eyebrow="Yeni tekne ilanı"
              title="Teknen hangi bölgede hizmet veriyor?"
              lead="İlan adımlarını bölgene göre hazırlıyoruz."
            />

            <div role="radiogroup" aria-label="Bölge" className="grid gap-4 sm:grid-cols-2">
              {REGIONS.map(({ market: value, title, text, icon }) => {
                const on = market === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setMarket(value)}
                    onDoubleClick={() => {
                      setMarket(value);
                      next(value);
                    }}
                    className="cp-boats-choice"
                  >
                    <Icon name={icon} className="cp-icon--lg" />
                    {on ? <Icon name="check" className="cp-boats-choice-mark" /> : null}
                    <span className="cp-boats-choice-title">{title}</span>
                    <span className="cp-boats-choice-text">{text}</span>
                  </button>
                );
              })}
            </div>
            {error ? (
              <div className="mt-6">
                <Alert>{error}</Alert>
              </div>
            ) : null}
          </div>
        </main>
      ) : (
        <main className="cp-main cp-boats-focus">
          <div className="cp-container grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-20">
            <div>
              <p className="cp-eyebrow">
                Yeni tekne ilanı · Ege ve Akdeniz
              </p>
              <h1 className="cp-title">Ahoy ile tekneni hızlıca listele</h1>
              <p className="cp-lead">
                Bilgilerin her adımda otomatik kaydedilir; istediğin zaman ara verip kaldığın yerden
                devam edebilirsin.
              </p>
              {error ? (
                <div className="mt-6">
                  <Alert>{error}</Alert>
                </div>
              ) : null}
            </div>

            <ol className="cp-boats-steps">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="cp-boats-step-num">{i + 1}</span>
                  <div>
                    <h2 className="cp-section-title">{s.title}</h2>
                    <p className="cp-boats-step-text">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </main>
      )}

      <div className="cp-boats-bar">
        <div className="cp-boats-bar-inner cp-container flex items-center justify-between gap-3">
          {stage === "region" ? (
            <>
              <span />
              <Button size="lg" onClick={() => next(market)} loading={creating} disabled={!market || loading}>
                Devam et
                <Icon name="arrow-right" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="link" icon="arrow-left" onClick={() => setStage("region")}>
                Geri dön
              </Button>
              <Button size="lg" onClick={() => void start()} loading={creating} disabled={loading}>
                Hemen başla
                <Icon name="arrow-right" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NewBoatPage() {
  return (
    <Protected>
      <NewBoatIntro />
    </Protected>
  );
}
