import { applyStoryPatch, readCaptainStory, type CaptainStoryPatch, type ProfileSetupInput } from "@ahoy/shared";
import type { ProfileRole } from "@ahoy/shared";
import { prisma, type Prisma } from "../../client.js";
import type { AuthProfile, ProfileRepository } from "../profile.repository.js";
import { toOwnerProfileDTO } from "../profile.repository.js";

export class PrismaProfileRepository implements ProfileRepository {
  async upsertFromAuth(id: string, email: string | null): Promise<AuthProfile> {
    const profile = await prisma.profile.upsert({
      where: { id },
      update: { email },
      create: { id, email },
    });
    return { id: profile.id, email: profile.email, role: profile.role as ProfileRole };
  }

  async getOwnerProfile(id: string) {
    const profile = await prisma.profile.findUnique({ where: { id } });
    return profile ? toOwnerProfileDTO(profile) : null;
  }

  async updateOwnerProfile(id: string, input: ProfileSetupInput) {
    const profile = await prisma.profile.update({
      where: { id },
      data: {
        fullName: input.fullName,
        phone: input.phone,
        companyName: input.companyName,
        avatarUrl: input.avatarUrl,
        address: input.address,
        language: input.language,
      },
    });
    return toOwnerProfileDTO(profile);
  }

  async updateStory(id: string, patch: CaptainStoryPatch) {
    const profile = await prisma.$transaction(async (tx) => {
      // Locked, so two answers saved at the same moment both stay.
      const [row] = await tx.$queryRaw<{ publicProfile: unknown }[]>`select "publicProfile" from profiles where id = ${id}::uuid for update`;
      if (!row) return null;
      const story = applyStoryPatch(readCaptainStory(row.publicProfile), patch);
      return tx.profile.update({ where: { id }, data: { publicProfile: story as unknown as Prisma.InputJsonValue } });
    });
    return profile ? toOwnerProfileDTO(profile) : null;
  }
}
