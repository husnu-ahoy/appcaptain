import type { FastifyReply, FastifyRequest } from "fastify";
import { boatRepository } from "@ahoy/database";
import { BoatStatus } from "@ahoy/shared";
import type { AuthUser } from "../../plugins/captain-auth.js";
import { forbidden, notFound } from "../../lib/errors.js";

/** Only the owner may manage a boat's calendar blocks. */
export async function loadBoatForCalendar(boatId: string, user: AuthUser) {
  const boat = await boatRepository.getOwnership(boatId);
  if (!boat) throw notFound("Boat not found");
  if (boat.ownerId !== user.id) {
    throw forbidden("You do not own this boat");
  }
  return boat;
}

/**
 * The free/busy calendar is public for published boats only. A draft, suspended
 * or rejected boat looks missing to everyone except its own captain.
 */
export async function assertCalendarVisible(boatId: string, req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const boat = await boatRepository.getOwnership(boatId);
  if (boat?.status === BoatStatus.ACTIVE) return;
  if (boat && req.headers.authorization) {
    await req.server.requireAuth(req, reply);
    if (reply.sent) return;
    if (req.authUser?.id === boat.ownerId) return;
  }
  throw notFound("Boat not found");
}
