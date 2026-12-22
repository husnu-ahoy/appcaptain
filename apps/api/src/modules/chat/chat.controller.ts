import { PassThrough } from "node:stream";
import Anthropic from "@anthropic-ai/sdk";
import type { FastifyError, FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { HttpError } from "../../lib/errors.js";
import { assertTurnstile, turnstileMode } from "../../lib/turnstile.js";
import { parseDetailed } from "../../lib/validate.js";
import { HARD_DEADLINE_MS, chatEnabled, chatModel, runChatTurn, type ChatEvent } from "./chat.agent.js";
import { RateLimiter } from "../../lib/rate-limit.js";
import { instanceLimiter, ipLimiter, sessionLimiter } from "./chat.limits.js";
import { SUPPORT_WHATSAPP_URL } from "./chat.prompt.js";
import { issueSession, readSession, type ChatSession } from "./chat.session.js";

/**
 * Ahoy Asistan endpoints (public: no account needed, CORS open like the rest
 * of /api/v1/public, no cookies).
 *
 *   GET  /api/v1/public/chat/status  -> { enabled }
 *   POST /api/v1/public/chat         -> text/event-stream of ChatStreamEvent
 *
 * The browser keeps the conversation and sends it with every message. The
 * first message of a session carries a Turnstile token (action "chat"); the
 * answer stream then hands out a session token for the following messages.
 */

/** History the browser may send. It drops the oldest turns past this. */
export const MAX_HISTORY_MESSAGES = 30;
export const MAX_USER_MESSAGE_CHARS = 1500;
const MAX_ASSISTANT_MESSAGE_CHARS = 6000;
const MAX_TOTAL_CHARS = 40_000;
const HEARTBEAT_MS = 10_000;

const turnSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(MAX_ASSISTANT_MESSAGE_CHARS),
  })
  .strict();

export const chatRequestSchema = z
  .object({
    messages: z.array(turnSchema).min(1).max(MAX_HISTORY_MESSAGES),
    session: z.string().max(300).optional(),
    turnstileToken: z.string().max(2048).optional(),
    page: z
      .string()
      .max(200)
      .regex(/^\/[A-Za-z0-9\-._~%/]*$/)
      .optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    body.messages.forEach((turn, index) => {
      const expected = index % 2 === 0 ? "user" : "assistant";
      if (turn.role !== expected) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["messages", index, "role"], message: "Messages must alternate, starting with the user" });
      }
      if (turn.role === "user" && turn.content.length > MAX_USER_MESSAGE_CHARS) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["messages", index, "content"], message: `At most ${MAX_USER_MESSAGE_CHARS} characters` });
      }
    });
    if (body.messages.length % 2 === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["messages"], message: "The last message must be the user's" });
    }
    const total = body.messages.reduce((sum, turn) => sum + turn.content.length, 0);
    if (total > MAX_TOTAL_CHARS) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["messages"], message: "Conversation too long" });
    }
  });

/**
 * Each answer costs money. The limits in chat.limits.ts are per server instance and
 * stop a burst cheaply; these daily ones are counted in Postgres for all instances.
 */
const dailyMessages = new RateLimiter("chat-message:ip", [{ limit: 400, ms: 24 * 60 * 60_000 }]);
const dailySessions = new RateLimiter("chat-session:ip", [{ limit: 60, ms: 24 * 60 * 60_000 }]);

type ChatRequest = z.infer<typeof chatRequestSchema>;

export type ChatStreamEvent =
  | { type: "session"; token: string; expiresAt: number }
  | ChatEvent
  | { type: "error"; code: string; message: string }
  | { type: "done" };

const FAILURE_TEXT = `Şu an yanıt veremiyorum. Biraz sonra tekrar dener misin? Acil bir sorunun varsa WhatsApp destek hattımıza yazabilirsin: ${SUPPORT_WHATSAPP_URL}`;

function tooMany(reply: FastifyReply, seconds: number): HttpError {
  reply.header("retry-after", String(seconds));
  // The wait goes into the text too: browsers hide Retry-After on cross-origin responses.
  const wait = seconds >= 120 ? `${Math.ceil(seconds / 60)} dakika` : `${seconds} saniye`;
  return new HttpError(429, `Çok hızlı mesaj gönderiyorsun. ${wait} sonra tekrar dene.`, "CHAT_RATE_LIMITED");
}

/** Maps an SDK error to what the visitor sees; logs what the team needs. */
function describeFailure(err: unknown, log: FastifyInstance["log"]): { code: string; message: string } {
  if (err instanceof Anthropic.RateLimitError) {
    log.warn({ status: err.status }, "chat: Anthropic rate limit");
    return { code: "CHAT_BUSY", message: "Asistan şu an çok yoğun. Birkaç saniye sonra tekrar dener misin?" };
  }
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    log.error({ status: err.status }, "chat: ANTHROPIC_API_KEY was rejected");
    return { code: "CHAT_UNAVAILABLE", message: FAILURE_TEXT };
  }
  if (err instanceof Anthropic.BadRequestError) {
    // Our request was malformed: a bug or an API change, not the visitor's fault.
    log.error({ status: err.status, error: err.error }, "chat: Anthropic rejected the request");
    return { code: "CHAT_UNAVAILABLE", message: FAILURE_TEXT };
  }
  if (err instanceof Anthropic.APIError) {
    // The SDK message carries the API's error type and text (never the key); it is what
    // explains a failing assistant without opening the Anthropic Console.
    log.error({ status: err.status, name: err.name, message: err.message }, "chat: Anthropic API error");
    return { code: "CHAT_UNAVAILABLE", message: FAILURE_TEXT };
  }
  log.error({ err }, "chat: turn failed");
  return { code: "CHAT_UNAVAILABLE", message: FAILURE_TEXT };
}

export async function chatRoutes(app: FastifyInstance) {
  // Routes registered before app.ts sets its error handler keep Fastify's
  // default one, which echoes 5xx messages; this plugin answers on its own.
  app.setErrorHandler((error: FastifyError, req, reply) => {
    if (error instanceof HttpError) {
      const enriched = error as HttpError & { fields?: unknown };
      return reply.code(error.statusCode).send({ message: error.message, code: error.code, fields: enriched.fields });
    }
    const statusCode = error.statusCode ?? 500;
    if (statusCode >= 500) {
      req.log.error({ err: error }, "chat: unhandled error");
      return reply.code(500).send({ message: "Internal Server Error", requestId: req.id });
    }
    return reply.code(statusCode).send({ message: statusCode === 413 ? "Mesaj çok uzun." : "Geçersiz istek." });
  });

  app.get("/public/chat/status", async (_req, reply) => {
    // Same answer for everyone: let the CDN keep it for a few minutes.
    reply.header("cache-control", "public, max-age=60, s-maxage=300");
    return { enabled: chatEnabled() };
  });

  app.post("/public/chat", { bodyLimit: 128 * 1024 }, async (req, reply) => {
    if (!chatEnabled()) throw new HttpError(503, "Asistan şu an kapalı.", "CHAT_DISABLED");

    const body = parseDetailed(chatRequestSchema, req.body) as ChatRequest;

    const ipWait = ipLimiter.take(req.ip);
    if (ipWait) throw tooMany(reply, ipWait);
    const instanceWait = instanceLimiter.take("all");
    if (instanceWait) throw tooMany(reply, instanceWait);
    const day = await dailyMessages.hit(req.ip);
    if (!day.ok) throw tooMany(reply, Math.ceil(day.retryAfterMs / 1000));

    let session: ChatSession | null = readSession(body.session);
    let newToken: string | null = null;
    if (!session) {
      const sessionWait = sessionLimiter.take(req.ip);
      if (sessionWait) throw tooMany(reply, sessionWait);
      const sessions = await dailySessions.hit(req.ip);
      if (!sessions.ok) throw tooMany(reply, Math.ceil(sessions.retryAfterMs / 1000));
      await assertTurnstile(req, "chat");
      const issued = issueSession();
      session = issued.session;
      newToken = issued.token;
    }

    const stream = new PassThrough();
    stream.on("error", () => {}); // a closed connection must not crash the process
    const send = (event: ChatStreamEvent) => {
      if (!stream.destroyed && !stream.writableEnded) stream.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    // Stop generating (and paying for) tokens once the visitor is gone.
    const abort = new AbortController();
    reply.raw.on("close", () => {
      if (!reply.raw.writableFinished) abort.abort();
    });
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(HARD_DEADLINE_MS + 3_000)]);

    reply
      .header("content-type", "text/event-stream; charset=utf-8")
      .header("cache-control", "no-cache, no-transform")
      .header("x-accel-buffering", "no");
    void reply.send(stream);

    if (newToken) send({ type: "session", token: newToken, expiresAt: session.expiresAt });
    const heartbeat = setInterval(() => {
      if (!stream.destroyed && !stream.writableEnded) stream.write(": ping\n\n");
    }, HEARTBEAT_MS);

    const log = req.log;
    try {
      const result = await runChatTurn({
        history: body.messages,
        page: body.page ?? null,
        sessionId: session.id,
        emit: send,
        signal,
        log,
      });
      log.info({ chat: { model: result.model, rounds: result.rounds, stop: result.stopReason, chars: result.text.length } }, "chat: turn done");
      send({ type: "done" });
    } catch (err) {
      if (abort.signal.aborted) {
        log.info("chat: visitor left before the answer finished");
      } else if (signal.aborted) {
        log.warn({ model: chatModel() }, "chat: turn hit the time limit");
        send({ type: "error", code: "CHAT_TIMEOUT", message: "Yanıt beklenenden uzun sürdü. Soruyu tekrar sorar mısın?" });
      } else {
        send({ type: "error", ...describeFailure(err, log) });
      }
    } finally {
      clearInterval(heartbeat);
      stream.end();
    }
    return reply;
  });
}

export function logChatConfig(app: FastifyInstance, deployed: boolean) {
  if (!chatEnabled()) {
    app.log.info("ANTHROPIC_API_KEY is not set: Ahoy Asistan (customer chat) is off");
    return;
  }
  app.log.info({ model: chatModel() }, "Ahoy Asistan (customer chat) is on");
  if (deployed && turnstileMode !== "on") {
    app.log.warn("Ahoy Asistan runs without a Turnstile check: set TURNSTILE_SECRET_KEY so scripts cannot spend the Anthropic budget");
  }
}
