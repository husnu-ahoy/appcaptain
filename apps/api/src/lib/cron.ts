import { timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { env } from "../config/env.js";
import { HttpError } from "./errors.js";

/** Only Vercel Cron gets through: it sends the project's CRON_SECRET (vercel.json). */
export function assertCron(req: FastifyRequest): void {
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET ?? ""}`);
  const given = Buffer.from(req.headers.authorization ?? "");
  if (!env.CRON_SECRET || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw new HttpError(401, "Unauthorized", "UNAUTHORIZED");
  }
}
