import { prisma } from "@ahoy/database";

export type IdentityProvider = "GOOGLE" | "APPLE";

/** A Supabase user younger than this was made by the sign-in we are handling. */
const JUST_CREATED_MS = 10 * 60 * 1000;

/**
 * Notes which Supabase user a captain signs in with. Account deletion needs it:
 * whether Apple has to be told, and which sign-in goes with the account.
 * Never fails the sign-in.
 */
export async function rememberIdentity(
  profileId: string,
  provider: IdentityProvider,
  identity: { authUserId?: string; authCreatedAt?: string }
): Promise<void> {
  const { authUserId } = identity;
  if (!authUserId) return;
  const age = Date.now() - new Date(identity.authCreatedAt ?? 0).getTime();
  const data = { authUserId, createdHere: age < JUST_CREATED_MS };
  try {
    await prisma.captainIdentity.createMany({ data: [{ profileId, provider, ...data }], skipDuplicates: true });
    await prisma.captainIdentity.updateMany({ where: { profileId, provider, NOT: { authUserId } }, data });
  } catch (err) {
    console.error("captain identity not saved:", err instanceof Error ? err.name : "unknown");
  }
}
