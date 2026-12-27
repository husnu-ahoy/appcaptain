import { z } from "zod";

/** Notifications of the captain phone app. */

/** What Expo hands the app: "ExponentPushToken[xxxx]". */
const pushToken = z
  .string()
  .trim()
  .max(200)
  .regex(/^Expo(nent)?PushToken\[[\w-]+\]$/, "Geçersiz bildirim adresi");

export const pushDeviceSchema = z.object({ token: pushToken, platform: z.enum(["ios", "android"]) });
export const pushDeviceRemoveSchema = z.object({ token: pushToken });

export interface PushSettingsDTO {
  /** New request, accepted offer, cancellation, missed deadline. */
  bookings: boolean;
  messages: boolean;
  /** A boat was approved or rejected. */
  listings: boolean;
}

/** Only what is sent changes. */
export const pushSettingsSchema = z
  .object({ bookings: z.boolean(), messages: z.boolean(), listings: z.boolean() })
  .partial();
