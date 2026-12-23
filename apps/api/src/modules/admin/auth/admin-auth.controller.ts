import type { FastifyInstance, FastifyReply } from "fastify";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@ahoy/database";
import {
  signAdminToken,
  revokeAdminToken,
  ADMIN_TOKEN_COOKIE,
  ADMIN_TOKEN_MAX_AGE,
} from "../../../plugins/admin-auth.js";
import { HttpError } from "../../../lib/errors.js";
import { RateLimiter } from "../../../lib/rate-limit.js";
import { env } from "../../../config/env.js";

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

const MINUTE = 60 * 1000;

/**
 * Brute-force guards shared by every API instance (audit A-14). Per address
 * every attempt counts; per e-mail only failures do: the attempt is counted up
 * front, so the attempt over the limit is refused before the password is
 * compared, and a successful sign-in wipes the count again.
 */
const loginIpLimiter = new RateLimiter("admin-login:ip", [{ limit: 20, ms: 15 * MINUTE }]);
const loginEmailLimiter = new RateLimiter("admin-login:email", [{ limit: 5, ms: 15 * MINUTE }]);
const LOGIN_LOCKED = "Çok fazla deneme. 15 dakika sonra tekrar dene.";

/**
 * bcrypt hash of a random string nobody knows. An unknown e-mail still pays
 * for one comparison, so the response time does not tell addresses with an
 * admin account from those without.
 */
const NO_SUCH_ADMIN_HASH = bcrypt.hashSync(randomUUID(), 10); // computed at start-up, never a committed literal

const wrongCredentials = () => new HttpError(401, "E-posta veya şifre hatalı", "UNAUTHORIZED");

/** The limiter's 429 carries the wait in seconds; browsers read it from this header. */
async function withRetryAfter<T>(reply: FastifyReply, step: Promise<T>): Promise<T> {
  try {
    return await step;
  } catch (err) {
    const seconds = (err as { retryAfterSeconds?: number }).retryAfterSeconds;
    if (seconds) reply.header("retry-after", String(seconds));
    throw err;
  }
}

/** Registrable site of a host, e.g. "admin.ahoyboat.com" → "ahoyboat.com". vercel.app is a public suffix. */
function siteOf(host: string): string {
  const h = host.toLowerCase().replace(/:\d+$/, "");
  const labels = h.split(".");
  if (h.endsWith(".vercel.app")) return labels.slice(-3).join(".");
  return labels.slice(-2).join(".");
}

/**
 * Lax when the admin panel and the API are on the same site (admin.ahoyboat.com →
 * api.ahoyboat.com), so the session cookie never rides on cross-site requests
 * (audit A-04). When the panel talks to the API on another site (e.g. the
 * ahoy-boat.vercel.app alias), a Lax cookie would never be sent back and login
 * would silently fail, so production falls back to None there; CSRF is still
 * covered by the origin guard in app.ts and framing by the panel's headers.
 */
export function adminCookieSameSite(origin: string | undefined, apiHost: string): "lax" | "none" {
  if (env.NODE_ENV !== "production") return "lax";
  let originHost: string;
  try {
    originHost = new URL(origin ?? "").hostname;
  } catch {
    return "none";
  }
  return siteOf(originHost) === siteOf(apiHost) ? "lax" : "none";
}

export async function adminAuthRoutes(app: FastifyInstance) {
  app.post("/auth/login", async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const { email, password } = parsed.data;
    const emailKey = email.toLowerCase();

    await withRetryAfter(reply, loginIpLimiter.assert(req.ip, LOGIN_LOCKED));
    await withRetryAfter(reply, loginEmailLimiter.assert(emailKey, LOGIN_LOCKED));

    const admin = await prisma.adminUser.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    if (!admin || !admin.isActive) {
      await bcrypt.compare(password, NO_SUCH_ADMIN_HASH);
      throw wrongCredentials();
    }

    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) throw wrongCredentials();

    await loginEmailLimiter.reset(emailKey);

    const token = signAdminToken({
      id: admin.id,
      email: admin.email,
      role: admin.role as import("@ahoy/shared").AdminRole,
    });

    reply.setCookie(ADMIN_TOKEN_COOKIE, token, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: adminCookieSameSite(req.headers.origin, req.hostname),
      path: "/",
      maxAge: ADMIN_TOKEN_MAX_AGE,
    });

    // The token travels only in the httpOnly cookie: a script on the page must not be able to read it.
    return reply.header("cache-control", "no-store").send({
      admin: { id: admin.id, email: admin.email, fullName: admin.fullName, role: admin.role },
    });
  });

  app.post("/auth/logout", { onRequest: [app.requireAdminAuth] }, async (req, reply) => {
    const token = req.cookies?.[ADMIN_TOKEN_COOKIE]
      ?? req.headers.authorization?.replace("Bearer ", "");
    if (token) await revokeAdminToken(token);
    reply.clearCookie(ADMIN_TOKEN_COOKIE, { path: "/" });
    return reply.send({ ok: true });
  });

  app.get("/auth/me", { onRequest: [app.requireAdminAuth] }, async (req) => {
    const admin = await prisma.adminUser.findUnique({
      where: { id: req.adminUser!.id },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });
    if (!admin || !admin.isActive) throw new HttpError(401, "Unauthorized", "UNAUTHORIZED");
    return { admin };
  });
}
