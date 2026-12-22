import { env } from "../../../config/env.js";

/**
 * A manually entered KYC document link must point at an object in this
 * project's Supabase Storage (audit A-19): https, the host of SUPABASE_URL
 * (any `*.supabase.co` host when the API runs without Supabase configured)
 * and the Storage object path. Anything else would let a pasted link send
 * reviewers to an arbitrary site from inside the admin panel.
 */
export function isProjectStorageUrl(value: string, supabaseUrl: string | undefined = env.SUPABASE_URL): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || !url.pathname.startsWith("/storage/v1/object/")) return false;
  // Identity papers never belong in a public bucket, where anyone with the link can open them.
  if (url.pathname.startsWith("/storage/v1/object/public/")) return false;
  if (supabaseUrl) {
    try {
      return url.hostname === new URL(supabaseUrl).hostname;
    } catch {
      return false;
    }
  }
  return url.hostname.endsWith(".supabase.co");
}

export const STORAGE_URL_MESSAGE = "Belge bağlantısı bu projenin Supabase depolamasındaki özel (herkese açık olmayan) bir dosya olmalı";
