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
  email: z.string().email(),
  password: z.string().min(1),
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

export async function adminAuthRoutes(app: FastifyInstance) {
  app.post("/auth/login", async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Invalid input", "BAD_REQUEST");

    const { email, password } = parsed.data;
    const emailKey = email.toLowerCase();

    await withRetryAfter(reply, loginIpLimiter.assert(req.ip, LOGIN_LOCKED));
    await withRetryAfter(reply, loginEmailLimiter.assert(emailKey, LOGIN_LOCKED));

    const admin = await prisma.adminUser.findUnique({ where: { email } });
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
      // admin.ahoyboat.com and api.ahoyboat.com are same-site, so Lax is enough and
      // the cookie no longer rides on cross-site requests (audit A-04).
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_TOKEN_MAX_AGE,
    });

    return reply.send({
      token, // kept in body for external API clients / testing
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
