import { z } from "zod";

/** Public objects of a Supabase Storage bucket live under this path. */
export const SUPABASE_PUBLIC_OBJECT_PATH = "/storage/v1/object/public/";

/**
 * An avatar must be a public object in Supabase Storage (audit A-21): the API
 * mints the upload path, and the website renders the URL through next/image,
 * which only allows that host. The API additionally pins the exact project host.
 */
// https, a bare `<labels>.supabase.co` host (no userinfo or port), then the
// public object path. A regex because this package is built without the DOM
// lib and so has no `URL` type.
const SUPABASE_PUBLIC_OBJECT_URL =
  /^https:\/\/[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.supabase\.co\/storage\/v1\/object\/public\/\S+$/;

/** Any object of a Supabase Storage bucket: public, signed or authenticated. */
export function isSupabaseObjectUrl(value: string): boolean {
  return /^https:\/\/[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.supabase\.co\/storage\/v1\/object\/\S+$/.test(value);
}

export function isSupabasePublicObjectUrl(value: string): boolean {
  return SUPABASE_PUBLIC_OBJECT_URL.test(value);
}

export const avatarUrlSchema = z
  .string()
  .max(500)
  .url()
  .refine(isSupabasePublicObjectUrl, {
    message: "Kaptan fotoğrafı Supabase depolamasındaki herkese açık bir dosya olmalı",
  });

export const profileSetupSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(6).max(40),
  companyName: z.string().min(2).max(160),
  avatarUrl: avatarUrlSchema,
  address: z.string().min(3).max(300),
  language: z.string().min(2).max(10),
});

export type ProfileSetupInput = z.infer<typeof profileSetupSchema>;

export function isOwnerProfileComplete(
  profile: Pick<
    ProfileSetupInput,
    "fullName" | "phone" | "companyName" | "avatarUrl" | "address" | "language"
  >
): boolean {
  // Completeness only asks whether an avatar exists: a legacy row whose avatar
  // predates the Supabase-only rule must not send the captain back to setup.
  return profileSetupSchema.extend({ avatarUrl: z.string().min(1).max(500) }).safeParse(profile).success;
}

export const calendarEnabledSchema = z.object({ enabled: z.boolean() });

export const calendarEmailSchema = z.object({
  email: z.string().trim().max(254).email("Geçerli bir e-posta adresi yaz"),
});

export const calendarEmailVerifySchema = z.object({
  ticket: z.string().min(1).max(2000),
  code: z.string().trim().regex(/^\d{6}$/, "Kod 6 haneli olmalı"),
});
