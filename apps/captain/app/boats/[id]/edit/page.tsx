"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoadingScreen } from "../../../../components/loading-screen";

/** Legacy route — always opens the real onboarding wizard for this boat. */
export default function EditBoatRedirectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  useEffect(() => {
    router.replace(`/boats/${id}`);
  }, [id, router]);

  return (
    <LoadingScreen label="Teknen açılıyor…" />
  );
}
