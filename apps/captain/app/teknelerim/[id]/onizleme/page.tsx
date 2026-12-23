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
import { IstanbulSummary, ListingPreviewFrame } from "@ahoy/boat-wizard";
import { useAuth } from "../../../../components/auth-provider";
import { Protected } from "../../../../components/protected";
import { Alert } from "../../../../components/ui";
import { api, ApiError } from "../../../../lib/api";
import { useProfile } from "../../../../lib/hooks";
import { listingPreviewOptions } from "../../../../lib/listing-preview";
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
  const { data: profile } = useProfile(!authLoading && isAuthenticated);
  const sitePreview = useMemo(() => listingPreviewOptions(profile), [profile]);
  const completionPercent = useMemo(() => {
    if (!boat) return undefined;
    return calculateWizardListingScore(deriveCompletedWizardSteps(boat));
  }, [boat]);

  // İstanbul ilanı sitedeki tekne sayfasının kendisiyle, sayfa boyunca önizlenir.
  const onSite = !!boat && isIstanbulBoat(boat.structuredRules);
  const generic = model ? (
    <>
      <BoatDetailView model={model} bookingDisabled showPlaceholders bookingLabel="Rezervasyon Yap" />
      {boat && onSite ? (
        <div className="mt-10">
          <IstanbulSummary profile={readIstanbulProfile(boat.structuredRules)} />
        </div>
      ) : null}
    </>
  ) : null;

  return (
    <Protected>
      {/* Zemin gövdeden (app/tokens.css --cp-bg) gelir; yazı ağırlığı müşteri sayfasıyla aynı kalsın diye cp-shell kullanılmaz. */}
      <div className={onSite ? "flex min-h-dvh flex-col" : "min-h-screen"}>
        <CaptainTopNav active="boats" />
        {/* Önizleme bandı panelin üst menüsünün altına yapışır. */}
        <BoatPreviewBanner
          editHref={`/teknelerim/${id}`}
          completionPercent={completionPercent}
          className="cp-preview-banner"
        />
        {boat && onSite && !loading && !error ? (
          <ListingPreviewFrame
            {...sitePreview}
            boat={boat}
            className="cp-preview-site"
            fallback={<main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{generic}</main>}
          />
        ) : (
          <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            {loading ? (
              <LoadingScreen fullScreen={false} label="Önizleme hazırlanıyor…" />
            ) : error ? (
              <Alert>{error}</Alert>
            ) : (
              generic
            )}
          </main>
        )}
      </div>
    </Protected>
  );
}
