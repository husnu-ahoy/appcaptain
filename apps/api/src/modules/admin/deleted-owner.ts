import { prisma } from "@ahoy/database";
import { HttpError } from "../../lib/errors.js";

/** A captain who deleted the account: nothing of theirs goes live again. */
export function ownerDeleted(message = "Kaptan hesabını sildi; ilanı yayına alınamaz.") {
  return new HttpError(409, message, "ACCOUNT_DELETED");
}

export async function assertOwnerActive(profileId: string): Promise<void> {
  const deleted = await prisma.profile.count({ where: { id: profileId, deletedAt: { not: null } } });
  if (deleted > 0) throw ownerDeleted();
}
