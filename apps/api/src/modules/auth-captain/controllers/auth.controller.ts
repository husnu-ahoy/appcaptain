import type { FastifyInstance } from "fastify";
import { captainLoginSchema, logoutSchema, captainSignupSchema, passwordSchema } from "@ahoy/shared";
import { z } from "zod";
import { HttpError } from "../../../lib/errors.js";
import { SlidingWindowLimiter } from "../../chat/chat.limits.js";
import * as captainInvite from "../services/captain-invite.service.js";
import * as passwordReset from "../services/password-reset.service.js";
import { parseDetailed } from "../../../lib/validate.js";
import { env } from "../../../config/env.js";
import * as service from "../services/auth.service.js";

const forgotSchema = z.object({ email: z.string().trim().email("Geçerli bir e-posta gir").max(254) });
const resetSchema = z.object({ token: z.string().min(20).max(600), password: passwordSchema });
const inviteTokenSchema = z.object({ token: z.string().min(20).max(600) });
const activateSchema = z.object({
  token: z.string().min(20).max(600),
  password: passwordSchema,
  acceptTerms: z.literal(true, {
    errorMap: () => ({ message: "Devam etmek için kullanım koşullarını ve KVKK aydınlatma metnini kabul etmelisin." }),
  }),
});
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Mevcut şifreni gir").max(200),
  newPassword: passwordSchema,
});

// Reset e-mails go to the address owner only, but each one is mail sent from
// Ahoy: keep the form from being used to flood an inbox or to guess tokens.
const forgotIpLimiter = new SlidingWindowLimiter([
  { limit: 5, ms: 15 * 60 * 1000 },
  { limit: 30, ms: 24 * 60 * 60 * 1000 },
]);
const forgotEmailLimiter = new SlidingWindowLimiter([{ limit: 3, ms: 60 * 60 * 1000 }]);
const resetIpLimiter = new SlidingWindowLimiter([{ limit: 10, ms: 15 * 60 * 1000 }]);
// Invitation links: the page reads the link once, then posts the new password.
const inviteIpLimiter = new SlidingWindowLimiter([{ limit: 20, ms: 15 * 60 * 1000 }]);
// Wrong current passwords per signed-in captain: no guessing through this form.
const changePasswordLimiter = new SlidingWindowLimiter([{ limit: 5, ms: 15 * 60 * 1000 }]);

function tooMany(reply: import("fastify").FastifyReply, seconds: number) {
  reply.header("retry-after", String(seconds));
  return new HttpError(429, "Çok fazla deneme. Biraz sonra tekrar dene.", "RATE_LIMITED");
}

function setRefreshCookie(reply: import("fastify").FastifyReply, token: string, maxAgeDays = 30) {
  reply.setCookie(service.REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: maxAgeDays * 24 * 60 * 60,
  });
}

function clearRefreshCookie(reply: import("fastify").FastifyReply) {
  reply.clearCookie(service.REFRESH_COOKIE, { path: "/" });
}

function sessionResponse(
  reply: import("fastify").FastifyReply,
  session: Awaited<ReturnType<typeof service.signup>>,
  rememberMe?: boolean
) {
  setRefreshCookie(reply, session.refreshToken, rememberMe ? 30 : 30);
  return {
    accessToken: session.accessToken,
    user: session.user,
    refreshToken: session.refreshToken,
  };
}

export async function captainAuthRoutes(app: FastifyInstance) {
  app.post("/auth/signup", async (req, reply) => {
    const body = parseDetailed(captainSignupSchema, req.body);
    const session = await service.signup(app, body);
    return reply.code(201).send(sessionResponse(reply, session));
  });

  app.post("/auth/login", async (req, reply) => {
    const body = parseDetailed(captainLoginSchema, req.body);
    const session = await service.login(app, body);
    return sessionResponse(reply, session, body.rememberMe);
  });

  app.post("/auth/refresh", async (req, reply) => {
    const fromCookie = req.cookies?.[service.REFRESH_COOKIE];
    const fromBody = (req.body as { refreshToken?: string } | undefined)?.refreshToken;
    const token = fromCookie ?? fromBody;
    if (!token) {
      return reply.code(401).send({ message: "Oturum süresi doldu" });
    }
    const session = await service.refresh(app, token);
    return sessionResponse(reply, session);
  });

  app.post("/auth/logout", async (req, reply) => {
    const fromCookie = req.cookies?.[service.REFRESH_COOKIE];
    const body = req.body ? parseDetailed(logoutSchema, req.body) : null;
    const token = fromCookie ?? body?.refreshToken;
    if (token) await service.logout(token);
    clearRefreshCookie(reply);
    return { ok: true };
  });

  // Always the same answer, whether or not a captain has this e-mail.
  app.post("/auth/forgot-password", async (req, reply) => {
    const { email } = parseDetailed(forgotSchema, req.body);
    const ipWait = forgotIpLimiter.take(req.ip);
    if (ipWait) throw tooMany(reply, ipWait);
    if (!forgotEmailLimiter.take(email.toLowerCase())) {
      // A reset link, or a fresh invitation for a captain who never set a password.
      await captainInvite.requestAccountEmail(email);
    }
    return reply.code(202).send({ ok: true });
  });

  app.post("/auth/reset-password", async (req, reply) => {
    const ipWait = resetIpLimiter.take(req.ip);
    if (ipWait) throw tooMany(reply, ipWait);
    const { token, password } = parseDetailed(resetSchema, req.body);
    await passwordReset.resetPassword(token, password);
    return { ok: true };
  });

  // Activation page: whose account is this link for? (name and sign-in address)
  app.post("/auth/invite/inspect", async (req, reply) => {
    const ipWait = inviteIpLimiter.take(req.ip);
    if (ipWait) throw tooMany(reply, ipWait);
    const { token } = parseDetailed(inviteTokenSchema, req.body);
    return captainInvite.inspectInvite(token);
  });

  // Sets the first password of an account the Ahoy team opened.
  app.post("/auth/activate", async (req, reply) => {
    const ipWait = inviteIpLimiter.take(req.ip);
    if (ipWait) throw tooMany(reply, ipWait);
    const { token, password } = parseDetailed(activateSchema, req.body);
    const { email } = await captainInvite.activateAccount(token, password);
    return { ok: true, email };
  });

  app.post("/auth/change-password", { onRequest: [app.requireAuth] }, async (req, reply) => {
    const body = parseDetailed(changePasswordSchema, req.body);
    const wait = changePasswordLimiter.take(req.authUser!.id);
    if (wait) throw tooMany(reply, wait);
    const session = await service.changePassword(app, req.authUser!.id, body);
    return sessionResponse(reply, session);
  });

  app.get("/auth/me", { onRequest: [app.requireAuth] }, async (req) => {
    return service.me(req.authUser!.id);
  });
}
