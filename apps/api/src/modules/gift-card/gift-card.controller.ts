import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { prisma } from "@ahoy/database";
import { env } from "../../config/env.js";
import { HttpError } from "../../lib/errors.js";
import { parseDetailed } from "../../lib/validate.js";
import { assertTurnstile } from "../../lib/turnstile.js";
import { RateLimiter } from "../../lib/rate-limit.js";
import { sendMail } from "../../lib/mail/send.js";
import { giftCardRequestForTeam, giftCardRequestReceived } from "../../lib/mail/templates/gift-card.js";

/** Amounts the page offers as chips; any whole amount in GIFT_CARD_LIMITS is accepted too. */
export const GIFT_CARD_AMOUNTS = [500, 1000, 1500, 2000, 2500] as const;
export const GIFT_CARD_LIMITS = { min: 250, max: 50_000 } as const;
/** Card looks the page offers (ids match apps/web components/gift/giftDesigns.tsx); the team prints the chosen one. */
export const GIFT_CARD_DESIGNS = {
  koylar: "Koylar",
  "gun-batimi": "Gün batımı",
  bogaz: "Boğaz",
  turkuaz: "AhoyBoat turkuaz",
} as const;
type GiftCardDesign = keyof typeof GIFT_CARD_DESIGNS;
const DESIGN_IDS = Object.keys(GIFT_CARD_DESIGNS) as [GiftCardDesign, ...GiftCardDesign[]];

const name = z.string().trim().min(2, "En az 2 karakter yaz.").max(80, "En fazla 80 karakter.");
const email = z.string().trim().toLowerCase().email("Geçerli bir e-posta adresi yaz.").max(254);
const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), schema.optional());

export const giftCardRequestSchema = z.object({
  amount: z.coerce
    .number()
    .int("Tutarı tam sayı olarak yaz.")
    .min(GIFT_CARD_LIMITS.min, `En az ${GIFT_CARD_LIMITS.min} TL olabilir.`)
    .max(GIFT_CARD_LIMITS.max, `En fazla ${GIFT_CARD_LIMITS.max.toLocaleString("tr-TR")} TL olabilir.`),
  recipientName: name,
  recipientEmail: optional(email),
  message: optional(z.string().trim().max(300, "Mesaj en fazla 300 karakter olabilir.")),
  senderName: name,
  senderEmail: email,
  senderPhone: optional(z.string().trim().regex(/^[0-9+()\s-]{7,20}$/, "Geçerli bir telefon numarası yaz.")),
  design: optional(z.enum(DESIGN_IDS, { errorMap: () => ({ message: "Geçerli bir kart tasarımı seç." }) })),
  turnstileToken: z.string().max(4096).optional(),
});
export type GiftCardRequestInput = z.infer<typeof giftCardRequestSchema>;

const HOUR = 60 * 60_000;
/** Per visitor: a few requests an hour, a handful a day. */
export const giftCardIpLimiter = new RateLimiter("gift-card:ip", [
  { limit: 3, ms: HOUR },
  { limit: 10, ms: 24 * HOUR },
]);
/** Confirmation e-mails per address and day, so the form cannot flood an inbox. */
const giftCardMailLimiter = new RateLimiter("gift-card:email", [{ limit: 3, ms: 24 * HOUR }]);

function tooMany(reply: FastifyReply, seconds: number): HttpError {
  reply.header("retry-after", String(seconds));
  return new HttpError(429, "Çok fazla talep gönderildi. Lütfen biraz sonra tekrar dene.", "GIFT_CARD_RATE_LIMITED");
}

/**
 * POST /public/gift-card-requests — a visitor asks for a gift card. No money is taken
 * online: the request opens a support ticket the team sees in the admin panel, the team
 * gets the details by e-mail and sends payment + code by hand. The visitor gets a
 * fixed-text confirmation.
 */
export async function giftCardRoutes(app: FastifyInstance) {
  app.post("/public/gift-card-requests", { bodyLimit: 16 * 1024 }, async (req, reply) => {
    const body = parseDetailed(giftCardRequestSchema, req.body) as GiftCardRequestInput;

    const verdict = await giftCardIpLimiter.hit(req.ip);
    if (!verdict.ok) throw tooMany(reply, Math.ceil(verdict.retryAfterMs / 1000));

    await assertTurnstile(req, "gift_card");

    const design = body.design ? GIFT_CARD_DESIGNS[body.design] : null;
    const lines = [
      `Tutar: ${body.amount} TL`,
      ...(design ? [`Kart tasarımı: ${design}`] : []),
      `Alıcı: ${body.recipientName}${body.recipientEmail ? ` <${body.recipientEmail}>` : " (e-posta yok: kodu gönderene ilet)"}`,
      `Gönderen: ${body.senderName} <${body.senderEmail}>${body.senderPhone ? `, ${body.senderPhone}` : ""}`,
      body.message ? `Karttaki mesaj:\n${body.message}` : "Karttaki mesaj: yok",
      "",
      "Ödeme sitede alınmadı. Ödeme bağlantısını ve kart kodunu gönderene ilet.",
    ];

    const ticket = await prisma.supportTicket.create({
      data: {
        subject: `Hediye kartı talebi: ${body.amount} TL`,
        guestEmail: body.senderEmail,
        guestName: body.senderName,
        guestPhone: body.senderPhone,
        messages: { create: { fromAdmin: false, body: lines.join("\n") } },
      },
      select: { id: true },
    });

    // Awaited: a Vercel function may stop right after the response.
    await sendMail(
      {
        to: env.MAIL_REPLY_TO,
        replyTo: body.senderEmail,
        tag: "gift-card-request",
        idempotencyKey: `gift-card-request:${ticket.id}`,
        ...giftCardRequestForTeam({
          ticketId: ticket.id,
          amount: body.amount,
          design,
          recipientName: body.recipientName,
          recipientEmail: body.recipientEmail ?? null,
          senderName: body.senderName,
          senderEmail: body.senderEmail,
          senderPhone: body.senderPhone ?? null,
          message: body.message ?? null,
        }),
      },
      req.log,
    );
    if ((await giftCardMailLimiter.hit(body.senderEmail)).ok) {
      await sendMail(
        {
          to: body.senderEmail,
          tag: "gift-card-received",
          idempotencyKey: `gift-card-received:${ticket.id}`,
          ...giftCardRequestReceived({ ticketId: ticket.id, amount: body.amount }),
        },
        req.log,
      );
    }

    return { ok: true, reference: `#${ticket.id.slice(-8).toUpperCase()}` };
  });
}
