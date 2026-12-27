import fp from "fastify-plugin";
import type { FastifyReply, FastifyRequest } from "fastify";
import { authRepository } from "@ahoy/database";
import type { ProfileRole } from "@ahoy/shared";

export interface AuthUser {
  id: string;
  email: string | null;
  role: ProfileRole;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthUser;
  }
  interface FastifyInstance {
    requireAuth: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

function extractBearer(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim();
}

/** A valid token whose profile the admin panel has suspended (audit A-05). */
const SUSPENDED = Symbol("suspended");
/** A valid token whose captain has closed the account. */
const DELETED = Symbol("deleted");
type Resolved = AuthUser | typeof SUSPENDED | typeof DELETED | null;

async function resolveUser(req: FastifyRequest): Promise<Resolved> {
  const token = extractBearer(req);
  if (!token) return null;

  try {
    const payload = await req.server.jwt.verify<{ sub: string; role: ProfileRole }>(token);
    if (!payload.sub) return null;
    const profile = await authRepository.findById(payload.sub);
    if (!profile) return null;
    // Access tokens live 30 minutes; the suspension must bite on the next request, not the next sign-in.
    if (profile.deletedAt) return DELETED;
    if (profile.suspendedAt) return SUSPENDED;
    return {
      id: profile.id,
      email: profile.email,
      role: profile.role,
    };
  } catch {
    return null;
  }
}

function refuse(reply: FastifyReply, user: Resolved): user is AuthUser {
  if (user === DELETED) {
    void reply.code(403).send({ message: "Bu hesap silindi. Sorun varsa destek ile iletişime geç.", code: "ACCOUNT_DELETED" });
    return false;
  }
  if (user === SUSPENDED) {
    void reply.code(403).send({ message: "Hesabınız askıya alındı. Destek ile iletişime geçin.", code: "ACCOUNT_SUSPENDED" });
    return false;
  }
  if (!user) {
    void reply.code(401).send({ message: "Unauthorized" });
    return false;
  }
  return true;
}

/** Verifies captain-issued JWT access tokens and attaches the profile to the request. */
export const captainAuthPlugin = fp(async (app) => {
  app.decorate(
    "requireAuth",
    async (req: FastifyRequest, reply: FastifyReply) => {
      const user = await resolveUser(req);
      if (!refuse(reply, user)) return reply;
      req.authUser = user;
    }
  );
});
