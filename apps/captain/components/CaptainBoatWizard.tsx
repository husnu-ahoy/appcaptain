"use client";

import { configureBoatWizardApi, Wizard } from "@ahoy/boat-wizard";
import { api, uploadToStorage } from "../lib/api";

// The shared wizard calls the captain's own endpoints (/boats/...) with the
// captain's session; uploads go through the Supabase client as before.
configureBoatWizardApi({ ...api, uploadToStorage });

/** The boat listing wizard as captains see it. */
export function CaptainBoatWizard({ boatId }: { boatId: string }) {
  return <Wizard boatId={boatId} />;
}
