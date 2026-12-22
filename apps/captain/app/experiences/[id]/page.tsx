"use client";

import { useParams } from "next/navigation";
import { Protected } from "../../../components/protected";
import { ExperienceWizard } from "../../../components/experiences/ExperienceWizard";

export default function ExperienceEditPage() {
  const params = useParams<{ id: string }>();
  return (
    <Protected>
      {/* Sihirbaz panelin üst menüsünü, altına adım çubuğunu ve alt gezinmeyi çizer. */}
      <ExperienceWizard experienceId={params.id} />
    </Protected>
  );
}
