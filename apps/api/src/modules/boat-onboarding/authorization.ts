import { boatRepository } from "@ahoy/database";
import type { AuthUser } from "../../plugins/captain-auth.js";
import { forbidden, notFound } from "../../lib/errors.js";
import type { BoatAccess } from "./controllers/boat-steps.routes.js";

/**
 * Loads a boat's ownership info and asserts the caller may edit it.
 * Only the owner may edit their boat.
 */
export async function loadOwnedBoat(boatId: string, user: AuthUser) {
  const boat = await boatRepository.getOwnership(boatId);
  if (!boat) throw notFound("Boat not found");
  if (boat.ownerId !== user.id) {
    throw forbidden("You do not own this boat");
  }
  return boat;
}

/** Owner or admin may read/review. */
export async function loadBoatForReview(boatId: string, user: AuthUser) {
  const boat = await boatRepository.getOwnership(boatId);
  if (!boat) throw notFound("Boat not found");
  if (boat.ownerId !== user.id && user.role !== "ADMIN") {
    throw forbidden("Not allowed");
  }
  return boat;
}

/** Captains: read and edit their own boats (captain JWT, see requireAuth). */
export const ownerBoatAccess: BoatAccess = {
  canRead: (req, boatId) => loadBoatForReview(boatId, req.authUser!),
  canEdit: (req, boatId) => loadOwnedBoat(boatId, req.authUser!),
};
