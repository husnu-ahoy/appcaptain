import { env } from "../../../config/env.js";
import { getSupabaseAdmin } from "../../../lib/supabase.js";

/** What a verified Google sign-in tells us about the person. */
export interface GoogleIdentity {
  email: string;
  fullName: string | null;
  /** The Supabase Auth user behind the sign-in, and when it came into being. */
  authUserId?: string;
  authCreatedAt?: string;
}

const text = (value: unknown, max: number): string | null =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;

/**
 * Asks Supabase who an access token belongs to and accepts it only when that
 * person signed in with Google and Google vouches for the e-mail address.
 *
 * A Supabase session alone is not enough: customers of the website also get
 * one with an e-mail and a password, and such a session says nothing a captain
 * account could be opened or entered with. The Google identity on the user
 * must carry the same, Google-verified address.
 *
 * Returns null for every failure (bad or expired token, no Google identity,
 * unverified address, Supabase not configured); the caller answers 401.
 */
async function verify(accessToken: string): Promise<GoogleIdentity | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(accessToken);
    const user = data?.user;
    if (error || !user?.email) return null;
    const email = user.email.toLowerCase();

    const google = (user.identities ?? []).find((identity) => {
      if (identity.provider !== "google") return false;
      const info = (identity.identity_data ?? {}) as Record<string, unknown>;
      return info.email_verified === true && typeof info.email === "string" && info.email.toLowerCase() === email;
    });
    if (!google) return null;

    const info = (google.identity_data ?? {}) as Record<string, unknown>;
    return {
      email,
      fullName: text(info.full_name, 120) ?? text(info.name, 120),
      authUserId: user.id,
      authCreatedAt: user.created_at,
    };
  } catch {
    return null;
  }
}

/** An object so tests can replace `verify` (there is no Supabase in tests). */
export const googleIdentity = { verify };
