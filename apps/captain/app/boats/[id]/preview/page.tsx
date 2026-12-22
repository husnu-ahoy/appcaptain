"use client";

import { use, useEffect, useMemo, useState } from "react";
import {
  BoatDetailView,
  BoatPreviewBanner,
} from "@ahoy/ui";
import {
  calculateWizardListingScore,
  deriveCompletedWizardSteps,
  isIstanbulBoat,
  readIstanbulProfile,
  toBoatDetailViewModel,
} from "@ahoy/shared";
import { IstanbulSummary } from "@ahoy/boat-wizard";
import { useAuth } from "../../../../components/auth-provider";
import { Protected } from "../../../../components/protected";
import { Alert } from "../../../../components/ui";
import { api, ApiError } from "../../../../lib/api";
import type { SerializedBoat } from "../../../../lib/types";
import { LoadingScreen } from "../../../../components/loading-screen";
import { CaptainTopNav } from "../../../../components/layout/CaptainNav";

export default function BoatPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  // Önizleme yeni sekmede açılabildiğinden erişim token'ı henüz bellekte olmayabilir.
  // Oturum (refresh cookie'den) geri yüklenene kadar API isteğini bekletiyoruz;
  // aksi halde token'sız istek 401 verip "giriş yapmanız gerekiyor" hatası çıkarır.
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [boat, setBoat] = useState<SerializedBoat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void api
      .getBoat(id)
      .then((data) => {
        if (!cancelled) setBoat(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Tekne yüklenemedi");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, authLoading, isAuthenticated]);

  const model = useMemo(() => (boat ? toBoatDetailViewModel(boat) : null), [boat]);
  const completionPercent = useMemo(() => {
    if (!boat) return undefined;
    return calculateWizardListingScore(deriveCompletedWizardSteps(boat));
  }, [boat]);

  return (
    <Protected>
      {/* Zemin gövdeden (app/tokens.css --cp-bg) gelir; yazı ağırlığı müşteri sayfasıyla aynı kalsın diye cp-shell kullanılmaz. */}
      <div className="min-h-screen">
        <CaptainTopNav active="boats" />
        {/* Önizleme bandı panelin üst menüsünün altına yapışır. */}
        <BoatPreviewBanner
          editHref={`/boats/${id}`}
          completionPercent={completionPercent}
          className="cp-preview-banner"
        />
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          {loading ? (
            <LoadingScreen fullScreen={false} label="Önizleme hazırlanıyor…" />
          ) : error ? (
            <Alert>{error}</Alert>
          ) : model ? (
            <>
              <BoatDetailView
                model={model}
                bookingDisabled
                showPlaceholders
                bookingLabel="Rezervasyon Yap"
              />
              {/* Limanlar, tur düzeni, yüzme turu, menüler: genel görünümde yeri olmayan İstanbul bilgileri. */}
              {boat && isIstanbulBoat(boat.structuredRules) ? (
                <div className="mt-10">
                  <IstanbulSummary profile={readIstanbulProfile(boat.structuredRules)} />
                </div>
              ) : null}
            </>
          ) : null}
        </main>
      </div>
    </Protected>
  );
}
