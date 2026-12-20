import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  // Surfaced at runtime in the browser console if env is missing.
  // eslint-disable-next-line no-console
  console.warn(
    "[captain] Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY"
  );
}

/**
 * Browser-side Supabase client. Two uses: file uploads to signed Storage URLs,
 * and "Google ile devam et" — Supabase runs the Google sign-in and the panel
 * exchanges the result for its own session (see lib/auth/google.ts). The
 * panel's session itself never lives here: all data goes through our own API.
 *
 * PKCE: Google returns to the panel with a one-time code in the address, not
 * with tokens.
 */
export const supabase = createClient(url ?? "", anonKey ?? "", {
  auth: {
    flowType: "pkce",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const supabaseConfigured = !!url && !!anonKey;
export const supabaseUrl = url ?? "";
export const supabaseAnonKey = anonKey ?? "";
