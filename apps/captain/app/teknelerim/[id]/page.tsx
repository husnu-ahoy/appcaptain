"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CaptainBoatWizard } from "../../../components/CaptainBoatWizard";
import { Protected } from "../../../components/protected";
import { useProfile } from "../../../lib/hooks";
import { LoadingScreen } from "../../../components/loading-screen";
import { CaptainTopNav } from "../../../components/layout/CaptainNav";

export default function BoatWizardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: profile, loading } = useProfile();

  useEffect(() => {
    if (!loading && profile && !profile.isComplete) {
      router.replace("/profil/bilgiler");
    }
  }, [loading, profile, router]);

  if (loading || (profile && !profile.isComplete)) {
    return (
      <Protected>
        <div className="cp-shell">
          <CaptainTopNav active="boats" />
          <LoadingScreen fullScreen={false} label="Teknen açılıyor…" />
        </div>
      </Protected>
    );
  }

  return (
    <Protected>
      {/* Panelin üst menüsü hep üstte; sihirbaz altına adım çubuğunu ve alt gezinmeyi çizer. */}
      <div className="cp-bw-host">
        <CaptainTopNav active="boats" />
        <CaptainBoatWizard key={id} boatId={id} />
      </div>
    </Protected>
  );
}
