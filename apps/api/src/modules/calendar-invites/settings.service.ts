import { prisma } from "@ahoy/database";
import type { CalendarSettingsDTO, SignupCodeDTO } from "@ahoy/shared";
import { EMAIL_CODE_TRIES, EMAIL_CODE_TTL_MS, emailCodes } from "../../lib/email-code.js";
import { HttpError } from "../../lib/errors.js";
import { sendMail } from "../../lib/mail/send.js";
import { captainCalendarCode } from "../../lib/mail/templates/captain.js";
import { RateLimiter } from "../../lib/rate-limit.js";
import { calendarConfigured } from "./google-calendar.js";

/** The captain's "Takvim daveti gönder" switch and calendar address. */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const codes = emailCodes({
  keyLabel: "ahoy-captain-calendar-email/v1",
  errorPrefix: "CALENDAR_CODE",
  tries: new RateLimiter("captain-calendar-code:ticket", [{ limit: EMAIL_CODE_TRIES, ms: HOUR }]),
});
const captainLimiter = new RateLimiter("captain-calendar-code:captain", [{ limit: 5, ms: HOUR }]);
const addressLimiter = new RateLimiter("captain-calendar-code:address", [{ limit: 3, ms: HOUR }]);
const TOO_MANY = "Kısa sürede çok fazla kod istendi. Biraz sonra tekrar dene.";

const unavailable = () => new HttpError(503, "Takvim daveti şu an kullanılamıyor.", "CALENDAR_UNAVAILABLE");
const assertAvailable = () => {
  if (!calendarConfigured()) throw unavailable();
};

export async function getCalendarSettings(captainId: string): Promise<CalendarSettingsDTO> {
  // Off until the Google account is connected: the panel then shows nothing about calendars.
  if (!calendarConfigured()) return { available: false, enabled: false, email: null };
  const row = await prisma.captainCalendarSettings.findUnique({ where: { captainId }, select: { enabled: true, email: true } });
  return { available: true, enabled: row?.enabled ?? true, email: row?.email ?? null };
}

async function save(captainId: string, data: { enabled?: boolean; email?: string | null; emailVerifiedAt?: Date | null }) {
  await prisma.captainCalendarSettings.upsert({ where: { captainId }, create: { captainId, ...data }, update: data });
  return getCalendarSettings(captainId);
}

export async function setCalendarEnabled(captainId: string, enabled: boolean) {
  assertAvailable();
  return save(captainId, { enabled });
}

/** Back to the account's own address. */
export async function clearCalendarEmail(captainId: string) {
  assertAvailable();
  return save(captainId, { email: null, emailVerifiedAt: null });
}

/** The ticket belongs to this captain and this address; the space cannot be part of either. */
const subject = (captainId: string, email: string) => `${captainId} ${email}`;

/** Sends a code to the new address. Nothing changes until it comes back. */
export async function startCalendarEmail(captainId: string, input: string): Promise<SignupCodeDTO> {
  assertAvailable();
  const email = input.toLowerCase();
  await captainLimiter.assert(captainId, TOO_MANY);
  await addressLimiter.assert(email, TOO_MANY);
  const profile = await prisma.profile.findUnique({ where: { id: captainId }, select: { fullName: true } });
  const { code, ticket } = codes.issue(subject(captainId, email));
  const validMinutes = EMAIL_CODE_TTL_MS / MINUTE;
  const sent = await sendMail({ to: email, tag: "captain-calendar-code", ...captainCalendarCode({ name: profile?.fullName ?? null, code, validMinutes }) });
  if (!sent) throw new HttpError(503, "Doğrulama kodu şu an gönderilemedi. Biraz sonra tekrar dene.", "MAIL_FAILED");
  return { ticket, validMinutes };
}

export async function verifyCalendarEmail(captainId: string, ticket: string, code: string) {
  assertAvailable();
  const [owner, email] = (await codes.verify(ticket, code)).split(" ");
  if (owner !== captainId || !email) throw new HttpError(400, "Bu kod bu hesaba ait değil. Yeni bir kod iste.", "CALENDAR_CODE_EXPIRED");
  return save(captainId, { email, emailVerifiedAt: new Date() });
}
