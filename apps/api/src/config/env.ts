import { resolve } from "node:path";
import { config } from "dotenv";
import { z } from "zod";

// Load env from the monorepo root .env (cwd is the app dir when run via pnpm),
// then any app-local .env. Existing process.env values take precedence.
config({ path: resolve(process.cwd(), "../../.env") });
config();

/**
 * Comma-separated origins. A trailing slash is dropped: browsers send the Origin
 * header without one, and CORS matching is exact.
 */
export function parseCaptainOrigins(raw: string): string[] {
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

/** Zod refinement: every comma-separated entry must be a valid URL origin. */
function validateOriginList(fieldName: string) {
  return (value: string, ctx: z.RefinementCtx) => {
    for (const origin of parseCaptainOrigins(value)) {
      try {
        new URL(origin);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid ${fieldName} entry: ${origin}`,
        });
      }
    }
  };
}

/** Values that ship in this repo or are commonly copied from examples. */
const KNOWN_PLACEHOLDER_SECRETS = new Set([
  "change-me-in-production",
  "changeme",
  "change-me",
  "secret",
  "dev-secret",
]);

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  API_PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(8).default("change-me-in-production"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  REFRESH_COOKIE_NAME: z.string().default("gyb_refresh"),
  /** Comma-separated browser origins allowed by CORS (Captain, Admin, …). */
  CAPTAIN_ORIGIN: z
    .string()
    .default("http://localhost:3002")
    .superRefine(validateOriginList("CAPTAIN_ORIGIN")),
  ADMIN_ORIGIN: z
    .string()
    .default("http://localhost:3001")
    .superRefine(validateOriginList("ADMIN_ORIGIN")),
  WEB_ORIGIN: z
    .string()
    .default("http://localhost:3000")
    .superRefine(validateOriginList("WEB_ORIGIN")),
  ADMIN_JWT_SECRET: z.string().min(32),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  // Supabase
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_JWT_SECRET: z.string().optional(),
  SUPABASE_PHOTOS_BUCKET: z.string().default("boat-photos"),
  SUPABASE_DOCUMENTS_BUCKET: z.string().default("boat-documents"),
  SUPABASE_EXPERIENCE_PHOTOS_BUCKET: z.string().default("experience-photo"),

  // Captain app URL used to build password-reset links in emails (no trailing slash)
  CAPTAIN_APP_URL: z.string().default("http://localhost:3002"),

  // Public API base URL — used to build open-tracking pixel URLs in broadcast emails (no trailing slash)
  API_URL: z.string().default("http://localhost:4000"),

  // Cloudflare Turnstile secret key (bot check on public forms, see lib/turnstile.ts).
  // Optional locally: while it is empty, booking requests and first messages are
  // accepted without a token. On a deployed API (production or Vercel) an empty or
  // test key makes those requests fail with 503 until the real secret is set.
  TURNSTILE_SECRET_KEY: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),

  // Ahoy Asistan, the customer chat on the web (modules/chat). Without a key the
  // chat is off: GET /public/chat/status answers enabled=false and the web hides
  // it. The other CHAT_* values fall back to their defaults when they are invalid,
  // so a typo there can never stop the API from starting.
  ANTHROPIC_API_KEY: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  CHAT_MODEL: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  // Unset: medium on Claude Haiku 5.5 (its default), low on the larger models.
  CHAT_EFFORT: z.enum(["low", "medium", "high"]).optional().catch(undefined),
  CHAT_MAX_TOKENS: z.coerce.number().int().min(1024).max(16000).catch(8192),

  // E-mail (optional: without a provider nothing is sent and nothing fails).
  // Resend's HTTP API is used when RESEND_API_KEY is set; SMTP_* is the fallback.
  RESEND_API_KEY: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  /** Where the Resend API lives; tests point it at a local mock. */
  RESEND_API_URL: z.string().url().default("https://api.resend.com"),
  /** Sender, e.g. "Ahoy <noreply@ahoyboat.com>"; its domain must be verified in Resend. */
  MAIL_FROM: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  MAIL_REPLY_TO: z.string().default("destek@ahoyboat.com"),
  /**
   * Public web address for links in e-mails (default: the first WEB_ORIGIN). Empty = unset.
   * A value that is not an http(s) URL is ignored and logged at startup: a typo in this
   * optional setting must not stop the API from starting.
   */
  WEB_APP_URL: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed && /^https?:\/\/[^\s]+$/.test(trimmed) ? trimmed : undefined;
    }),
  /**
   * Shared with the web app: lets the API ask it to refresh destination pages right
   * after an admin publishes or edits one (POST {web}/api/revalidate). Unset or
   * shorter than 24 characters: pages refresh by themselves within five minutes.
   */
  WEB_REVALIDATE_SECRET: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed && trimmed.length >= 24 ? trimmed : undefined;
    }),
  /**
   * Vercel sends it with the daily jobs (vercel.json crons): translations and calendar invitations
   * that failed earlier, and closed captain accounts whose data is due for removal. Unset or shorter
   * than 16 characters: the jobs are refused; the first two still run when a listing or a booking is
   * approved, but closed accounts keep their data.
   */
  CRON_SECRET: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed && trimmed.length >= 16 ? trimmed : undefined;
    }),
  /**
   * Google Calendar invitations for approved bookings (modules/calendar-invites): one Google
   * account of AhoyBoat, connected with scripts/google-calendar-token.mjs. All three or none;
   * without them no invitation is sent and nothing else changes.
   */
  GOOGLE_CALENDAR_CLIENT_ID: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  GOOGLE_CALENDAR_CLIENT_SECRET: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  GOOGLE_CALENDAR_REFRESH_TOKEN: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  /** Where Google answers; tests point them at a local stand-in. */
  GOOGLE_CALENDAR_API_URL: z.string().url().default("https://www.googleapis.com/calendar/v3"),
  GOOGLE_TOKEN_URL: z.string().url().default("https://oauth2.googleapis.com/token"),
  /**
   * Notifications of the captain phone app (modules/push), sent through Expo. The token is optional:
   * needed only when "enhanced security for push" is on in the Expo account.
   */
  EXPO_ACCESS_TOKEN: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  EXPO_PUSH_URL: z.string().url().default("https://exp.host/--/api/v2/push/send"),
  /**
   * "Sign in with Apple" key, used to withdraw the permission when a captain deletes the account
   * (modules/profile/services/apple-revoke.ts). All three or none; the .p8 text may have "\n" for
   * its line breaks. Without them the account is still deleted.
   */
  APPLE_TEAM_ID: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  APPLE_KEY_ID: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  APPLE_PRIVATE_KEY: z
    .string()
    .optional()
    .transform((value) => value?.replace(/\\n/g, "\n").trim() || undefined),
  /** The app's bundle id. */
  APPLE_CLIENT_ID: z.string().default("com.ahoyboat.captain"),
  APPLE_AUTH_URL: z.string().url().default("https://appleid.apple.com"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  // z.coerce.boolean() read "false" as true; unset means "TLS when the port is 465".
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((value) => (value?.trim() ? value.trim() === "true" || value.trim() === "1" : undefined)),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default("noreply@ahoyboat.com"),
}).superRefine((value, ctx) => {
  // The JWT_SECRET default above is public (it is in the repo), so anyone could
  // forge captain tokens with it. Deployed builds must bring their own secret.
  const deployed = value.NODE_ENV === "production" || process.env.VERCEL === "1";
  if (!deployed) return;
  const secret = value.JWT_SECRET;
  if (secret.length < 32 || KNOWN_PLACEHOLDER_SECRETS.has(secret.toLowerCase())) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["JWT_SECRET"],
      message: "JWT_SECRET must be set to a random value of at least 32 characters in production",
    });
  }
  if (secret === value.ADMIN_JWT_SECRET || secret === value.SUPABASE_JWT_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["JWT_SECRET"],
      message: "JWT_SECRET must differ from ADMIN_JWT_SECRET and SUPABASE_JWT_SECRET",
    });
  }
});

export const env = envSchema.parse(process.env);
export type Env = z.infer<typeof envSchema>;

/** Parsed list from CAPTAIN_ORIGIN (comma-separated). */
export const captainOrigins = parseCaptainOrigins(env.CAPTAIN_ORIGIN);

/** Parsed list from ADMIN_ORIGIN (comma-separated). */
export const adminOrigins = parseCaptainOrigins(env.ADMIN_ORIGIN);

/** Parsed list from WEB_ORIGIN (comma-separated) — the customer-facing web app. */
export const webOrigins = parseCaptainOrigins(env.WEB_ORIGIN);
