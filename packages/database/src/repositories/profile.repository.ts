import type { OwnerProfileDTO } from "@ahoy/shared";
import { isOwnerProfileComplete, readCaptainStory, type CaptainStoryPatch, type ProfileSetupInput } from "@ahoy/shared";
import type { ProfileRole } from "@ahoy/shared";

export interface AuthProfile {
  id: string;
  email: string | null;
  role: ProfileRole;
}

/** Persistence port for the auth-mirrored profiles table. */
export interface ProfileRepository {
  upsertFromAuth(id: string, email: string | null): Promise<AuthProfile>;
  getOwnerProfile(id: string): Promise<OwnerProfileDTO | null>;
  updateOwnerProfile(id: string, input: ProfileSetupInput): Promise<OwnerProfileDTO>;
  /** Changes only the answers sent; null when there is no such profile. */
  updateStory(id: string, patch: CaptainStoryPatch): Promise<OwnerProfileDTO | null>;
}

export function toOwnerProfileDTO(row: {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  companyName: string | null;
  avatarUrl: string | null;
  address: string | null;
  language: string | null;
  publicProfile: unknown;
}): OwnerProfileDTO {
  const core = {
    fullName: row.fullName,
    phone: row.phone,
    companyName: row.companyName,
    avatarUrl: row.avatarUrl,
    address: row.address,
    language: row.language,
  };
  return {
    id: row.id,
    email: row.email,
    ...core,
    story: readCaptainStory(row.publicProfile),
    isComplete: isOwnerProfileComplete({
      fullName: core.fullName ?? "",
      phone: core.phone ?? "",
      companyName: core.companyName ?? "",
      avatarUrl: core.avatarUrl ?? "",
      address: core.address ?? "",
      language: core.language ?? "",
    }),
  };
}
