import { env } from "../../../config/env.js";
import { getSupabaseAdmin } from "../../../lib/supabase.js";
import type { GoogleIdentity } from "./google-identity.js";

/**
 * The same check as google-identity.ts for Apple: whose Supabase access token
 * is this, did that person sign in with Apple, and does Apple vouch for the
 * address? (Apple may write "true" as text.) With "E-postamı gizle" the address
 * is Apple's forwarding one; it is verified and works like any other.
 *
 * Apple never tells the name here, only to the app on the first sign-in.
 */
async function verify(accessToken: string): Promise<GoogleIdentity | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(accessToken);
    const user = data?.user;
    if (error || !user?.email) return null;
    const email = user.email.toLowerCase();

    const apple = (user.identities ?? []).some((identity) => {
      if (identity.provider !== "apple") return false;
      const info = (identity.identity_data ?? {}) as Record<string, unknown>;
      const verified = info.email_verified === true || info.email_verified === "true";
      return verified && typeof info.email === "string" && info.email.toLowerCase() === email;
    });
    if (!apple) return null;
    return { email, fullName: null, authUserId: user.id, authCreatedAt: user.created_at };
  } catch {
    return null;
  }
}

/** An object so tests can replace `verify` (there is no Supabase in tests). */
export const appleIdentity = { verify };
