import type { FastifyReply, FastifyRequest } from "fastify";

/**
 * Opening captain accounts, listing boats for a captain and mailing account
 * invitations act on someone else's behalf, so they are for admins only;
 * moderators and support keep their existing screens.
 */
const CAPTAIN_MANAGER_ROLES = new Set(["SUPER_ADMIN", "ADMIN"]);

/** onRequest hook; runs after `app.requireAdminAuth`. */
export async function requireCaptainManager(req: FastifyRequest, reply: FastifyReply) {
  if (!req.adminUser || !CAPTAIN_MANAGER_ROLES.has(req.adminUser.role)) {
    return reply.code(403).send({
      message: "Bu işlem için yönetici (Admin) yetkisi gerekiyor.",
      code: "FORBIDDEN",
    });
  }
}

export function canManageCaptains(role: string | undefined): boolean {
  return !!role && CAPTAIN_MANAGER_ROLES.has(role);
}
