import type { FastifyInstance, FastifyReply } from "fastify";
import { captainAppleSchema, captainGoogleSchema, captainLoginSchema, logoutSchema, captainSignupSchema, captainSignupVerifySchema, passwordSchema } from "@ahoy/shared";
import { z } from "zod";
import { RateLimiter } from "../../../lib/rate-limit.js";
import * as captainInvite from "../services/captain-invite.service.js";
import * as passwordReset from "../services/password-reset.service.js";
import { parseDetailed } from "../../../lib/validate.js";
import { env } from "../../../config/env.js";
import { checkMailDomain, mailDomainOf } from "../../../lib/mail-domain.js";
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
const emailCheckSchema = z.object({ email: z.string().trim().email("Geçerli bir e-posta gir").max(254) });
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Mevcut şifreni gir").max(200),
  newPassword: passwordSchema,
});

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Shared by every API instance (audit A-14).
// Reset e-mails go to the address owner only, but each one is mail sent from
// Ahoy: keep the form from being used to flood an inbox or to guess tokens.
const forgotIpLimiter = new RateLimiter("captain-forgot:ip", [
  { limit: 5, ms: 15 * MINUTE },
  { limit: 30, ms: 24 * HOUR },
]);
const forgotEmailLimiter = new RateLimiter("captain-forgot:email", [{ limit: 3, ms: HOUR }]);
const resetIpLimiter = new RateLimiter("captain-reset:ip", [{ limit: 10, ms: 15 * MINUTE }]);
// Invitation links: the page reads the link once, then posts the new password.
const inviteIpLimiter = new RateLimiter("captain-invite:ip", [{ limit: 20, ms: 15 * MINUTE }]);
// Wrong current passwords per signed-in captain: no guessing through this form.
const changePasswordLimiter = new RateLimiter("captain-change-password:user", [{ limit: 5, ms: 15 * MINUTE }]);
// Sign-up form's e-mail check: one DNS lookup per call, never mail.
const emailCheckIpLimiter = new RateLimiter("captain-email-check:ip", [{ limit: 40, ms: 15 * MINUTE }]);

const TOO_MANY = "Çok fazla deneme. Biraz sonra tekrar dene.";

/**
 * Runs a step that may throw the limiter's 429 and copies the wait into the
 * Retry-After header (the error object only carries the seconds).
 */
async function withRetryAfter<T>(reply: FastifyReply, step: Promise<T>): Promise<T> {
  try {
    return await step;
  } catch (err) {
    const seconds = (err as { retryAfterSeconds?: number }).retryAfterSeconds;
    if (seconds) reply.header("retry-after", String(seconds));
    throw err;
  }
}

/**
 * "Beni hatırla" işaretsizse tarayıcı kapanınca silinen çerez; işaretliyse oturumun
 * bitişine kadar. Asıl sınır sunucudadır (service.SESSION_LIMITS).
 */
function setRefreshCookie(reply: FastifyReply, token: string, session: service.SessionInfo) {
  const seconds = Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000);
  reply.setCookie(service.REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    ...(session.remember ? { maxAge: Math.max(0, seconds) } : {}),
  });
}

function clearRefreshCookie(reply: FastifyReply) {
  reply.clearCookie(service.REFRESH_COOKIE, { path: "/" });
}

function sessionResponse(reply: FastifyReply, session: Awaited<ReturnType<typeof service.login>>) {
  setRefreshCookie(reply, session.refreshToken, session.session);
  return {
    accessToken: session.accessToken,
    user: session.user,
    refreshToken: session.refreshToken,
    session: session.session,
  };
}

export async function captainAuthRoutes(app: FastifyInstance) {
  // Sign-up in two steps: the form e-mails a code, the code opens the account.
  app.post("/auth/signup/start", async (req, reply) => {
    const body = parseDetailed(captainSignupSchema, req.body);
    return reply.code(202).send(await withRetryAfter(reply, service.startSignup(body, req.ip)));
  });

  app.post("/auth/signup/verify", async (req, reply) => {
    const body = parseDetailed(captainSignupVerifySchema, req.body);
    const session = await withRetryAfter(reply, service.verifySignup(app, body, req.ip));
    return reply.code(201).send(sessionResponse(reply, session));
  });

  /**
   * Sign-up form: can the address's domain receive mail? DNS only (MX, then
   * A/AAAA); says nothing about accounts. "unknown" must not block the form.
   */
  app.post("/auth/email-check", async (req, reply) => {
    const { email } = parseDetailed(emailCheckSchema, req.body);
    await withRetryAfter(reply, emailCheckIpLimiter.assert(req.ip, TOO_MANY));
    const domain = mailDomainOf(email);
    return { status: domain ? await checkMailDomain(domain) : "no-mail" };
  });

  app.post("/auth/login", async (req, reply) => {
    const body = parseDetailed(captainLoginSchema, req.body);
    const session = await withRetryAfter(reply, service.login(app, body, req.ip));
    return sessionResponse(reply, session);
  });

  // "Google ile devam et": signs an existing captain in or opens a new account.
  app.post("/auth/google", async (req, reply) => {
    const { accessToken } = parseDetailed(captainGoogleSchema, req.body);
    const session = await withRetryAfter(reply, service.googleSignIn(app, accessToken, req.ip));
    return sessionResponse(reply, session);
  });

  // "Apple ile devam et" (phone app): the same with Apple.
  app.post("/auth/apple", async (req, reply) => {
    const { accessToken, fullName } = parseDetailed(captainAppleSchema, req.body);
    const session = await withRetryAfter(reply, service.appleSignIn(app, accessToken, fullName ?? null, req.ip));
    return sessionResponse(reply, session);
  });

  app.post("/auth/refresh", async (req, reply) => {
    const fromCookie = req.cookies?.[service.REFRESH_COOKIE];
    const fromBody = (req.body as { refreshToken?: string } | undefined)?.refreshToken;
    const token = fromCookie ?? fromBody;
    if (!token) {
      return reply.code(401).send({ message: "Oturum süresi doldu" });
    }
    const session = await withRetryAfter(reply, service.refresh(app, token, req.ip));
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
    await withRetryAfter(reply, forgotIpLimiter.assert(req.ip, TOO_MANY));
    if ((await forgotEmailLimiter.hit(email.toLowerCase())).ok) {
      // A reset link, or a fresh invitation for a captain who never set a password.
      await captainInvite.requestAccountEmail(email);
    }
    return reply.code(202).send({ ok: true });
  });

  app.post("/auth/reset-password", async (req, reply) => {
    await withRetryAfter(reply, resetIpLimiter.assert(req.ip, TOO_MANY));
    const { token, password } = parseDetailed(resetSchema, req.body);
    await passwordReset.resetPassword(token, password);
    return { ok: true };
  });

  // Activation page: whose account is this link for? (name and sign-in address)
  app.post("/auth/invite/inspect", async (req, reply) => {
    await withRetryAfter(reply, inviteIpLimiter.assert(req.ip, TOO_MANY));
    const { token } = parseDetailed(inviteTokenSchema, req.body);
    return captainInvite.inspectInvite(token);
  });

  // Sets the first password of an account the Ahoy team opened.
  app.post("/auth/activate", async (req, reply) => {
    await withRetryAfter(reply, inviteIpLimiter.assert(req.ip, TOO_MANY));
    const { token, password } = parseDetailed(activateSchema, req.body);
    const { email } = await captainInvite.activateAccount(token, password);
    return { ok: true, email };
  });

  app.post("/auth/change-password", { onRequest: [app.requireAuth] }, async (req, reply) => {
    const body = parseDetailed(changePasswordSchema, req.body);
    await withRetryAfter(reply, changePasswordLimiter.assert(req.authUser!.id, TOO_MANY));
    const session = await service.changePassword(app, req.authUser!.id, body);
    return sessionResponse(reply, session);
  });

  app.get("/auth/me", { onRequest: [app.requireAuth] }, async (req) => {
    return service.me(req.authUser!.id);
  });
}
