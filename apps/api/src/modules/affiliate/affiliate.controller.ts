import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "@ahoy/database";
import { env } from "../../config/env.js";
import { HttpError } from "../../lib/errors.js";
import { parseDetailed } from "../../lib/validate.js";
import { assertTurnstile } from "../../lib/turnstile.js";
import { RateLimiter } from "../../lib/rate-limit.js";
import { sendMails } from "../../lib/mail/send.js";
import { affiliateRequestForTeam, affiliateRequestReceived } from "../../lib/mail/templates/signups.js";

/** Where the person shares; the page offers the same list. */
export const AFFILIATE_CHANNELS = ["Instagram", "YouTube", "TikTok", "Blog ya da site", "Şirket", "Diğer"] as const;

/** Ticket subjects start with this; the admin panel's "Kayıtlar" page finds the sign-ups by it. */
export const AFFILIATE_SUBJECT = "Tanıtım ortağı kaydı";

/** One line only: the values become "Kanal: …" lines of the ticket. */
const line = (min: number, max: number, message: string) =>
  z.string().transform((v) => v.replace(/\s+/g, " ").trim()).pipe(z.string().min(min, message).max(max, `En fazla ${max} karakter.`));

export const affiliateRequestSchema = z.object({
  name: line(2, 200, "Adını yaz."),
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta adresi yaz.").max(254),
  channel: z.enum(AFFILIATE_CHANNELS, { errorMap: () => ({ message: "Nerede paylaşım yaptığını seç." }) }),
  link: line(3, 300, "Profilinin ya da sitenin adresini yaz."),
  note: z.string().trim().max(1000, "En fazla 1000 karakter.").optional(),
  turnstileToken: z.string().max(4096).optional(),
});

const HOUR = 60 * 60_000;
const affiliateIpLimiter = new RateLimiter("affiliate:ip", [
  { limit: 5, ms: HOUR },
  { limit: 20, ms: 24 * HOUR },
]);
/** Confirmation e-mails per address and day, so the form cannot flood an inbox. */
const affiliateMailLimiter = new RateLimiter("affiliate:email", [{ limit: 3, ms: 24 * HOUR }]);

/**
 * POST /public/affiliate-requests: sign-up form of /tanitim-ortagi. Opens a support ticket
 * (the team answers from there), tells the team by e-mail and sends the visitor a fixed text.
 */
export async function affiliateRoutes(app: FastifyInstance) {
  app.post("/public/affiliate-requests", { bodyLimit: 16 * 1024 }, async (req, reply) => {
    const body = parseDetailed(affiliateRequestSchema, req.body);

    const verdict = await affiliateIpLimiter.hit(req.ip);
    if (!verdict.ok) {
      reply.header("retry-after", String(Math.ceil(verdict.retryAfterMs / 1000)));
      throw new HttpError(429, "Çok fazla kayıt gönderildi. Lütfen biraz sonra tekrar dene.", "AFFILIATE_RATE_LIMITED");
    }

    await assertTurnstile(req, "affiliate");

    const ticket = await prisma.supportTicket.create({
      data: {
        subject: `${AFFILIATE_SUBJECT} · ${body.channel}`,
        guestEmail: body.email,
        guestName: body.name,
        messages: {
          create: { fromAdmin: false, body: [`Kanal: ${body.channel}`, `Adres: ${body.link}`, `Not: ${body.note || "yok"}`].join("\n") },
        },
      },
      select: { id: true },
    });

    // Awaited: a Vercel function may stop right after the response.
    const confirm = (await affiliateMailLimiter.hit(body.email)).ok;
    await sendMails(
      [
        {
          to: env.MAIL_REPLY_TO,
          replyTo: body.email,
          tag: "affiliate-request",
          idempotencyKey: `affiliate-request:${ticket.id}`,
          ...affiliateRequestForTeam({
            ticketId: ticket.id,
            name: body.name,
            email: body.email,
            channel: body.channel,
            link: body.link,
            note: body.note || null,
          }),
        },
        ...(confirm
          ? [
              {
                to: body.email,
                tag: "affiliate-received",
                idempotencyKey: `affiliate-received:${ticket.id}`,
                ...affiliateRequestReceived({ ticketId: ticket.id }),
              },
            ]
          : []),
      ],
      req.log,
    );

    return { ok: true, reference: `#${ticket.id.slice(-8).toUpperCase()}` };
  });
}
