"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CaptainBoatWizard } from "../../../components/CaptainBoatWizard";
import { Protected } from "../../../components/protected";
import { useProfile } from "../../../lib/hooks";
import { LoadingScreen } from "../../../components/loading-screen";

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
      router.replace("/profile/setup");
    }
  }, [loading, profile, router]);

  if (loading || (profile && !profile.isComplete)) {
    return (
      <Protected>
        <LoadingScreen label="Teknen açılıyor…" />
      </Protected>
    );
  }

  return (
    <Protected>
      {/* Sihirbaz kendi odak düzenini (üst çubuk + alt gezinme) çizer. */}
      <CaptainBoatWizard key={id} boatId={id} />
    </Protected>
  );
}
