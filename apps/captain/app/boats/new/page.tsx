"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AhoyLogo } from "@ahoy/ui";
import type { BoatMarket } from "@ahoy/shared";
import { Protected } from "../../../components/protected";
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

/** İstanbul akışının giriş ekranı maddeleri. */
const ISTANBUL_STEPS = [
  {
    title: "Tekneni ve kalkış limanını anlat",
    text: "Tekne tipini, özelliklerini ve donanımlarını gir; misafiri aldığın limanı seç.",
  },
  {
    title: "Tur düzenini ve koşullarını belirle",
    text: "Çalışma saatlerin, en kısa tur süresi ve teknede nelerin serbest olduğu.",
  },
  {
    title: "Fotoğraf, fiyat ve ekstralarla öne çık",
    text: "Fotoğraflarını yükle, saatlik fiyatını gir; yemek menülerini, paketlerini ve ek hizmetlerini ekle.",
  },
  {
    title: "Belgeleri yükle, incelemeye gönder",
    text: "Ekibimiz ilanını kontrol eder; onaylandığında her şeyi kaptan panelinden yönetirsin.",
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

  async function start() {
    if (profile && !profile.isComplete) {
      router.push("/profile/setup");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const boat = await api.createBoat(market ?? undefined);
      router.push(`/boats/${boat.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tekne oluşturulamadı");
      setCreating(false);
    }
  }

  return (
    <div className="cp-shell">
      <header className="cp-header">
        <div className="cp-header-inner cp-container">
          <Link href="/" className="cp-logo" aria-label="Kaptan paneli ana sayfası">
            <AhoyLogo size={26} />
          </Link>
          <div className="cp-header-actions">
            <Button variant="secondary" onClick={() => router.push("/boats")}>
              Çık
            </Button>
          </div>
        </div>
      </header>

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
                      setStage("intro");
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
          </div>
        </main>
      ) : (
        <main className="cp-main cp-boats-focus">
          <div className="cp-container grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-20">
            <div>
              <p className="cp-eyebrow">
                Yeni tekne ilanı · {market === "istanbul" ? "İstanbul" : "Ege ve Akdeniz"}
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
              {(market === "istanbul" ? ISTANBUL_STEPS : STEPS).map((s, i) => (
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
              <Button size="lg" onClick={() => setStage("intro")} disabled={!market}>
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
