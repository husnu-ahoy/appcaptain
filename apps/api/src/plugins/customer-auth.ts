import fp from "fastify-plugin";
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from "jose";
import type { JWTPayload } from "jose";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env.js";

/**
 * Müşteri (apps/web) oturumu — Supabase'in verdiği erişim anahtarını doğrular.
 *
 * Kaptan uç noktaları API'nin kendi JWT'sini kullanır (captain-auth); web'deki
 * müşteriler ise Supabase ile giriş yapar ve anahtarları ES256 ile imzalanır.
 * Bu eklenti yalnızca anahtarı doğrular: müşteri için `profiles` satırı
 * oluşturmaz (o tablo kaptanlar içindir).
 */
export interface CustomerUser {
  id: string;
  email: string | null;
  name: string | null;
}

declare module "fastify" {
  interface FastifyRequest {
    customer?: CustomerUser;
  }
  interface FastifyInstance {
    requireCustomer: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    /** For routes open to everyone: the signed-in customer, or null. */
    readCustomer: (req: FastifyRequest) => Promise<CustomerUser | null>;
  }
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
function getJwks() {
  if (!env.SUPABASE_URL) return null;
  jwks ??= createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`));
  return jwks;
}

const hsSecret = env.SUPABASE_JWT_SECRET ? new TextEncoder().encode(env.SUPABASE_JWT_SECRET) : null;

/** Supabase's own claims; everything the account holder can edit lives in user_metadata. */
const EXPECTED = {
  audience: "authenticated",
  ...(env.SUPABASE_URL ? { issuer: `${env.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1` } : {}),
};

/**
 * Only a signed-in person's access token passes: the audience and role must be
 * "authenticated" (not anon or service_role), it must come from this project,
 * and anonymous Supabase users have no e-mail to match bookings with (A-07).
 * The e-mail itself is trustworthy because Supabase issues sessions only after
 * the address is confirmed ("Confirm email" must stay on, docs/SECURITY_REPORT.md).
 */
async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { alg } = decodeProtectedHeader(token);
    let payload: JWTPayload;
    if (alg === "HS256") {
      if (!hsSecret) return null;
      ({ payload } = await jwtVerify(token, hsSecret, { ...EXPECTED, algorithms: ["HS256"] }));
    } else {
      const keys = getJwks();
      if (!keys) return null;
      ({ payload } = await jwtVerify(token, keys, { ...EXPECTED, algorithms: ["ES256", "RS256", "EdDSA"] }));
    }
    if (payload.role !== "authenticated" || payload.is_anonymous === true) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearer(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim();
}

export const customerAuthPlugin = fp(async (app) => {
  const readCustomer = async (req: FastifyRequest): Promise<CustomerUser | null> => {
    const token = extractBearer(req);
    const claims = token ? await verifyToken(token) : null;
    if (!claims?.sub) return null;
    const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
    const name =
      typeof meta.full_name === "string" && meta.full_name.trim()
        ? meta.full_name.trim().slice(0, 120)
        : typeof meta.name === "string" && meta.name.trim()
          ? meta.name.trim().slice(0, 120)
          : null;
    return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null, name };
  };
  app.decorate("readCustomer", readCustomer);
  app.decorate("requireCustomer", async (req: FastifyRequest, reply: FastifyReply) => {
    const customer = await readCustomer(req);
    if (!customer) return reply.code(401).send({ message: "Unauthorized" });
    req.customer = customer;
  });
});
