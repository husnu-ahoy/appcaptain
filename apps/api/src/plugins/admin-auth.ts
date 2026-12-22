import fp from "fastify-plugin";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { adminCan, type AdminPermission, type AdminRole } from "@ahoy/shared";
import { env } from "../config/env.js";
import { prisma } from "@ahoy/database";

export interface AdminAuthUser {
  id: string;
  email: string;
  role: AdminRole;
}

declare module "fastify" {
  interface FastifyRequest {
    adminUser?: AdminAuthUser;
  }
  interface FastifyInstance {
    requireAdminAuth: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    /** Hook that admits only roles holding `permission` (see ADMIN_PERMISSIONS in @ahoy/shared). */
    requireAdminPermission: (
      permission: AdminPermission,
    ) => (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export const ADMIN_TOKEN_COOKIE = "admin_token";
export const ADMIN_TOKEN_MAX_AGE = 60 * 60; // 1 hour, matches JWT expiry

function extractBearer(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim() || null;
}

function extractCookie(req: FastifyRequest): string | null {
  return req.cookies?.[ADMIN_TOKEN_COOKIE] ?? null;
}

export async function verifyAdminToken(token: string): Promise<AdminAuthUser | null> {
  let payload: { sub: string; email: string; role: AdminRole; jti?: string; iat?: number };
  try {
    payload = jwt.verify(token, env.ADMIN_JWT_SECRET, { algorithms: ["HS256"] }) as typeof payload;
  } catch {
    return null;
  }
  if (!payload.sub) return null;

  // Role and active state come from the database, not from a token that may be
  // up to an hour old (security audit 2026-12-19, A-15). Deactivation, a role or
  // password change sets sessionsRevokedAt and invalidates every earlier token.
  const [admin, revoked] = await Promise.all([
    prisma.adminUser.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, isActive: true, sessionsRevokedAt: true },
    }),
    payload.jti
      ? prisma.systemSetting.findUnique({ where: { key: `revoked_jti_${payload.jti}` } })
      : Promise.resolve(null),
  ]);
  if (!admin || !admin.isActive || revoked) return null;
  if (admin.sessionsRevokedAt && (payload.iat ?? 0) < Math.floor(admin.sessionsRevokedAt.getTime() / 1000)) {
    return null;
  }

  return { id: admin.id, email: admin.email, role: admin.role as AdminRole };
}

/** Invalidates every token the admin holds (used on deactivation, role and password changes). */
export async function revokeAdminSessions(adminId: string): Promise<void> {
  await prisma.adminUser.update({ where: { id: adminId }, data: { sessionsRevokedAt: new Date() } });
}

/** Decode a token (without verifying) and store its JTI in the revocation list. */
export async function revokeAdminToken(token: string): Promise<void> {
  try {
    const payload = jwt.decode(token) as { jti?: string; exp?: number } | null;
    if (!payload?.jti) return;
    const expiresAt = payload.exp
      ? new Date(payload.exp * 1000)
      : new Date(Date.now() + ADMIN_TOKEN_MAX_AGE * 1000);
    await prisma.systemSetting.upsert({
      where: { key: `revoked_jti_${payload.jti}` },
      create: { key: `revoked_jti_${payload.jti}`, value: expiresAt.toISOString() },
      update: { value: expiresAt.toISOString() },
    });
    // Entries whose token has expired are useless; drop them so the table stays small
    // (ISO timestamps compare correctly as text).
    await prisma.systemSetting.deleteMany({
      where: { key: { startsWith: "revoked_jti_" }, value: { lt: new Date().toISOString() } },
    });
  } catch {
    // Silently ignore — revocation is best-effort on decode failure
  }
}

export const adminAuthPlugin = fp(async (app) => {
  app.decorate("requireAdminAuth", async (req: FastifyRequest, reply: FastifyReply) => {
    const token = extractCookie(req) ?? extractBearer(req);
    const user = token ? await verifyAdminToken(token) : null;
    if (!user) return reply.code(401).send({ message: "Unauthorized" });
    req.adminUser = user;
  });

  app.decorate(
    "requireAdminPermission",
    (permission: AdminPermission) => async (req: FastifyRequest, reply: FastifyReply) => {
      const token = extractCookie(req) ?? extractBearer(req);
      const user = token ? await verifyAdminToken(token) : null;
      if (!user) return reply.code(401).send({ message: "Unauthorized" });
      if (!adminCan(user.role, permission)) {
        return reply.code(403).send({ message: "Bu işlem için yetkin yok.", code: "ADMIN_FORBIDDEN" });
      }
      req.adminUser = user;
    },
  );
});

export function signAdminToken(user: AdminAuthUser): string {
  const jti = crypto.randomUUID();
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, jti },
    env.ADMIN_JWT_SECRET,
    { expiresIn: "1h", algorithm: "HS256" },
  );
}
