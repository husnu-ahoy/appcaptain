"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AhoyLogo, Button, cn, FontAwesomeIcon, faArrowRight, faCheck } from "@ahoy/ui";
import type { BoatMarket } from "@ahoy/shared";
import { Protected } from "../../../components/protected";
import { Alert } from "../../../components/ui";
import { TopBarButton, WizardBackButton, WizardFooterBar } from "@ahoy/boat-wizard/focus";
import { CoastArt, IstanbulArt } from "../../../components/boats/RegionArt";
import { api, ApiError } from "../../../lib/api";
import { useProfile } from "../../../lib/hooks";

/** İlk soru: tekne hangi bölgede? Cevap, açılacak ilan akışını belirler. */
const REGIONS: { market: BoatMarket; title: string; text: string; Art: typeof IstanbulArt }[] = [
  {
    market: "istanbul",
    title: "İstanbul",
    text: "Boğaz, Haliç ve Marmara'da saatlik turlar: yemekli tur, organizasyon, yüzme turu.",
    Art: IstanbulArt,
  },
  {
    market: "coastal",
    title: "Ege ve Akdeniz",
    text: "Bodrum, Göcek, Fethiye, Kaş ve diğer kıyılarda günlük tur, konaklamalı ve haftalık kiralama.",
    Art: CoastArt,
  },
];

/** İstanbul akışının giriş ekranı maddeleri. */
const ISTANBUL_STEPS = [
  {
    title: "Tekneni ve kalkış limanlarını anlat",
    text: "Tekne tipini, özelliklerini ve donanımlarını gir; misafiri aldığın iskeleleri seç.",
  },
  {
    title: "Tur düzenini ve koşullarını belirle",
    text: "Çalışma saatlerin, en kısa tur süresi, yüzme turu ve teknede nelerin serbest olduğu.",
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
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between px-4 sm:h-[76px] sm:px-8">
          <Link href="/" className="transition-opacity hover:opacity-80" aria-label="Kaptan paneli ana sayfası">
            <AhoyLogo size={27} />
          </Link>
          <TopBarButton onClick={() => router.push("/boats")}>Çık</TopBarButton>
        </div>
      </header>

      {stage === "region" ? (
        <main className="mx-auto max-w-[880px] px-5 pb-40 pt-12 sm:px-8 sm:pt-16">
          <p className="text-[14px] font-semibold text-accent-600 sm:text-center">Yeni tekne ilanı</p>
          <h1 className="mt-3 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink sm:text-center sm:text-[44px]">
            Teknen hangi bölgede hizmet veriyor?
          </h1>
          <p className="mt-4 max-w-[520px] text-[16.5px] leading-relaxed text-gray-500 sm:mx-auto sm:text-center">
            İlan adımlarını bölgene göre hazırlıyoruz.
          </p>

          <div role="radiogroup" aria-label="Bölge" className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 sm:gap-5">
            {REGIONS.map(({ market: value, title, text, Art }) => {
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
                  className={cn(
                    "group relative flex items-center gap-5 rounded-[24px] border bg-white p-5 text-left transition sm:flex-col sm:items-stretch sm:gap-0 sm:p-7",
                    on
                      ? "border-ink shadow-[0_0_0_1px_#0B1F4B,0_10px_30px_-12px_rgba(11,31,75,0.35)]"
                      : "border-gray-200 hover:border-gray-400 hover:shadow-[0_8px_24px_-14px_rgba(11,31,75,0.3)]"
                  )}
                >
                  <Art className="h-[92px] w-[92px] shrink-0 transition-transform duration-300 group-hover:-rotate-2 group-hover:scale-[1.04] sm:mx-auto sm:h-[168px] sm:w-[168px]" />
                  <span className="min-w-0 sm:mt-7">
                    <span className="block text-[20px] font-extrabold leading-tight tracking-[-0.015em] text-ink sm:text-[23px]">
                      {title}
                    </span>
                    <span className="mt-1.5 block text-[14.5px] leading-relaxed text-gray-500 sm:text-[15.5px]">{text}</span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "absolute right-4 top-4 grid h-6 w-6 place-items-center rounded-full border transition sm:right-5 sm:top-5",
                      on ? "border-ink bg-ink text-white" : "border-gray-300 bg-white text-transparent"
                    )}
                  >
                    <FontAwesomeIcon icon={faCheck} className="text-[11px]" />
                  </span>
                </button>
              );
            })}
          </div>
        </main>
      ) : (
      <main className="mx-auto grid max-w-[1200px] gap-12 px-5 pb-40 pt-12 sm:px-8 lg:min-h-[calc(100vh-76px-80px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-20 lg:py-16">
        <div>
          <p className="text-[14px] font-semibold text-accent-600">
            Yeni tekne ilanı · {market === "istanbul" ? "İstanbul" : "Ege ve Akdeniz"}
          </p>
          <h1 className="mt-3 text-[40px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[56px] lg:text-[64px]">
            Ahoy ile tekneni hızlıca listele
          </h1>
          <p className="mt-5 max-w-[440px] text-[17px] leading-relaxed text-gray-500">
            Bilgilerin her adımda otomatik kaydedilir; istediğin zaman ara verip kaldığın yerden
            devam edebilirsin.
          </p>
          {error ? (
            <div className="mt-6 max-w-[440px]">
              <Alert>{error}</Alert>
            </div>
          ) : null}
        </div>

        <ol className="divide-y divide-gray-200">
          {(market === "istanbul" ? ISTANBUL_STEPS : STEPS).map((s, i) => (
            <li key={s.title} className="flex gap-5 py-7 first:pt-0 last:pb-0">
              <span className="w-6 shrink-0 text-[22px] font-extrabold leading-tight text-ink">{i + 1}</span>
              <div>
                <h2 className="text-[19px] font-bold leading-snug text-ink">{s.title}</h2>
                <p className="mt-1.5 text-[15.5px] leading-relaxed text-gray-500">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </main>
      )}

      <WizardFooterBar>
        {stage === "region" ? (
          <>
            <span />
            <Button size="lg" onClick={() => setStage("intro")} disabled={!market}>
              Devam et
              <FontAwesomeIcon icon={faArrowRight} className="text-[14px]" aria-hidden />
            </Button>
          </>
        ) : (
          <>
            <WizardBackButton onClick={() => setStage("region")} />
            <Button size="lg" onClick={() => void start()} loading={creating} disabled={loading}>
              Hemen başla
              <FontAwesomeIcon icon={faArrowRight} className="text-[14px]" aria-hidden />
            </Button>
          </>
        )}
      </WizardFooterBar>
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
