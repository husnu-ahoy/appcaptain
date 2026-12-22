import fp from "fastify-plugin";
import fastifyJwt from "@fastify/jwt";
import { env } from "../config/env.js";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: {
      sub: string;
      role: import("@ahoy/shared").ProfileRole;
      email?: string;
    };
    user: FastifyJWT["payload"];
  }
}

/** Signs and verifies the captain panel's access tokens (see captain-auth.ts). HS256 only. */
export const authPlugin = fp(async (app) => {
  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: env.JWT_EXPIRES_IN, algorithm: "HS256" },
    verify: { algorithms: ["HS256"] },
  });
});
